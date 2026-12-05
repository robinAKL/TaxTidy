"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { Forbidden, Invalid, NotFound, type Ctx, type Role } from "@/lib/ctx";
import { switchWorkspace, signOut } from "@/lib/auth";
import { session } from "./_lib/session";
import { createEntity, deleteEntity, updateEntity, type EntityInput, type EntityKind } from "@/lib/services/entities";
import { addDocument, deleteDocument, restoreDocument, updateDocument, type DocKind } from "@/lib/services/documents";
import {
  addLedgerEntry, bulkDeleteTransactions, bulkUpdateTransactions, deleteLedgerEntry, deletePaymentMethod, restoreTransactions,
  upsertPaymentMethod, upsertSupplier, upsertTransactions, type TxnInput,
} from "@/lib/services/ledger";
import { approve, recordSettlement, recordSubmission, requestApproval, saveDraft, sendBack } from "@/lib/services/filings";
import { addProgressNote, answerQuestion, askQuestion } from "@/lib/services/workflow";
import { cancelInvite, changeRole, createToken, invite, removeMember, renameWorkspace, revokeToken } from "@/lib/services/workspace";
import type { GstClass } from "@/lib/tax-core/gst";
import { addMailbox, removeMailbox, updateMailbox, type Provider } from "@/lib/services/mailboxes";

type Result = void | string | { msg?: string; to?: string; undo?: string };

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const n = (f: FormData, k: string) => {
  const v = s(f, k).replace(/[$,\s]/g, "");
  return v === "" ? null : Number(v);
};

function dest(path: string, params: Record<string, string>) {
  const u = new URL(path, "http://local");
  for (const k of ["ok", "err", "undo"]) u.searchParams.delete(k);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.pathname + u.search;
}

function message(e: unknown) {
  if (e instanceof Invalid || e instanceof Forbidden || e instanceof NotFound) return e.message;
  console.error(e);
  return "Something went wrong on our side. Try again.";
}

/** Run a change, then land back on the page with a one-line result in the URL. */
async function run(form: FormData, fn: (ctx: Ctx) => Promise<Result>) {
  const { ctx } = await session();
  const back = s(form, "back");
  let to = back.startsWith("/app") ? back : "/app";
  let params: Record<string, string> = {};
  try {
    const r = await fn(ctx);
    if (typeof r === "string") params.ok = r;
    else if (r) {
      if (r.to) to = r.to;
      if (r.msg) params.ok = r.msg;
      if (r.undo) params.undo = r.undo;
    }
  } catch (e) {
    if (isRedirectError(e)) throw e;
    params = { err: message(e) };
  }
  revalidatePath("/app", "layout");
  redirect(dest(to, params));
}

// ---------- account ----------
export async function switchWorkspaceAction(form: FormData) {
  const { user } = await session();
  await switchWorkspace(user.id, s(form, "workspace_id"));
  revalidatePath("/app", "layout");
  redirect("/app");
}

export async function signOutAction() {
  await signOut();
  redirect("/");
}

// ---------- entities ----------
function entityInput(f: FormData): EntityInput {
  const gst = f.get("gst_registered") === "on";
  return {
    kind: (s(f, "kind") || "company") as EntityKind,
    name: s(f, "name"),
    ird_number: s(f, "ird_number") || null,
    gst_registered: gst,
    gst_number: gst ? s(f, "gst_number") || s(f, "ird_number") || null : null,
    gst_frequency: gst ? ((s(f, "gst_frequency") || "two_monthly") as EntityInput["gst_frequency"]) : null,
    gst_period_end_month: gst && s(f, "gst_period_end_month") ? Number(s(f, "gst_period_end_month")) : null,
    gst_basis: gst ? s(f, "gst_basis") || "payments" : null,
    gst_registered_from: gst ? s(f, "gst_registered_from") || null : null,
    balance_date: s(f, "balance_date") || "03-31",
    nzbn: s(f, "nzbn") || null,
    company_number: s(f, "company_number") || null,
    notes: s(f, "notes") || null,
  };
}

export async function createEntityAction(form: FormData) {
  await run(form, async (ctx) => {
    const e = await createEntity(ctx, entityInput(form));
    return { to: `/app/e/${e.id}`, msg: `${e.name} is set up. Next, list the mailbox its invoices arrive in and connect an agent.` };
  });
}

export async function updateEntityAction(form: FormData) {
  await run(form, async (ctx) => {
    await updateEntity(ctx, s(form, "id"), entityInput(form));
    return "Saved.";
  });
}

export async function deleteEntityAction(form: FormData) {
  await run(form, async (ctx) => {
    if (s(form, "confirm") !== s(form, "name")) throw new Invalid("Type the entity name exactly to confirm.");
    await deleteEntity(ctx, s(form, "id"));
    return { to: "/app", msg: `${s(form, "name")} was removed.` };
  });
}

// ---------- documents ----------
export async function uploadDocumentsAction(form: FormData) {
  await run(form, async (ctx) => {
    const files = form.getAll("files").filter((f): f is File => typeof f !== "string" && f.size > 0);
    if (!files.length) throw new Invalid("Choose at least one file.");
    let added = 0, dup = 0;
    for (const f of files) {
      const r = await addDocument(ctx, s(form, "entity_id"), { name: f.name, mime: f.type, data: Buffer.from(await f.arrayBuffer()), kind: (s(form, "kind") || "invoice") as DocKind });
      if (r.duplicate) dup++; else added++;
    }
    return `${added} file${added === 1 ? "" : "s"} added to the inbox${dup ? `, ${dup} already there` : ""}.`;
  });
}

export async function updateDocumentAction(form: FormData) {
  await run(form, async (ctx) => {
    await updateDocument(ctx, s(form, "id"), { kind: (s(form, "kind") || undefined) as DocKind | undefined, status: (s(form, "status") || undefined) as "inbox" | "processed" | "ignored" | undefined });
    return "Saved.";
  });
}

export async function deleteDocumentAction(form: FormData) {
  await run(form, async (ctx) => {
    await deleteDocument(ctx, s(form, "id"));
    return { msg: "Document removed.", undo: `doc:${s(form, "id")}` };
  });
}

export async function undoAction(form: FormData) {
  await run(form, async (ctx) => {
    const [kind, ids] = s(form, "undo").split(":");
    const list = (ids ?? "").split(",").filter(Boolean);
    if (kind === "doc") for (const id of list) await restoreDocument(ctx, id);
    else if (kind === "txn") await restoreTransactions(ctx, list);
    else throw new Invalid("Nothing to undo.");
    return "Restored.";
  });
}

// ---------- transactions ----------
function txnInput(f: FormData): TxnInput {
  const amount = n(f, "amount_nzd");
  if (amount === null || Number.isNaN(amount)) throw new Invalid("Enter the amount in NZD, including GST.");
  const gstAmount = n(f, "gst_amount");
  return {
    id: s(f, "id") || undefined,
    direction: (s(f, "direction") || "purchase") as "purchase" | "sale",
    date: s(f, "date"),
    supplier: s(f, "supplier") || null,
    invoice_no: s(f, "invoice_no") || null,
    description: s(f, "description") || null,
    currency: s(f, "currency") || "NZD",
    amount_foreign: n(f, "amount_foreign"),
    amount_nzd: amount,
    gst_amount: gstAmount,
    gst_class: (s(f, "gst_class") || "unclassified") as GstClass,
    private_pct: n(f, "private_pct") ?? 0,
    payment_method_id: s(f, "payment_method_id") || null,
    document_id: s(f, "document_id") || null,
    status: (s(f, "status") || "draft") as "draft" | "confirmed",
    notes: s(f, "notes") || null,
  };
}

export async function saveTransactionAction(form: FormData) {
  await run(form, async (ctx) => {
    const input = txnInput(form);
    const [r] = await upsertTransactions(ctx, s(form, "entity_id"), [input]);
    if (!r?.ok) throw new Invalid(r?.error ?? "Could not save the transaction.");
    return input.id ? "Transaction updated." : "Transaction added.";
  });
}

export async function bulkTransactionsAction(form: FormData) {
  await run(form, async (ctx) => {
    const entityId = s(form, "entity_id");
    const op = s(form, "op");
    if (op.startsWith("remove:")) {
      const id = op.slice(7);
      await bulkDeleteTransactions(ctx, entityId, [id]);
      return { msg: "Transaction removed.", undo: `txn:${id}` };
    }
    const ids = form.getAll("ids").map(String).filter(Boolean);
    if (!ids.length) throw new Invalid("Tick at least one transaction first.");
    if (op === "delete") {
      await bulkDeleteTransactions(ctx, entityId, ids);
      return { msg: `${ids.length} transaction${ids.length === 1 ? "" : "s"} removed.`, undo: `txn:${ids.join(",")}` };
    }
    if (op === "confirm") {
      const k = await bulkUpdateTransactions(ctx, entityId, ids, { status: "confirmed" });
      return `${k} marked as checked.`;
    }
    const cls = s(form, "gst_class") as GstClass;
    if (!cls) throw new Invalid("Choose a GST class to apply.");
    const k = await bulkUpdateTransactions(ctx, entityId, ids, { gst_class: cls });
    return `${k} transaction${k === 1 ? "" : "s"} updated.`;
  });
}


// ---------- returns ----------
export async function saveDraftAction(form: FormData) {
  await run(form, async (ctx) => {
    await saveDraft(ctx, s(form, "filing_id"));
    return "Figures worked out from the current transactions.";
  });
}

export async function requestApprovalAction(form: FormData) {
  await run(form, async (ctx) => {
    await requestApproval(ctx, s(form, "filing_id"));
    return "Sent for approval.";
  });
}

export async function approveAction(form: FormData) {
  await run(form, async (ctx) => {
    await approve(ctx, s(form, "filing_id"));
    return "Approved. An agent can now file exactly these figures.";
  });
}

export async function sendBackAction(form: FormData) {
  await run(form, async (ctx) => {
    await sendBack(ctx, s(form, "filing_id"), s(form, "reason"));
    return "Sent back with your note.";
  });
}

export async function recordSubmissionAction(form: FormData) {
  await run(form, async (ctx) => {
    await recordSubmission(ctx, s(form, "filing_id"), { confirmation_no: s(form, "confirmation_no"), box15: n(form, "box15") ?? undefined });
    return "Filing recorded.";
  });
}

export async function recordSettlementAction(form: FormData) {
  await run(form, async (ctx) => {
    const amount = n(form, "amount");
    if (amount === null || Number.isNaN(amount)) throw new Invalid("Enter the amount paid or refunded.");
    await recordSettlement(ctx, s(form, "filing_id"), { date: s(form, "date"), amount });
    return "Settlement recorded. This return is closed.";
  });
}

// ---------- questions and notes ----------
export async function askQuestionAction(form: FormData) {
  await run(form, async (ctx) => {
    if (!s(form, "text")) throw new Invalid("Write the question first.");
    await askQuestion(ctx, s(form, "entity_id"), s(form, "text"), s(form, "filing_id") || null);
    return "Question added. Agents see it in their handoff.";
  });
}

export async function answerQuestionAction(form: FormData) {
  await run(form, async (ctx) => {
    if (!s(form, "answer")) throw new Invalid("Write an answer first.");
    await answerQuestion(ctx, s(form, "id"), s(form, "answer"));
    return "Answer saved. The next agent will read it.";
  });
}

export async function addNoteAction(form: FormData) {
  await run(form, async (ctx) => {
    if (!s(form, "step")) throw new Invalid("Write the note first.");
    await addProgressNote(ctx, s(form, "entity_id"), { step: s(form, "step"), next_step: s(form, "next_step") || undefined });
    return "Note saved for the next agent.";
  });
}

// ---------- shareholder account ----------
export async function addLedgerAction(form: FormData) {
  await run(form, async (ctx) => {
    await addLedgerEntry(ctx, s(form, "entity_id"), {
      person_label: s(form, "person_label"), date: s(form, "date"), amount: n(form, "amount") ?? 0, kind: s(form, "kind"), description: s(form, "description") || null,
    });
    return "Entry added.";
  });
}

export async function deleteLedgerAction(form: FormData) {
  await run(form, async (ctx) => {
    await deleteLedgerEntry(ctx, s(form, "id"));
    return "Entry removed.";
  });
}

// ---------- payment methods and suppliers ----------
export async function savePaymentMethodAction(form: FormData) {
  await run(form, async (ctx) => {
    if (!s(form, "label")) throw new Invalid("Name the card or account.");
    await upsertPaymentMethod(ctx, s(form, "entity_id"), {
      id: s(form, "id") || undefined, label: s(form, "label"), last4: s(form, "last4") || null,
      owner_kind: s(form, "owner_kind") === "person" ? "person" : "entity", owner_entity_id: s(form, "owner_entity_id") || null,
    });
    return "Payment method saved.";
  });
}

export async function deletePaymentMethodAction(form: FormData) {
  await run(form, async (ctx) => {
    await deletePaymentMethod(ctx, s(form, "id"));
    return "Payment method removed.";
  });
}

export async function saveSupplierAction(form: FormData) {
  await run(form, async (ctx) => {
    if (!s(form, "name")) throw new Invalid("Give the supplier a name.");
    await upsertSupplier(ctx, {
      id: s(form, "id") || undefined, name: s(form, "name"), gst_number: s(form, "gst_number") || null,
      is_overseas: form.get("is_overseas") === "on", default_class: (s(form, "default_class") || null) as GstClass | null, notes: s(form, "notes") || null,
    });
    return "Supplier saved.";
  });
}

// ---------- mailboxes ----------
export async function addMailboxAction(form: FormData) {
  await run(form, async (ctx) => {
    await addMailbox(ctx, { provider: s(form, "provider") as Provider, address: s(form, "address"), entity_ids: form.getAll("entity_ids").map(String), notes: s(form, "notes") });
    return `${s(form, "address")} added. Agents will search it with their own connection.`;
  });
}

export async function updateMailboxAction(form: FormData) {
  await run(form, async (ctx) => {
    await updateMailbox(ctx, s(form, "id"), { entity_ids: form.getAll("entity_ids").map(String), notes: s(form, "notes") });
    return "Mailbox updated.";
  });
}

export async function removeMailboxAction(form: FormData) {
  await run(form, async (ctx) => {
    await removeMailbox(ctx, s(form, "id"));
    return "Mailbox removed. Emails already imported stay.";
  });
}

// ---------- workspace ----------
export async function renameWorkspaceAction(form: FormData) {
  await run(form, async (ctx) => {
    await renameWorkspace(ctx, s(form, "name"));
    return "Workspace renamed.";
  });
}

export async function inviteAction(form: FormData) {
  await run(form, async (ctx) => {
    await invite(ctx, s(form, "email"), (s(form, "role") || "editor") as Role);
    return `${s(form, "email")} can now sign in with their email to join.`;
  });
}

export async function changeRoleAction(form: FormData) {
  await run(form, async (ctx) => {
    await changeRole(ctx, s(form, "user_id"), s(form, "role") as Role);
    return "Role changed.";
  });
}

export async function removeMemberAction(form: FormData) {
  await run(form, async (ctx) => {
    await removeMember(ctx, s(form, "user_id"));
    return "Member removed and their agent tokens revoked.";
  });
}

export async function cancelInviteAction(form: FormData) {
  await run(form, async (ctx) => {
    await cancelInvite(ctx, s(form, "id"));
    return "Invite cancelled.";
  });
}

export async function revokeTokenAction(form: FormData) {
  await run(form, async (ctx) => {
    await revokeToken(ctx, s(form, "id"));
    return "Agent disconnected. Its token stops working now.";
  });
}

export type TokenState = { secret?: string; name?: string; error?: string };

/** Returns the secret to the page once; it is never stored or shown again. */
export async function createTokenAction(_prev: TokenState, form: FormData): Promise<TokenState> {
  const { ctx } = await session();
  try {
    const name = s(form, "name") || "Agent";
    const secret = await createToken(ctx, name, form.get("can_write") === "on");
    revalidatePath("/app/connect");
    return { secret, name };
  } catch (e) {
    return { error: message(e) };
  }
}

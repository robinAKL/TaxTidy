import "server-only";
import { one, q } from "../db";
import { assertAdmin, assertWrite, Invalid, log, NotFound, type Ctx } from "../ctx";
import { isEmail, normaliseEmail } from "../auth";
import { addDocument, storeEmail, type DocKind } from "./documents";
import { getEntity } from "./entities";

// TaxTidy holds no mailbox access. The user lists their mailboxes here; agents search them with their own
// Gmail or Outlook connection and bring the tax emails in with importEmail.
export type Provider = "gmail" | "outlook";
export const PROVIDERS: { value: Provider; label: string }[] = [{ value: "gmail", label: "Gmail" }, { value: "outlook", label: "Outlook" }];
export const MAX_PER_PROVIDER = 2;

export interface Mailbox {
  id: string; provider: Provider; address: string; entity_ids: string[]; notes: string | null;
  checked_until: string | null; last_checked_at: string | null; last_checked_by: string | null; entity_names?: string[];
}

export async function listMailboxes(ctx: Ctx, entityId?: string): Promise<Mailbox[]> {
  return q<Mailbox>(`select m.id, m.provider, m.address, m.entity_ids, m.notes, to_char(m.checked_until,'YYYY-MM-DD') as checked_until,
      m.last_checked_at, m.last_checked_by,
      coalesce((select array_agg(e.name order by e.name) from entities e where e.id = any(m.entity_ids) and e.deleted_at is null), '{}') as entity_names
    from mailboxes m where m.workspace_id = $1 and ($2::uuid is null or $2 = any(m.entity_ids)) order by m.provider, m.created_at`,
    [ctx.workspaceId, entityId ?? null]);
}

export async function addMailbox(ctx: Ctx, m: { provider: Provider; address: string; entity_ids: string[]; notes?: string | null }) {
  assertAdmin(ctx);
  const address = normaliseEmail(m.address);
  if (!isEmail(address)) throw new Invalid("Enter the mailbox's email address.");
  if (!PROVIDERS.some((p) => p.value === m.provider)) throw new Invalid("Choose Gmail or Outlook.");
  const n = await one<{ n: number }>(`select count(*)::int as n from mailboxes where workspace_id = $1 and provider = $2`, [ctx.workspaceId, m.provider]);
  if ((n?.n ?? 0) >= MAX_PER_PROVIDER) throw new Invalid(`You can list up to ${MAX_PER_PROVIDER} ${m.provider === "gmail" ? "Gmail" : "Outlook"} mailboxes. Remove one first.`);
  for (const id of m.entity_ids) await getEntity(ctx, id);
  const dup = await one(`select 1 from mailboxes where workspace_id = $1 and address = $2`, [ctx.workspaceId, address]);
  if (dup) throw new Invalid(`${address} is already listed.`);
  await q(`insert into mailboxes (workspace_id, provider, address, entity_ids, notes) values ($1,$2,$3,$4,$5)`,
    [ctx.workspaceId, m.provider, address, m.entity_ids, m.notes || null]);
  await log(ctx, "mailbox.add", { target: address, detail: { provider: m.provider } });
}

export async function updateMailbox(ctx: Ctx, id: string, m: { entity_ids: string[]; notes?: string | null }) {
  assertAdmin(ctx);
  for (const e of m.entity_ids) await getEntity(ctx, e);
  const r = await one<{ address: string }>(`update mailboxes set entity_ids = $3, notes = $4 where id = $1 and workspace_id = $2 returning address`,
    [id, ctx.workspaceId, m.entity_ids, m.notes || null]);
  if (!r) throw new NotFound("Mailbox not found.");
  await log(ctx, "mailbox.update", { target: r.address });
}

export async function removeMailbox(ctx: Ctx, id: string) {
  assertAdmin(ctx);
  const r = await one<{ address: string }>(`delete from mailboxes where id = $1 and workspace_id = $2 returning address`, [id, ctx.workspaceId]);
  if (!r) throw new NotFound("Mailbox not found.");
  await log(ctx, "mailbox.remove", { target: r.address });
}

/** An agent records how far it has searched a mailbox, so the next agent starts from there. */
export async function markMailboxChecked(ctx: Ctx, address: string, checkedUntil: string) {
  assertWrite(ctx);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedUntil)) throw new Invalid("checked_until must be YYYY-MM-DD");
  const r = await one<{ id: string }>(`update mailboxes set checked_until = greatest(coalesce(checked_until, $3::date), $3::date), last_checked_at = now(), last_checked_by = $4
    where workspace_id = $1 and address = $2 returning id`, [ctx.workspaceId, normaliseEmail(address), checkedUntil, ctx.actor.label]);
  if (!r) throw new NotFound(`${address} is not listed in TaxTidy. Ask the user to add it under Mailboxes.`);
  await log(ctx, "mailbox.checked", { target: address, detail: { checked_until: checkedUntil } });
}

/** Message ids already brought into TaxTidy, so an agent can skip them. */
export async function importedMessageIds(ctx: Ctx, ids: string[]) {
  if (!ids.length) return [];
  const rows = await q<{ message_id: string; entity_id: string; email_id: string }>(
    `select message_id, entity_id, id as email_id from emails where workspace_id = $1 and message_id = any($2)`, [ctx.workspaceId, ids.slice(0, 500)]);
  return rows;
}

export interface ImportEmailInput {
  entity_id: string; message_id: string; mailbox?: string; from?: string; to?: string; subject?: string; sent_at?: string; body_text?: string;
  attachments?: { file_name: string; mime_type: string; content_base64: string; kind?: DocKind }[];
}

export async function importEmail(ctx: Ctx, e: ImportEmailInput) {
  assertWrite(ctx);
  await getEntity(ctx, e.entity_id);
  if (!e.message_id?.trim()) throw new Invalid("message_id is required, so the same email is never imported twice.");
  const existing = await one<{ id: string }>(`select id from emails where entity_id = $1 and message_id = $2`, [e.entity_id, e.message_id]);
  if (existing) return { email_id: existing.id, duplicate: true, documents: [] as { id: string; file_name: string; duplicate: boolean }[] };
  const provider = e.mailbox ? (await one<{ provider: string }>(`select provider from mailboxes where workspace_id = $1 and address = $2`, [ctx.workspaceId, normaliseEmail(e.mailbox)]))?.provider : undefined;
  const emailId = await storeEmail(ctx, e.entity_id, {
    source: provider ? `agent:${provider}` : "agent", messageId: e.message_id, from: e.from, to: e.to, subject: e.subject,
    sentAt: e.sent_at ? new Date(e.sent_at).toISOString() : undefined, text: e.body_text,
  });
  if (e.mailbox) await q(`update emails set mailbox = $2 where id = $1`, [emailId, normaliseEmail(e.mailbox)]);
  const documents: { id: string; file_name: string; duplicate: boolean }[] = [];
  for (const a of (e.attachments ?? []).slice(0, 20)) {
    const r = await addDocument(ctx, e.entity_id, {
      name: a.file_name, mime: a.mime_type, data: Buffer.from(a.content_base64, "base64"), emailId, source: "email",
      kind: a.kind ?? (/invoice/i.test(a.file_name) ? "invoice" : /receipt/i.test(a.file_name) ? "receipt" : "other"),
    });
    documents.push({ id: r.id, file_name: a.file_name, duplicate: r.duplicate });
  }
  if (documents.length) await q(`update emails set has_attachments = true where id = $1`, [emailId]);
  else if (e.body_text?.trim()) {
    const r = await addDocument(ctx, e.entity_id, {
      name: `${(e.subject ?? "email").replace(/[\\/:*?"<>|]/g, " ").slice(0, 80)}.txt`, mime: "text/plain", emailId, source: "email", kind: "receipt",
      data: Buffer.from(`From: ${e.from ?? ""}\nSubject: ${e.subject ?? ""}\nDate: ${e.sent_at ?? ""}\n\n${e.body_text}`),
    });
    documents.push({ id: r.id, file_name: "email body", duplicate: r.duplicate });
  }
  return { email_id: emailId, duplicate: false, documents };
}

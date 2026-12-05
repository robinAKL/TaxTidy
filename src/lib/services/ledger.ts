import "server-only";
import { one, q } from "../db";
import { assertWrite, Invalid, log, NotFound, type Ctx } from "../ctx";
import { GST_CLASSES, type GstClass } from "../tax-core/gst";
import { gstFromInclusive } from "../tax-core/money";
import { formatIrd, isValidIrd } from "../tax-core/ird";
import { getEntity } from "./entities";

// ---------- suppliers ----------
export interface Supplier { id: string; name: string; gst_number: string | null; gst_valid: boolean | null; is_overseas: boolean; default_class: GstClass | null; notes: string | null }

export async function listSuppliers(ctx: Ctx, search?: string) {
  return q<Supplier>(`select id, name, gst_number, gst_valid, is_overseas, default_class, notes from suppliers
    where workspace_id = $1 and deleted_at is null and ($2::text is null or name ilike '%' || $2 || '%') order by name`, [ctx.workspaceId, search ?? null]);
}

export async function upsertSupplier(ctx: Ctx, s: Partial<Supplier> & { name: string }) {
  assertWrite(ctx);
  const gst = s.gst_number ? formatIrd(s.gst_number) : null;
  const valid = s.gst_number ? isValidIrd(s.gst_number) : null;
  const existing = s.id
    ? await one<{ id: string }>(`select id from suppliers where id = $1 and workspace_id = $2`, [s.id, ctx.workspaceId])
    : await one<{ id: string }>(`select id from suppliers where workspace_id = $1 and lower(name) = lower($2) and deleted_at is null`, [ctx.workspaceId, s.name]);
  if (existing) {
    await q(`update suppliers set name = $2, gst_number = coalesce($3, gst_number), gst_valid = coalesce($4, gst_valid), is_overseas = coalesce($5, is_overseas),
      default_class = coalesce($6, default_class), notes = coalesce($7, notes) where id = $1`,
      [existing.id, s.name, gst, valid, s.is_overseas ?? null, s.default_class ?? null, s.notes ?? null]);
    await log(ctx, "supplier.update", { target: s.name });
    return existing.id;
  }
  const row = await one<{ id: string }>(`insert into suppliers (workspace_id, name, gst_number, gst_valid, is_overseas, default_class, notes)
    values ($1,$2,$3,$4,$5,$6,$7) returning id`, [ctx.workspaceId, s.name, gst, valid, s.is_overseas ?? false, s.default_class ?? null, s.notes ?? null]);
  await log(ctx, "supplier.create", { target: s.name });
  return row!.id;
}

// ---------- payment methods ----------
export interface PaymentMethod { id: string; entity_id: string; label: string; last4: string | null; owner_kind: "entity" | "person"; owner_entity_id: string | null; owner_name: string | null }

export async function listPaymentMethods(ctx: Ctx, entityId: string) {
  return q<PaymentMethod>(`select p.id, p.entity_id, p.label, p.last4, p.owner_kind, p.owner_entity_id, o.name as owner_name
    from payment_methods p left join entities o on o.id = p.owner_entity_id
    where p.entity_id = $1 and p.workspace_id = $2 and p.deleted_at is null order by p.owner_kind, p.label`, [entityId, ctx.workspaceId]);
}

export async function upsertPaymentMethod(ctx: Ctx, entityId: string, p: { id?: string; label: string; last4?: string | null; owner_kind: "entity" | "person"; owner_entity_id?: string | null }) {
  assertWrite(ctx);
  await getEntity(ctx, entityId);
  if (p.last4 && !/^\d{4}$/.test(p.last4)) throw new Invalid("Last four digits must be four numbers.");
  if (p.id) {
    await q(`update payment_methods set label=$3, last4=$4, owner_kind=$5, owner_entity_id=$6 where id=$1 and workspace_id=$2`,
      [p.id, ctx.workspaceId, p.label, p.last4 || null, p.owner_kind, p.owner_entity_id || null]);
  } else {
    await q(`insert into payment_methods (workspace_id, entity_id, label, last4, owner_kind, owner_entity_id) values ($1,$2,$3,$4,$5,$6)`,
      [ctx.workspaceId, entityId, p.label, p.last4 || null, p.owner_kind, p.owner_entity_id || null]);
  }
  await log(ctx, "payment_method.save", { entityId, target: `${p.label} ${p.last4 ?? ""}`.trim() });
}

export async function deletePaymentMethod(ctx: Ctx, id: string) {
  assertWrite(ctx);
  const p = await one<{ entity_id: string; label: string }>(`select entity_id, label from payment_methods where id=$1 and workspace_id=$2`, [id, ctx.workspaceId]);
  if (!p) throw new NotFound("Payment method not found.");
  await q(`update payment_methods set deleted_at = now() where id = $1`, [id]);
  await log(ctx, "payment_method.delete", { entityId: p.entity_id, target: p.label });
}

// ---------- transactions ----------
export interface Txn {
  id: string; entity_id: string; document_id: string | null; direction: "purchase" | "sale"; date: string; supplier_id: string | null;
  counterparty: string | null; invoice_no: string | null; description: string | null; currency: string; amount_foreign: string | null;
  amount_nzd: string; gst_amount: string; gst_class: GstClass; period_id: string | null; deductible_pct: string; private_pct: string;
  payment_method_id: string | null; payment_label: string | null; paid_by_person: boolean; status: "draft" | "confirmed"; notes: string | null;
  document_name: string | null;
}

const TXN_COLS = `t.id, t.entity_id, t.document_id, t.direction, to_char(t.date,'YYYY-MM-DD') as date, t.supplier_id,
  coalesce(s.name, t.counterparty) as counterparty, t.invoice_no, t.description, t.currency, t.amount_foreign, t.amount_nzd, t.gst_amount,
  t.gst_class, t.period_id, t.deductible_pct, t.private_pct, t.payment_method_id,
  case when p.id is null then null else trim(p.label || ' ' || coalesce(p.last4,'')) end as payment_label,
  coalesce(p.owner_kind = 'person', false) as paid_by_person, t.status, t.notes, d.file_name as document_name`;
const TXN_FROM = `from transactions t left join suppliers s on s.id = t.supplier_id left join payment_methods p on p.id = t.payment_method_id
  left join documents d on d.id = t.document_id`;

export interface TxnFilter { from?: string; to?: string; gstClass?: string; status?: string; periodId?: string; search?: string; direction?: string }

export async function listTransactions(ctx: Ctx, entityId: string, f: TxnFilter = {}) {
  await getEntity(ctx, entityId);
  return q<Txn>(`select ${TXN_COLS} ${TXN_FROM}
    where t.entity_id = $1 and t.workspace_id = $2 and t.deleted_at is null
      and ($3::date is null or t.date >= $3) and ($4::date is null or t.date <= $4)
      and ($5::text is null or t.gst_class = $5) and ($6::text is null or t.status = $6)
      and ($7::uuid is null or t.period_id = $7)
      and ($8::text is null or coalesce(s.name, t.counterparty, '') ilike '%' || $8 || '%' or coalesce(t.description,'') ilike '%' || $8 || '%' or coalesce(t.invoice_no,'') ilike '%' || $8 || '%')
      and ($9::text is null or t.direction = $9)
    order by t.date desc, t.created_at desc limit 1000`,
    [entityId, ctx.workspaceId, f.from || null, f.to || null, f.gstClass || null, f.status || null, f.periodId || null, f.search || null, f.direction || null]);
}

export async function getTransaction(ctx: Ctx, id: string) {
  const t = await one<Txn>(`select ${TXN_COLS} ${TXN_FROM} where t.id = $1 and t.workspace_id = $2 and t.deleted_at is null`, [id, ctx.workspaceId]).catch(() => undefined);
  if (!t) throw new NotFound("Transaction not found.");
  return t;
}

export interface TxnInput {
  id?: string; direction?: "purchase" | "sale"; date: string; supplier?: string | null; supplier_id?: string | null; invoice_no?: string | null;
  description?: string | null; currency?: string; amount_foreign?: number | null; amount_nzd: number; gst_amount?: number | null;
  gst_class?: GstClass; period_id?: string | null; deductible_pct?: number; private_pct?: number; payment_method_id?: string | null;
  document_id?: string | null; status?: "draft" | "confirmed"; notes?: string | null;
}

const CLASSES = new Set(GST_CLASSES.map((c) => c.value));

export async function upsertTransactions(ctx: Ctx, entityId: string, items: TxnInput[]) {
  assertWrite(ctx);
  await getEntity(ctx, entityId);
  if (items.length > 100) throw new Invalid("Send at most 100 transactions per call.");
  const results: { id?: string; ok: boolean; error?: string }[] = [];
  for (const it of items) {
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date)) throw new Invalid("date must be YYYY-MM-DD");
      if (!Number.isFinite(Number(it.amount_nzd))) throw new Invalid("amount_nzd must be a number");
      if (it.gst_class && !CLASSES.has(it.gst_class)) throw new Invalid(`unknown gst_class ${it.gst_class}`);
      let supplierId = it.supplier_id ?? null;
      if (!supplierId && it.supplier) supplierId = await upsertSupplier(ctx, { name: it.supplier });
      const cls = it.gst_class ?? "unclassified";
      const gst = it.gst_amount ?? (cls === "claimable" || cls === "capital" ? gstFromInclusive(Number(it.amount_nzd)) : 0);
      const vals = [it.direction ?? "purchase", it.date, supplierId, it.supplier ?? null, it.invoice_no ?? null, it.description ?? null,
        it.currency ?? "NZD", it.amount_foreign ?? null, it.amount_nzd, gst, cls, it.period_id ?? null, it.deductible_pct ?? 100,
        it.private_pct ?? 0, it.payment_method_id ?? null, it.document_id ?? null, it.status ?? "draft", it.notes ?? null];
      let id = it.id;
      if (id) {
        const ok = await one(`update transactions set direction=$3, date=$4, supplier_id=$5, counterparty=$6, invoice_no=$7, description=$8, currency=$9,
          amount_foreign=$10, amount_nzd=$11, gst_amount=$12, gst_class=$13, period_id=$14, deductible_pct=$15, private_pct=$16,
          payment_method_id=$17, document_id=$18, status=$19, notes=$20, updated_at=now()
          where id=$1 and workspace_id=$2 and deleted_at is null returning id`, [id, ctx.workspaceId, ...vals]);
        if (!ok) throw new NotFound("transaction not found");
      } else {
        const row = await one<{ id: string }>(`insert into transactions (workspace_id, entity_id, direction, date, supplier_id, counterparty, invoice_no, description,
          currency, amount_foreign, amount_nzd, gst_amount, gst_class, period_id, deductible_pct, private_pct, payment_method_id, document_id, status, notes)
          values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) returning id`, [ctx.workspaceId, entityId, ...vals]);
        id = row!.id;
      }
      if (it.document_id) await q(`update documents set status = 'processed' where id = $1 and workspace_id = $2`, [it.document_id, ctx.workspaceId]);
      await syncLedgerForTxn(ctx, entityId, id!);
      await invalidateApprovals(ctx, entityId, it.date, it.period_id ?? null);
      results.push({ id, ok: true });
    } catch (e) {
      results.push({ id: it.id, ok: false, error: (e as Error).message });
    }
  }
  const ok = results.filter((r) => r.ok).length;
  await log(ctx, "transactions.upsert", { entityId, detail: { ok, failed: results.length - ok } });
  return results;
}

export async function deleteTransaction(ctx: Ctx, id: string) {
  assertWrite(ctx);
  const t = await getTransaction(ctx, id);
  await q(`update transactions set deleted_at = now() where id = $1`, [id]);
  await q(`update ledger_entries set deleted_at = now() where transaction_id = $1`, [id]);
  await invalidateApprovals(ctx, t.entity_id, t.date, t.period_id);
  await log(ctx, "transaction.delete", { entityId: t.entity_id, target: `${t.counterparty ?? ""} ${t.amount_nzd}`.trim() });
}

/** A change to the numbers behind an approved return revokes the approval. */
async function invalidateApprovals(ctx: Ctx, entityId: string, date: string, periodId: string | null) {
  const affected = await q<{ id: string }>(`select f.id from filings f join tax_periods p on p.id = f.period_id
    where p.entity_id = $1 and f.status in ('ready_for_review','approved') and (p.id = $3 or ($2::date between p.start_date and p.end_date))`, [entityId, date, periodId]);
  for (const f of affected) {
    await q(`update approvals set revoked_at = now(), revoke_reason = 'figures changed' where filing_id = $1 and revoked_at is null`, [f.id]);
    await q(`update filings set status = 'in_progress', updated_at = now() where id = $1`, [f.id]);
    await log(ctx, "filing.approval_revoked", { entityId, target: f.id, detail: { reason: "figures changed" } });
  }
}

// ---------- shareholder current account ----------
async function syncLedgerForTxn(ctx: Ctx, entityId: string, txnId: string) {
  const t = await one<{ date: string; amount_nzd: string; owner_kind: string | null; owner_name: string | null; label: string | null; gst_class: string; counterparty: string | null; invoice_no: string | null }>(
    `select to_char(t.date,'YYYY-MM-DD') as date, t.amount_nzd, p.owner_kind, o.name as owner_name, p.label, t.gst_class,
       coalesce(s.name, t.counterparty) as counterparty, t.invoice_no
     from transactions t left join payment_methods p on p.id = t.payment_method_id left join entities o on o.id = p.owner_entity_id
     left join suppliers s on s.id = t.supplier_id where t.id = $1`, [txnId]);
  const personal = t?.owner_kind === "person" && !["personal", "not_this_entity"].includes(t.gst_class);
  if (!personal) {
    await q(`delete from ledger_entries where transaction_id = $1`, [txnId]);
    return;
  }
  const desc = `${t!.counterparty ?? "Expense"} ${t!.invoice_no ?? ""}`.trim();
  await q(`insert into ledger_entries (workspace_id, entity_id, person_label, date, amount, kind, description, transaction_id)
    values ($1,$2,$3,$4,$5,'shareholder_paid',$6,$7)
    on conflict (transaction_id) do update set person_label = excluded.person_label, date = excluded.date, amount = excluded.amount, description = excluded.description, deleted_at = null`,
    [ctx.workspaceId, entityId, t!.owner_name ?? t!.label ?? "Shareholder", t!.date, Math.abs(Number(t!.amount_nzd)), desc, txnId]);
}

export interface LedgerEntry { id: string; person_label: string; date: string; amount: string; kind: string; description: string | null; transaction_id: string | null; balance?: number }

export async function listLedger(ctx: Ctx, entityId: string) {
  await getEntity(ctx, entityId);
  const rows = await q<LedgerEntry>(`select id, person_label, to_char(date,'YYYY-MM-DD') as date, amount, kind, description, transaction_id
    from ledger_entries where entity_id = $1 and workspace_id = $2 and deleted_at is null order by date, created_at`, [entityId, ctx.workspaceId]);
  let bal = 0;
  for (const r of rows) {
    const sign = r.kind === "shareholder_paid" || r.kind === "loan" ? 1 : -1;
    bal = Math.round((bal + sign * Number(r.amount)) * 100) / 100;
    r.balance = bal;
  }
  return { rows, balance: bal };
}

export async function addLedgerEntry(ctx: Ctx, entityId: string, e: { person_label: string; date: string; amount: number; kind: string; description?: string | null }) {
  assertWrite(ctx);
  await getEntity(ctx, entityId);
  if (!(Number(e.amount) > 0)) throw new Invalid("Amount must be more than zero.");
  if (!["reimbursement", "salary", "dividend", "loan", "shareholder_paid", "other"].includes(e.kind)) throw new Invalid("Unknown entry kind.");
  await q(`insert into ledger_entries (workspace_id, entity_id, person_label, date, amount, kind, description) values ($1,$2,$3,$4,$5,$6,$7)`,
    [ctx.workspaceId, entityId, e.person_label, e.date, e.amount, e.kind, e.description ?? null]);
  await log(ctx, "ledger.add", { entityId, target: `${e.kind} ${e.amount}`, detail: e });
}

export async function deleteLedgerEntry(ctx: Ctx, id: string) {
  assertWrite(ctx);
  const r = await one<{ entity_id: string; transaction_id: string | null }>(`select entity_id, transaction_id from ledger_entries where id=$1 and workspace_id=$2`, [id, ctx.workspaceId]);
  if (!r) throw new NotFound("Entry not found.");
  if (r.transaction_id) throw new Invalid("This entry comes from a transaction paid by a personal card. Change the transaction instead.");
  await q(`update ledger_entries set deleted_at = now() where id = $1`, [id]);
  await log(ctx, "ledger.delete", { entityId: r.entity_id, target: id });
}

/** Bulk edits from the transactions table: classify, confirm or delete many rows at once. */
export async function bulkUpdateTransactions(ctx: Ctx, entityId: string, ids: string[], change: { gst_class?: GstClass; status?: "draft" | "confirmed" }) {
  assertWrite(ctx);
  await getEntity(ctx, entityId);
  if (!ids.length) throw new Invalid("Select at least one transaction.");
  if (change.gst_class && !CLASSES.has(change.gst_class)) throw new Invalid("Unknown GST class.");
  let n = 0;
  for (const id of ids.slice(0, 500)) {
    const t = await one<{ date: string; period_id: string | null; amount_nzd: string; gst_class: string }>(
      `select to_char(date,'YYYY-MM-DD') as date, period_id, amount_nzd, gst_class from transactions where id = $1 and entity_id = $2 and workspace_id = $3 and deleted_at is null`,
      [id, entityId, ctx.workspaceId]);
    if (!t) continue;
    if (change.gst_class) {
      const gst = change.gst_class === "claimable" || change.gst_class === "capital" ? gstFromInclusive(Number(t.amount_nzd)) : 0;
      await q(`update transactions set gst_class = $2, gst_amount = $3, updated_at = now() where id = $1`, [id, change.gst_class, gst]);
    }
    if (change.status) await q(`update transactions set status = $2, updated_at = now() where id = $1`, [id, change.status]);
    await syncLedgerForTxn(ctx, entityId, id);
    if (change.gst_class && change.gst_class !== t.gst_class) await invalidateApprovals(ctx, entityId, t.date, t.period_id);
    n++;
  }
  await log(ctx, "transactions.bulk_update", { entityId, detail: { count: n, ...change } });
  return n;
}

export async function bulkDeleteTransactions(ctx: Ctx, entityId: string, ids: string[]) {
  assertWrite(ctx);
  for (const id of ids.slice(0, 500)) await deleteTransaction(ctx, id);
  return ids.length;
}

export async function restoreTransactions(ctx: Ctx, ids: string[]) {
  assertWrite(ctx);
  for (const id of ids.slice(0, 500)) {
    const t = await one<{ entity_id: string; date: string; period_id: string | null }>(
      `update transactions set deleted_at = null, updated_at = now() where id = $1 and workspace_id = $2 returning entity_id, to_char(date,'YYYY-MM-DD') as date, period_id`,
      [id, ctx.workspaceId]);
    if (!t) continue;
    await syncLedgerForTxn(ctx, t.entity_id, id);
    await invalidateApprovals(ctx, t.entity_id, t.date, t.period_id);
    await log(ctx, "transaction.restore", { entityId: t.entity_id, target: id });
  }
}

import "server-only";
import { one, q } from "../db";
import { assertApprover, assertWrite, Forbidden, Invalid, log, NotFound, type Ctx } from "../ctx";
import { sha256 } from "../crypto";
import { computeGstReturn, type GstFigures, type GstLine } from "../tax-core/gst";
import { gstPeriodFor, previousGstPeriod, todayNz, type GstFrequency } from "../tax-core/periods";
import { getEntity } from "./entities";

export type FilingStatus = "not_started" | "in_progress" | "ready_for_review" | "approved" | "submitted" | "settled";
export const STATUS_LABEL: Record<FilingStatus, string> = {
  not_started: "Not started", in_progress: "In progress", ready_for_review: "Waiting for approval",
  approved: "Approved", submitted: "Filed with IRD", settled: "Settled",
};

export interface FilingRow {
  id: string; period_id: string; entity_id: string; tax_type: string; start_date: string; end_date: string; due_date: string;
  status: FilingStatus; figures: GstFigures | null; figures_hash: string | null; confirmation_no: string | null;
  submitted_at: string | null; submitted_by: string | null; settled_at: string | null; settlement_amount: string | null;
}

const FILING_COLS = `f.id, f.period_id, p.entity_id, p.tax_type, to_char(p.start_date,'YYYY-MM-DD') as start_date,
  to_char(p.end_date,'YYYY-MM-DD') as end_date, to_char(p.due_date,'YYYY-MM-DD') as due_date, f.status, f.figures, f.figures_hash,
  f.confirmation_no, f.submitted_at, f.submitted_by, to_char(f.settled_at,'YYYY-MM-DD') as settled_at, f.settlement_amount`;

async function ensurePeriod(ctx: Ctx, entityId: string, taxType: string, p: { start: string; end: string; due: string }) {
  await q(`insert into tax_periods (workspace_id, entity_id, tax_type, start_date, end_date, due_date) values ($1,$2,$3,$4,$5,$6)
    on conflict (entity_id, tax_type, start_date) do nothing`, [ctx.workspaceId, entityId, taxType, p.start, p.end, p.due]);
  const period = await one<{ id: string }>(`select id from tax_periods where entity_id=$1 and tax_type=$2 and start_date=$3`, [entityId, taxType, p.start]);
  await q(`insert into filings (workspace_id, period_id) values ($1,$2) on conflict (period_id) do nothing`, [ctx.workspaceId, period!.id]);
}

/** Make sure the current and previous GST periods exist (and every period since registration, up to 12). */
export async function ensureGstPeriods(ctx: Ctx, entityId: string) {
  const e = await getEntity(ctx, entityId);
  if (!e.gst_registered || !e.gst_frequency) return;
  const freq = e.gst_frequency as GstFrequency;
  const endMonth = e.gst_period_end_month ?? (freq === "six_monthly" ? 3 : freq === "two_monthly" ? 2 : 1);
  let date = todayNz();
  const from = e.gst_registered_from ?? previousGstPeriod(date, freq, endMonth).start;
  for (let i = 0; i < 12; i++) {
    const p = gstPeriodFor(date, freq, endMonth);
    const start = p.start < from ? from : p.start;
    await ensurePeriod(ctx, entityId, "GST", { ...p, start });
    if (p.start <= from) break;
    date = previousGstPeriod(date, freq, endMonth).end;
  }
}

export async function listFilings(ctx: Ctx, entityId?: string) {
  return q<FilingRow & { entity_name: string }>(`select ${FILING_COLS}, e.name as entity_name from filings f join tax_periods p on p.id = f.period_id
    join entities e on e.id = p.entity_id
    where f.workspace_id = $1 and e.deleted_at is null and ($2::uuid is null or p.entity_id = $2) order by p.end_date desc`, [ctx.workspaceId, entityId ?? null]);
}

async function filingRow(ctx: Ctx, filingId: string) {
  const f = await one<FilingRow>(`select ${FILING_COLS} from filings f join tax_periods p on p.id = f.period_id where f.id = $1 and f.workspace_id = $2`,
    [filingId, ctx.workspaceId]).catch(() => undefined);
  if (!f) throw new NotFound("Filing not found.");
  return f;
}

export interface GstLineRow { id: string; date: string; counterparty: string | null; invoice_no: string | null; amount_nzd: string; gst_amount: string; gst_class: string; direction: string; private_pct: string; status: string; carried: boolean }

/** Transactions that belong to a GST period: assigned to it, or dated inside it and not assigned elsewhere. */
export async function periodLines(ctx: Ctx, f: Pick<FilingRow, "entity_id" | "period_id" | "start_date" | "end_date">) {
  return q<GstLineRow>(`select t.id, to_char(t.date,'YYYY-MM-DD') as date, coalesce(s.name, t.counterparty) as counterparty, t.invoice_no, t.amount_nzd,
      t.gst_amount, t.gst_class, t.direction, t.private_pct, t.status, (t.period_id is not null) as carried
    from transactions t left join suppliers s on s.id = t.supplier_id
    where t.entity_id = $1 and t.workspace_id = $2 and t.deleted_at is null
      and (t.period_id = $3 or (t.period_id is null and t.date between $4 and $5))
    order by t.date`, [f.entity_id, ctx.workspaceId, f.period_id, f.start_date, f.end_date]);
}

const hashFigures = (periodId: string, fig: GstFigures) => sha256(JSON.stringify([periodId, fig]));

export async function getFiling(ctx: Ctx, filingId: string) {
  const f = await filingRow(ctx, filingId);
  const entity = await getEntity(ctx, f.entity_id);
  const lines = await periodLines(ctx, f);
  const figures = computeGstReturn(lines.map((l): GstLine => ({ direction: l.direction as GstLine["direction"], amount_nzd: Number(l.amount_nzd), gst_class: l.gst_class as GstLine["gst_class"], private_pct: Number(l.private_pct) })));
  const hash = hashFigures(f.period_id, figures);
  const approval = await one<{ id: string; figures_hash: string; approved_at: string; approver: string }>(
    `select a.id, a.figures_hash, a.approved_at, u.email as approver from approvals a join users u on u.id = a.approved_by
     where a.filing_id = $1 and a.revoked_at is null order by a.approved_at desc limit 1`, [filingId]);
  const questions = await q<{ id: string; text: string; status: string; answer: string | null }>(
    `select id, text, status, answer from questions where entity_id = $1 and (filing_id = $2 or filing_id is null) and status = 'open' order by created_at`, [f.entity_id, filingId]);
  const unsorted = lines.filter((l) => l.gst_class === "unclassified").length;
  const blockers: string[] = [];
  if (unsorted) blockers.push(`${unsorted} transaction${unsorted === 1 ? " is" : "s are"} not sorted yet.`);
  if (questions.length) blockers.push(`${questions.length} open question${questions.length === 1 ? "" : "s"} to answer first.`);
  const timeline = await q<{ action: string; actor_label: string; actor_kind: string; created_at: string; detail: unknown }>(
    `select action, actor_label, actor_kind, created_at, detail from activity_log where workspace_id = $1 and target = $2 order by created_at`, [ctx.workspaceId, filingId]);
  return {
    filing: f, entity, lines, figures, hash, approval: approval ?? null, questions, blockers, timeline,
    approvalMatches: Boolean(approval && approval.figures_hash === hash),
  };
}

export async function saveDraft(ctx: Ctx, filingId: string) {
  assertWrite(ctx);
  const d = await getFiling(ctx, filingId);
  if (d.filing.status === "submitted" || d.filing.status === "settled") throw new Invalid("This return is already filed.");
  const status = d.filing.status === "not_started" ? "in_progress" : d.filing.status;
  const changed = d.filing.figures_hash !== d.hash;
  await q(`update filings set figures = $2, figures_hash = $3, status = $4, updated_at = now() where id = $1`, [filingId, JSON.stringify(d.figures), d.hash, changed && (status === "approved" || status === "ready_for_review") ? "in_progress" : status]);
  if (changed && d.approval) await q(`update approvals set revoked_at = now(), revoke_reason = 'figures changed' where filing_id = $1 and revoked_at is null`, [filingId]);
  await log(ctx, "filing.draft_saved", { entityId: d.entity.id, target: filingId, detail: { box15: d.figures.box15 } });
  return getFiling(ctx, filingId);
}

export async function requestApproval(ctx: Ctx, filingId: string) {
  assertWrite(ctx);
  const d = await saveDraft(ctx, filingId);
  if (d.blockers.length) throw new Invalid(`Not ready for approval: ${d.blockers.join(" ")}`);
  await q(`update filings set status = 'ready_for_review', updated_at = now() where id = $1`, [filingId]);
  await log(ctx, "filing.approval_requested", { entityId: d.entity.id, target: filingId, detail: { box15: d.figures.box15 } });
}

export async function approve(ctx: Ctx, filingId: string) {
  assertApprover(ctx);
  const d = await getFiling(ctx, filingId);
  if (d.filing.status !== "ready_for_review") throw new Invalid("Only a return waiting for approval can be approved.");
  if (d.blockers.length) throw new Invalid(d.blockers.join(" "));
  if (d.filing.figures_hash !== d.hash) throw new Invalid("The figures changed since approval was requested. Ask for approval again.");
  await q(`insert into approvals (filing_id, figures_hash, approved_by) values ($1,$2,$3)`, [filingId, d.hash, ctx.actor.userId]);
  await q(`update filings set status = 'approved', updated_at = now() where id = $1`, [filingId]);
  await log(ctx, "filing.approved", { entityId: d.entity.id, target: filingId, detail: { box15: d.figures.box15 } });
}

export async function sendBack(ctx: Ctx, filingId: string, reason: string) {
  assertApprover(ctx);
  const d = await getFiling(ctx, filingId);
  await q(`update approvals set revoked_at = now(), revoke_reason = $2 where filing_id = $1 and revoked_at is null`, [filingId, reason || "sent back"]);
  await q(`update filings set status = 'in_progress', updated_at = now() where id = $1`, [filingId]);
  await log(ctx, "filing.sent_back", { entityId: d.entity.id, target: filingId, detail: { reason } });
}

/** Checked before an agent files: approved, and the approved figures are the figures today. */
export async function approvalStatus(ctx: Ctx, filingId: string) {
  const d = await getFiling(ctx, filingId);
  const ok = d.filing.status === "approved" && d.approvalMatches;
  return {
    ok_to_submit: ok,
    status: d.filing.status,
    approved_by: d.approval?.approver ?? null,
    approved_at: d.approval?.approved_at ?? null,
    figures: d.figures,
    reason: ok ? null : d.filing.status !== "approved" ? `Status is ${STATUS_LABEL[d.filing.status]}. A person must approve it in TaxTidy first.` : "The figures changed after approval.",
  };
}

export async function recordSubmission(ctx: Ctx, filingId: string, sub: { confirmation_no: string; box15?: number; submitted_at?: string }) {
  assertWrite(ctx);
  const s = await approvalStatus(ctx, filingId);
  if (!s.ok_to_submit) throw new Forbidden(`Cannot record a submission: ${s.reason}`);
  if (!sub.confirmation_no?.trim()) throw new Invalid("A confirmation number from myIR is required.");
  if (sub.box15 !== undefined && Math.round(sub.box15 * 100) !== Math.round(s.figures.box15 * 100)) {
    throw new Invalid(`myIR shows ${sub.box15} but the approved figure is ${s.figures.box15}. Stop and ask the user.`);
  }
  const d = await getFiling(ctx, filingId);
  await q(`update filings set status='submitted', confirmation_no=$2, submitted_at=coalesce($3::timestamptz, now()), submitted_by=$4, figures=$5, figures_hash=$6, updated_at=now() where id=$1`,
    [filingId, sub.confirmation_no.trim(), sub.submitted_at ?? null, ctx.actor.label, JSON.stringify(d.figures), d.hash]);
  await log(ctx, "filing.submitted", { entityId: d.entity.id, target: filingId, detail: { confirmation_no: sub.confirmation_no, box15: d.figures.box15 } });
}

export async function recordSettlement(ctx: Ctx, filingId: string, st: { date: string; amount: number }) {
  assertWrite(ctx);
  const d = await getFiling(ctx, filingId);
  if (d.filing.status !== "submitted") throw new Invalid("Record the submission first.");
  await q(`update filings set status='settled', settled_at=$2, settlement_amount=$3, updated_at=now() where id=$1`, [filingId, st.date, st.amount]);
  await log(ctx, "filing.settled", { entityId: d.entity.id, target: filingId, detail: st });
}

export async function assignTxnToPeriod(ctx: Ctx, txnId: string, periodId: string | null) {
  assertWrite(ctx);
  if (periodId) {
    const p = await one(`select 1 from tax_periods where id = $1 and workspace_id = $2`, [periodId, ctx.workspaceId]);
    if (!p) throw new NotFound("Period not found.");
  }
  await q(`update transactions set period_id = $3, updated_at = now() where id = $1 and workspace_id = $2`, [txnId, ctx.workspaceId, periodId]);
}

import "server-only";
import { q } from "../db";
import type { Ctx } from "../ctx";
import { todayNz } from "../tax-core/periods";
import { listFilings, type FilingRow } from "./filings";

// Read-only figures for the dashboards. Every query takes an optional entity, so the workspace
// overview and the entity page share them.

/** First day of the NZ tax year (1 April) that contains `today`. */
export function taxYearStart(today = todayNz()) {
  const [y, m] = today.split("-").map(Number);
  return `${m >= 4 ? y : y - 1}-04-01`;
}

const SPEND = `t.workspace_id = $1 and t.deleted_at is null and e.deleted_at is null and t.direction = 'purchase' and t.date >= $2::date
  and ($3::uuid is null or t.entity_id = $3)`;
const BUSINESS = `t.gst_class not in ('personal','not_this_entity')`;

export interface PeriodPoint { end: string; start: string; box15: number; filed: boolean; entities: string[] }

/** GST result per period, oldest first: filed returns use the filed figures, open ones the live working. */
export function gstByPeriod(filings: (FilingRow & { entity_name: string })[], live: Map<string, number>, limit = 8): PeriodPoint[] {
  const byEnd = new Map<string, PeriodPoint>();
  for (const f of filings) {
    if (f.tax_type !== "GST") continue;
    const filed = f.status === "submitted" || f.status === "settled";
    const v = filed ? f.figures?.box15 : live.get(f.id);
    if (v === undefined || v === null || (!filed && !f.figures && !live.has(f.id))) continue;
    const p = byEnd.get(f.end_date) ?? { end: f.end_date, start: f.start_date, box15: 0, filed: true, entities: [] };
    p.box15 = Math.round((p.box15 + Number(v)) * 100) / 100;
    p.filed = p.filed && filed;
    if (f.start_date < p.start) p.start = f.start_date;
    p.entities.push(f.entity_name);
    byEnd.set(f.end_date, p);
  }
  return [...byEnd.values()].sort((a, b) => a.end.localeCompare(b.end)).slice(-limit);
}

export async function spendByMonth(ctx: Ctx, entityId?: string, from = taxYearStart()) {
  return q<{ month: string; total: number; gst: number }>(`select to_char(date_trunc('month', t.date),'YYYY-MM-DD') as month,
      sum(t.amount_nzd)::float8 as total, sum(case when t.gst_class in ('claimable','capital') then t.gst_amount else 0 end)::float8 as gst
    from transactions t join entities e on e.id = t.entity_id where ${SPEND} and ${BUSINESS} group by 1 order by 1`, [ctx.workspaceId, from, entityId ?? null]);
}

export async function spendByClass(ctx: Ctx, entityId?: string, from = taxYearStart()) {
  return q<{ gst_class: string; total: number; gst: number; n: number }>(`select t.gst_class, sum(t.amount_nzd)::float8 as total,
      sum(t.gst_amount)::float8 as gst, count(*)::int as n
    from transactions t join entities e on e.id = t.entity_id where ${SPEND} group by 1 order by 2 desc`, [ctx.workspaceId, from, entityId ?? null]);
}

export async function topSuppliers(ctx: Ctx, entityId?: string, from = taxYearStart(), limit = 6) {
  return q<{ name: string; total: number; n: number }>(`select coalesce(s.name, nullif(t.counterparty,''), 'Unknown') as name,
      sum(t.amount_nzd)::float8 as total, count(*)::int as n
    from transactions t join entities e on e.id = t.entity_id left join suppliers s on s.id = t.supplier_id
    where ${SPEND} and ${BUSINESS} group by 1 order by 2 desc limit ${Number(limit)}`, [ctx.workspaceId, from, entityId ?? null]);
}

/** What each entity owes the people who paid its costs (positive) or is owed by them (negative).
 *  The sign comes from the kind, so it holds whether amounts are stored unsigned or signed. */
export async function shareholderBalances(ctx: Ctx, entityId?: string) {
  return q<{ entity_id: string; entity_name: string; person: string; balance: number; paid: number; repaid: number }>(`select l.entity_id, e.name as entity_name,
      l.person_label as person,
      sum(case when l.kind in ('shareholder_paid','loan') then abs(l.amount) else -abs(l.amount) end)::float8 as balance,
      sum(case when l.kind in ('shareholder_paid','loan') then abs(l.amount) else 0 end)::float8 as paid,
      sum(case when l.kind in ('shareholder_paid','loan') then 0 else abs(l.amount) end)::float8 as repaid
    from ledger_entries l join entities e on e.id = l.entity_id
    where l.workspace_id = $1 and l.deleted_at is null and e.deleted_at is null and ($2::uuid is null or l.entity_id = $2)
    group by 1, 2, 3 order by 4 desc`, [ctx.workspaceId, entityId ?? null]);
}

export async function documentsThisMonth(ctx: Ctx, entityId?: string) {
  const [r] = await q<{ added: number; by_agent: number }>(`select count(*)::int as added,
      count(*) filter (where d.source <> 'upload')::int as by_agent
    from documents d join entities e on e.id = d.entity_id
    where d.workspace_id = $1 and d.deleted_at is null and e.deleted_at is null and d.created_at >= date_trunc('month', now())
      and ($2::uuid is null or d.entity_id = $2)`, [ctx.workspaceId, entityId ?? null]);
  return r ?? { added: 0, by_agent: 0 };
}

/** Open returns by due date, overdue first; and the returns already filed, newest first. */
export async function returnsTimeline(ctx: Ctx, entityId?: string) {
  const all = await listFilings(ctx, entityId);
  const today = todayNz();
  const open = all.filter((f) => f.status !== "submitted" && f.status !== "settled" && f.start_date <= today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const filed = all.filter((f) => f.status === "submitted" || f.status === "settled")
    .sort((a, b) => stamp(b.submitted_at, b.end_date).localeCompare(stamp(a.submitted_at, a.end_date)));
  return { all, open, filed };
}

const stamp = (v: string | Date | null, fallback: string) => (v ? new Date(v).toISOString() : `${fallback}T23:59:59Z`);

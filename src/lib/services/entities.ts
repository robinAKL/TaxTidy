import "server-only";
import { one, q } from "../db";
import { assertAdmin, assertWrite, Invalid, log, NotFound, type Ctx } from "../ctx";
import { formatIrd, isValidIrd } from "../tax-core/ird";
import { randomToken } from "../crypto";

export type EntityKind = "company" | "individual" | "sole_trader" | "partnership" | "trust";
export const ENTITY_KINDS: { value: EntityKind; label: string }[] = [
  { value: "company", label: "Company" },
  { value: "individual", label: "Individual" },
  { value: "sole_trader", label: "Sole trader" },
  { value: "partnership", label: "Partnership" },
  { value: "trust", label: "Trust" },
];

export interface Entity {
  id: string; workspace_id: string; kind: EntityKind; name: string; ird_number: string | null;
  gst_registered: boolean; gst_number: string | null; gst_frequency: "monthly" | "two_monthly" | "six_monthly" | null;
  gst_period_end_month: number | null; gst_basis: string | null; gst_registered_from: string | null;
  balance_date: string; nzbn: string | null; company_number: string | null; inbound_alias: string | null; notes: string | null;
}

export interface EntityInput {
  kind?: EntityKind; name?: string; ird_number?: string | null; gst_registered?: boolean; gst_number?: string | null;
  gst_frequency?: Entity["gst_frequency"]; gst_period_end_month?: number | null; gst_basis?: string | null;
  gst_registered_from?: string | null; balance_date?: string; nzbn?: string | null; company_number?: string | null; notes?: string | null;
}

const COLS = `id, workspace_id, kind, name, ird_number, gst_registered, gst_number, gst_frequency, gst_period_end_month, gst_basis,
  to_char(gst_registered_from, 'YYYY-MM-DD') as gst_registered_from, balance_date, nzbn, company_number, inbound_alias, notes`;

function clean(input: EntityInput): EntityInput {
  const out = { ...input };
  for (const k of ["ird_number", "gst_number"] as const) {
    const v = out[k];
    if (v === undefined) continue;
    if (!v) { out[k] = null; continue; }
    if (!isValidIrd(v)) throw new Invalid(`${k === "ird_number" ? "IRD" : "GST"} number ${v} fails the IRD check digit.`);
    out[k] = formatIrd(v);
  }
  if (out.name !== undefined && !out.name.trim()) throw new Invalid("Give the entity a name.");
  if (out.gst_registered && !out.gst_frequency) out.gst_frequency = "two_monthly";
  return out;
}

function slug(name: string) {
  return name.toLowerCase().replace(/\b(limited|ltd)\b/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "entity";
}

export async function listEntities(ctx: Ctx): Promise<Entity[]> {
  return q<Entity>(`select ${COLS} from entities where workspace_id = $1 and deleted_at is null order by kind, name`, [ctx.workspaceId]);
}

export async function getEntity(ctx: Ctx, id: string): Promise<Entity> {
  const e = await one<Entity>(`select ${COLS} from entities where id = $1 and workspace_id = $2 and deleted_at is null`, [id, ctx.workspaceId]).catch(() => undefined);
  if (!e) throw new NotFound("Entity not found in this workspace.");
  return e;
}

export async function createEntity(ctx: Ctx, input: EntityInput): Promise<Entity> {
  assertWrite(ctx);
  const v = clean(input);
  const alias = `${slug(v.name ?? "")}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
  const e = await one<{ id: string }>(
    `insert into entities (workspace_id, kind, name, ird_number, gst_registered, gst_number, gst_frequency, gst_period_end_month, gst_basis,
      gst_registered_from, balance_date, nzbn, company_number, inbound_alias, notes)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`,
    [ctx.workspaceId, v.kind ?? "company", v.name, v.ird_number ?? null, v.gst_registered ?? false, v.gst_number ?? null,
      v.gst_frequency ?? null, v.gst_period_end_month ?? null, v.gst_basis ?? null, v.gst_registered_from || null,
      v.balance_date ?? "03-31", v.nzbn ?? null, v.company_number ?? null, alias, v.notes ?? null]);
  await log(ctx, "entity.create", { entityId: e!.id, target: v.name });
  return getEntity(ctx, e!.id);
}

export async function updateEntity(ctx: Ctx, id: string, input: EntityInput): Promise<Entity> {
  assertWrite(ctx);
  await getEntity(ctx, id);
  const v = clean(input);
  const keys = Object.keys(v).filter((k) => (v as Record<string, unknown>)[k] !== undefined);
  if (keys.length) {
    const sets = keys.map((k, i) => `${k} = $${i + 3}`).join(", ");
    await q(`update entities set ${sets} where id = $1 and workspace_id = $2`, [id, ctx.workspaceId, ...keys.map((k) => (v as Record<string, unknown>)[k] === "" ? null : (v as Record<string, unknown>)[k])]);
    await log(ctx, "entity.update", { entityId: id, detail: v });
  }
  return getEntity(ctx, id);
}

export async function deleteEntity(ctx: Ctx, id: string) {
  assertAdmin(ctx);
  const e = await getEntity(ctx, id);
  await q(`update entities set deleted_at = now() where id = $1`, [id]);
  await log(ctx, "entity.delete", { entityId: id, target: e.name });
}

/** The entity's forwarding address, or null when inbound email (INBOUND_DOMAIN) is not set up. */
export function inboundAddress(e: Pick<Entity, "inbound_alias">): string | null {
  const domain = process.env.INBOUND_DOMAIN;
  return domain && e.inbound_alias ? `${e.inbound_alias}@${domain}` : null;
}

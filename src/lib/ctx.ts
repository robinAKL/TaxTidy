import "server-only";
import { q } from "./db";

export type Role = "owner" | "admin" | "approver" | "editor" | "viewer";
export type Actor = { kind: "user" | "agent" | "system"; label: string; userId?: string };

/** Everything a service call needs: which workspace, who is acting, and what they may do. */
export interface Ctx {
  workspaceId: string;
  role: Role;
  actor: Actor;
  canWrite: boolean;
}

export class Forbidden extends Error {}
export class NotFound extends Error {}
export class Invalid extends Error {}

const WRITE: Role[] = ["owner", "admin", "approver", "editor"];
const APPROVE: Role[] = ["owner", "admin", "approver"];
const ADMIN: Role[] = ["owner", "admin"];

export function userCtx(workspaceId: string, role: Role, user: { id: string; email: string }): Ctx {
  return { workspaceId, role, actor: { kind: "user", label: user.email, userId: user.id }, canWrite: WRITE.includes(role) };
}

export function assertWrite(ctx: Ctx) {
  if (!ctx.canWrite) throw new Forbidden("You have read-only access to this workspace.");
}
export function assertApprover(ctx: Ctx) {
  if (ctx.actor.kind !== "user" || !APPROVE.includes(ctx.role)) throw new Forbidden("Only a person with the approver role can approve a return.");
}
export function assertAdmin(ctx: Ctx) {
  if (ctx.actor.kind !== "user" || !ADMIN.includes(ctx.role)) throw new Forbidden("Only an owner or admin can do this.");
}

export async function log(ctx: Ctx, action: string, opts: { entityId?: string | null; target?: string; detail?: unknown } = {}) {
  await q(
    `insert into activity_log (workspace_id, actor_kind, actor_label, user_id, action, entity_id, target, detail) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [ctx.workspaceId, ctx.actor.kind, ctx.actor.label, ctx.actor.userId ?? null, action, opts.entityId ?? null, opts.target ?? null,
      opts.detail === undefined ? null : JSON.stringify(opts.detail)],
  );
}

import "server-only";
import { one, q } from "../db";
import { assertAdmin, Invalid, log, NotFound, type Ctx, type Role } from "../ctx";
import { randomToken, sha256 } from "../crypto";
import { isEmail, normaliseEmail } from "../auth";

export async function renameWorkspace(ctx: Ctx, name: string) {
  assertAdmin(ctx);
  if (!name.trim()) throw new Invalid("Name the workspace.");
  await q(`update workspaces set name = $2 where id = $1`, [ctx.workspaceId, name.trim()]);
  await log(ctx, "workspace.rename", { target: name });
}

export async function listMembers(ctx: Ctx) {
  const members = await q<{ user_id: string; email: string; role: Role; created_at: string }>(
    `select m.user_id, u.email, m.role, m.created_at from memberships m join users u on u.id = m.user_id where m.workspace_id = $1 order by m.created_at`, [ctx.workspaceId]);
  const invites = await q<{ id: string; email: string; role: Role; created_at: string }>(
    `select id, email, role, created_at from invites where workspace_id = $1 and accepted_at is null order by created_at`, [ctx.workspaceId]);
  return { members, invites };
}

export async function invite(ctx: Ctx, rawEmail: string, role: Role) {
  assertAdmin(ctx);
  const email = normaliseEmail(rawEmail);
  if (!isEmail(email)) throw new Invalid("Enter a valid email address.");
  if (role === "owner") throw new Invalid("Invite as admin, approver, editor or viewer.");
  const existing = await one<{ id: string }>(`select id from users where email = $1`, [email]);
  if (existing) {
    await q(`insert into memberships (workspace_id, user_id, role) values ($1,$2,$3) on conflict (workspace_id, user_id) do update set role = excluded.role`, [ctx.workspaceId, existing.id, role]);
  } else {
    await q(`insert into invites (workspace_id, email, role, invited_by) values ($1,$2,$3,$4)`, [ctx.workspaceId, email, role, ctx.actor.userId]);
  }
  await log(ctx, "member.invite", { target: email, detail: { role } });
}

export async function changeRole(ctx: Ctx, userId: string, role: Role) {
  assertAdmin(ctx);
  const owners = await one<{ n: number }>(`select count(*)::int as n from memberships where workspace_id = $1 and role = 'owner'`, [ctx.workspaceId]);
  const target = await one<{ role: Role; email: string }>(`select m.role, u.email from memberships m join users u on u.id = m.user_id where m.workspace_id=$1 and m.user_id=$2`, [ctx.workspaceId, userId]);
  if (!target) throw new NotFound("Member not found.");
  if (target.role === "owner" && role !== "owner" && (owners?.n ?? 0) <= 1) throw new Invalid("A workspace needs at least one owner.");
  await q(`update memberships set role = $3 where workspace_id = $1 and user_id = $2`, [ctx.workspaceId, userId, role]);
  await log(ctx, "member.role", { target: target.email, detail: { role } });
}

export async function removeMember(ctx: Ctx, userId: string) {
  await changeRole(ctx, userId, "viewer");
  await q(`delete from memberships where workspace_id = $1 and user_id = $2`, [ctx.workspaceId, userId]);
  await q(`update api_tokens set revoked_at = now() where workspace_id = $1 and user_id = $2 and revoked_at is null`, [ctx.workspaceId, userId]);
  await log(ctx, "member.remove", { target: userId });
}

export async function cancelInvite(ctx: Ctx, id: string) {
  assertAdmin(ctx);
  await q(`delete from invites where id = $1 and workspace_id = $2`, [id, ctx.workspaceId]);
}

// ---------- API tokens for agents ----------
export async function listTokens(ctx: Ctx) {
  return q<{ id: string; name: string; prefix: string; can_write: boolean; last_used_at: string | null; created_at: string; email: string }>(
    `select t.id, t.name, t.prefix, t.can_write, t.last_used_at, t.created_at, u.email from api_tokens t join users u on u.id = t.user_id
     where t.workspace_id = $1 and t.revoked_at is null order by t.created_at desc`, [ctx.workspaceId]);
}

export async function createToken(ctx: Ctx, name: string, canWrite: boolean) {
  if (ctx.actor.kind !== "user") throw new Invalid("Only a signed-in person can create an agent token.");
  if (ctx.role === "viewer" && canWrite) throw new Invalid("Viewers can only create read-only tokens.");
  const secret = `tt_${randomToken(24)}`;
  await q(`insert into api_tokens (workspace_id, user_id, name, token_hash, prefix, can_write) values ($1,$2,$3,$4,$5,$6)`,
    [ctx.workspaceId, ctx.actor.userId, name.trim() || "Agent", sha256(secret), secret.slice(0, 7), canWrite]);
  await log(ctx, "token.create", { target: name, detail: { can_write: canWrite } });
  return secret;
}

export async function revokeToken(ctx: Ctx, id: string) {
  await q(`update api_tokens set revoked_at = now() where id = $1 and workspace_id = $2 and (user_id = $3 or $4)`,
    [id, ctx.workspaceId, ctx.actor.userId, ctx.role === "owner" || ctx.role === "admin"]);
  await log(ctx, "token.revoke", { target: id });
}

export async function tokenCtx(secret: string): Promise<Ctx | null> {
  const t = await one<{ id: string; workspace_id: string; name: string; can_write: boolean; role: Role; user_id: string; email: string }>(
    `select t.id, t.workspace_id, t.name, t.can_write, m.role, t.user_id, u.email from api_tokens t
     join memberships m on m.workspace_id = t.workspace_id and m.user_id = t.user_id join users u on u.id = t.user_id
     where t.token_hash = $1 and t.revoked_at is null`, [sha256(secret)]);
  if (!t) return null;
  await q(`update api_tokens set last_used_at = now() where id = $1`, [t.id]);
  return {
    workspaceId: t.workspace_id, role: t.role,
    actor: { kind: "agent", label: `${t.name} (for ${t.email})`, userId: t.user_id },
    canWrite: t.can_write && t.role !== "viewer",
  };
}

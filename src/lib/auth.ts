import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one, q } from "./db";
import { hmac, randomToken, safeEqual, sha256, sixDigits } from "./crypto";
import { sendLoginCode } from "./mailer";
import type { Role } from "./ctx";

const SESSION_COOKIE = "tt_session";
const WS_COOKIE = "tt_ws";
const SESSION_DAYS = 30;
const CODE_MINUTES = 10;

export const normaliseEmail = (e: string) => e.trim().toLowerCase();
export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export type User = { id: string; email: string; name: string | null };

export async function requestCode(rawEmail: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = normaliseEmail(rawEmail);
  if (!isEmail(email)) return { ok: false, error: "Enter an email address like you@company.co.nz." };
  const recent = await one<{ n: number }>(
    `select count(*)::int as n from login_codes where email = $1 and created_at > now() - interval '1 hour'`, [email]);
  if ((recent?.n ?? 0) >= 5) return { ok: false, error: "Too many codes in the last hour. Try again later." };
  const code = sixDigits();
  await q(`insert into login_codes (email, code_hash, expires_at) values ($1, $2, now() + ($3 || ' minutes')::interval)`,
    [email, hmac(`${email}:${code}`), String(CODE_MINUTES)]);
  await sendLoginCode(email, code);
  return { ok: true };
}

export async function verifyCode(rawEmail: string, rawCode: string): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const email = normaliseEmail(rawEmail);
  const code = rawCode.replace(/\D/g, "");
  const row = await one<{ id: string; code_hash: string; attempts: number }>(
    `select id, code_hash, attempts from login_codes where email = $1 and used_at is null and expires_at > now() order by created_at desc limit 1`, [email]);
  if (!row) return { ok: false, error: "That code has expired. Send a new one." };
  if (row.attempts >= 5) return { ok: false, error: "Too many attempts. Send a new code." };
  if (!safeEqual(row.code_hash, hmac(`${email}:${code}`))) {
    await q(`update login_codes set attempts = attempts + 1 where id = $1`, [row.id]);
    return { ok: false, error: "That code does not match. Check the latest email and try again." };
  }
  await q(`update login_codes set used_at = now() where id = $1`, [row.id]);
  const user = await one<{ id: string }>(
    `insert into users (email) values ($1) on conflict (email) do update set email = excluded.email returning id`, [email]);
  await onboard(user!.id, email);
  await startSession(user!.id);
  return { ok: true, userId: user!.id };
}

/** Accept pending invites; give a first-time user their own workspace. */
async function onboard(userId: string, email: string) {
  const invites = await q<{ id: string; workspace_id: string; role: string }>(
    `select id, workspace_id, role from invites where email = $1 and accepted_at is null`, [email]);
  for (const i of invites) {
    await q(`insert into memberships (workspace_id, user_id, role) values ($1, $2, $3) on conflict do nothing`, [i.workspace_id, userId, i.role]);
    await q(`update invites set accepted_at = now() where id = $1`, [i.id]);
  }
  const has = await one(`select 1 from memberships where user_id = $1 limit 1`, [userId]);
  if (!has) {
    const ws = await one<{ id: string }>(`insert into workspaces (name) values ($1) returning id`, [`${email.split("@")[0]}'s workspace`]);
    await q(`insert into memberships (workspace_id, user_id, role) values ($1, $2, 'owner')`, [ws!.id, userId]);
  }
}

async function startSession(userId: string) {
  const token = randomToken();
  await q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha256(token), userId]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_DAYS * 86400,
  });
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await q(`delete from sessions where token_hash = $1`, [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return (await one<User>(
    `select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`,
    [sha256(token)])) ?? null;
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

export type WorkspaceRef = { id: string; name: string; role: Role };

export async function userWorkspaces(userId: string) {
  return q<WorkspaceRef>(
    `select w.id, w.name, m.role from memberships m join workspaces w on w.id = m.workspace_id where m.user_id = $1 order by w.created_at`, [userId]);
}

export async function currentWorkspace(userId: string): Promise<WorkspaceRef> {
  const all = await userWorkspaces(userId);
  const wanted = (await cookies()).get(WS_COOKIE)?.value;
  const ws = all.find((w) => w.id === wanted) ?? all[0];
  if (!ws) redirect("/login");
  return ws;
}

export async function switchWorkspace(userId: string, workspaceId: string) {
  const all = await userWorkspaces(userId);
  if (all.some((w) => w.id === workspaceId)) (await cookies()).set(WS_COOKIE, workspaceId, { path: "/", sameSite: "lax", httpOnly: true });
}

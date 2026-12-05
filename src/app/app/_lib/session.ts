import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { currentWorkspace, requireUser, userWorkspaces } from "@/lib/auth";
import { NotFound, userCtx, type Role } from "@/lib/ctx";

/** The signed-in person, their current workspace and the service context. Cached per request. */
export const session = cache(async () => {
  const user = await requireUser();
  const ws = await currentWorkspace(user.id);
  const workspaces = await userWorkspaces(user.id);
  return { user, ws, workspaces, ctx: userCtx(ws.id, ws.role, user) };
});

export const canApprove = (r: Role) => r === "owner" || r === "admin" || r === "approver";
export const isAdmin = (r: Role) => r === "owner" || r === "admin";

export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof NotFound) notFound();
    throw e;
  }
}

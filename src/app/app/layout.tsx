import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Activity, Building2, CircleHelp, FileCheck2, Inbox, LayoutGrid, LogOut, Mail, PlugZap, Settings, Store } from "lucide-react";
import "../../styles/app.css";
import { session } from "./_lib/session";
import { listEntities } from "@/lib/services/entities";
import { one } from "@/lib/db";
import { KIND_LABEL } from "@/lib/format";
import { EntitySwitcher, Flash, MenuToggle, NavLink } from "./_ui/client";
import { signOutAction, switchWorkspaceAction } from "./actions";

export const metadata: Metadata = { title: { default: "Your desk", template: "%s | TaxTidy" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, ws, workspaces, ctx } = await session();
  const entities = await listEntities(ctx);
  const counts = await one<{ questions: number; approvals: number; inbox: number }>(`select
    (select count(*)::int from questions q join entities e on e.id = q.entity_id where q.workspace_id = $1 and q.status = 'open' and e.deleted_at is null) as questions,
    (select count(*)::int from filings where workspace_id = $1 and status = 'ready_for_review') as approvals,
    (select count(*)::int from documents d join entities e on e.id = d.entity_id where d.workspace_id = $1 and d.status = 'inbox' and d.deleted_at is null and e.deleted_at is null) as inbox`, [ws.id]);
  const icon = { size: 18, "aria-hidden": true, strokeWidth: 1.75 } as const;
  return (
    <div className="app">
      <aside className="side" aria-label="Workspace">
        <div className="side__top">
          <Link href="/app" className="wordmark">TaxTidy</Link>
          <MenuToggle />
        </div>
        <div className="side__nav" id="side-nav">
          <EntitySwitcher entities={entities.map((e) => ({ id: e.id, name: e.name, kind: KIND_LABEL[e.kind] ?? e.kind }))} />
          <nav className="side__group" aria-label="Main">
            <NavLink href="/app" exact><span><LayoutGrid {...icon} />Overview</span></NavLink>
            <NavLink href="/app/approvals"><span><FileCheck2 {...icon} />Approvals</span>{counts?.approvals ? <span className="side__count">{counts.approvals}</span> : null}</NavLink>
            <NavLink href="/app/questions"><span><CircleHelp {...icon} />Questions</span>{counts?.questions ? <span className="side__count">{counts.questions}</span> : null}</NavLink>
            <NavLink href="/app/inbox"><span><Inbox {...icon} />Inbox</span>{counts?.inbox ? <span className="side__count">{counts.inbox}</span> : null}</NavLink>
            <NavLink href="/app/activity"><span><Activity {...icon} />Activity</span></NavLink>
          </nav>
          <nav className="side__group" aria-label="Setup">
            <p className="side__label">Setup</p>
            <NavLink href="/app/entities/new"><span><Building2 {...icon} />Add an entity</span></NavLink>
            <NavLink href="/app/mailboxes"><span><Mail {...icon} />Mailboxes</span></NavLink>
            <NavLink href="/app/suppliers"><span><Store {...icon} />Suppliers</span></NavLink>
            <NavLink href="/app/connect"><span><PlugZap {...icon} />Connect an agent</span></NavLink>
            <NavLink href="/app/settings"><span><Settings {...icon} />Workspace</span></NavLink>
          </nav>
          <div className="side__foot">
            <span className="side__user">{user.email}</span>
            {workspaces.length > 1 ? (
              <form action={switchWorkspaceAction} className="filter">
                <label htmlFor="ws-switch" className="visually-hidden">Workspace</label>
                <select id="ws-switch" name="workspace_id" defaultValue={ws.id}>
                  {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
                <button type="submit" className="btn btn--quiet btn--sm">Switch</button>
              </form>
            ) : <span className="muted small">{ws.name}</span>}
            <form action={signOutAction}>
              <button type="submit" className="link-btn"><LogOut size={14} aria-hidden /> Sign out</button>
            </form>
          </div>
        </div>
      </aside>
      <main className="main" id="main">
        <div className="main__in">
          <Suspense fallback={null}><Flash /></Suspense>
          {children}
        </div>
      </main>
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Check, ChevronsUpDown, Copy, Menu, X } from "lucide-react";
import { createTokenAction, undoAction, type TokenState } from "../actions";

/** A link that marks itself as the current page. */
export function NavLink({ href, exact, children, className = "side__link" }: { href: string; exact?: boolean; children: ReactNode; className?: string }) {
  const path = usePathname();
  const on = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return <Link href={href} className={className} aria-current={on ? "page" : undefined}>{children}</Link>;
}

export function Tabs({ items }: { items: { href: string; label: string; count?: number; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Sections">
      {items.map((t) => {
        const on = t.exact ? path === t.href : path === t.href || path.startsWith(`${t.href}/`);
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}>
            {t.label}{t.count ? <span className="side__count">{t.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function MenuToggle() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <button type="button" className="btn btn--quiet btn--sm menu-toggle" aria-expanded={open} aria-controls="side-nav" onClick={() => setOpen((v) => !v)}>
      {open ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
      {open ? "Close" : "Menu"}
    </button>
  );
}

export function EntitySwitcher({ entities }: { entities: { id: string; name: string; kind: string }[] }) {
  const path = usePathname();
  const currentId = path.match(/^\/app\/e\/([^/]+)/)?.[1];
  const current = entities.find((e) => e.id === currentId);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <details className="switch" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span className="switch__name">
          <strong>{current ? current.name : "All entities"}</strong>
          <span>{current ? current.kind : `${entities.length} in this workspace`}</span>
        </span>
        <ChevronsUpDown size={16} aria-hidden />
      </summary>
      <div className="switch__menu">
        <Link href="/app" aria-current={!current ? "page" : undefined}>All entities<span>Overview of every IRD number</span></Link>
        {entities.length ? <hr /> : null}
        {entities.map((e) => (
          <Link key={e.id} href={`/app/e/${e.id}`} aria-current={e.id === currentId ? "page" : undefined}>{e.name}<span>{e.kind}</span></Link>
        ))}
        <hr />
        <Link href="/app/entities/new">Add an entity<span>A company, a person, a trust</span></Link>
      </div>
    </details>
  );
}

export function Submit({ children, className = "btn btn--ink", pending: pendingText, ...rest }: { children: ReactNode; className?: string; pending?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending || rest.disabled} aria-busy={pending} {...rest}>{pending ? pendingText ?? "Saving" : children}</button>;
}

/** A destructive button that asks first. */
export function ConfirmButton({ children, message, className = "btn btn--danger btn--sm", ...rest }: { children: ReactNode; message: string; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="submit" className={className} {...rest} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>{children}</button>;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn--quiet btn--sm" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); }}>
      {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}{done ? "Copied" : label}
    </button>
  );
}

/** One-line result of the last change, read from the URL, with undo when the change can be reversed. */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const ok = params.get("ok");
  const err = params.get("err");
  const undo = params.get("undo");
  if (!ok && !err) return null;
  const clear = () => {
    const p = new URLSearchParams(params);
    ["ok", "err", "undo"].forEach((k) => p.delete(k));
    router.replace(p.size ? `${path}?${p}` : path, { scroll: false });
  };
  const back = (() => { const p = new URLSearchParams(params); ["ok", "err", "undo"].forEach((k) => p.delete(k)); return p.size ? `${path}?${p}` : path; })();
  return (
    <div className={`notice ${err ? "notice--error" : "notice--ok"} flash`} role={err ? "alert" : "status"}>
      <span>{err ?? ok}</span>
      <span className="actions">
        {undo && !err ? (
          <form action={undoAction}>
            <input type="hidden" name="undo" value={undo} />
            <input type="hidden" name="back" value={back} />
            <Submit className="btn btn--quiet btn--sm" pending="Restoring">Undo</Submit>
          </form>
        ) : null}
        <button type="button" className="btn btn--quiet btn--sm" onClick={clear} aria-label="Dismiss"><X size={14} aria-hidden /></button>
      </span>
    </div>
  );
}

export function TokenCreator({ canWrite, url }: { canWrite: boolean; url: string }) {
  const [state, act, pending] = useActionState(createTokenAction, {} as TokenState);
  return (
    <div className="stack">
      <form action={act} className="form">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="tok-name">Agent name</label>
            <input id="tok-name" name="name" placeholder="Claude on my laptop" maxLength={60} required />
            <p className="help">Shown in the activity log next to everything this agent does.</p>
          </div>
          <div className="field">
            <span className="label">Access</span>
            <label className="check"><input type="checkbox" name="can_write" defaultChecked={canWrite} disabled={!canWrite} />Can add and change records</label>
            <p className="help">Filing still needs a person to approve each return.</p>
          </div>
        </div>
        <div className="actions"><button className="btn btn--ink" type="submit" disabled={pending}>{pending ? "Creating" : "Create token"}</button></div>
        {state.error ? <p className="notice notice--error" role="alert">{state.error}</p> : null}
      </form>
      {state.secret ? (
        <div className="token-result" role="status">
          <div className="panel__head"><h3>Token for {state.name}</h3><CopyButton text={state.secret} label="Copy token" /></div>
          <p className="secret">{state.secret}</p>
          <p className="help">Copy it now. TaxTidy keeps only a fingerprint, so it cannot be shown again.</p>
          <ConfigSnippets url={url} token={state.secret} />
        </div>
      ) : null}
    </div>
  );
}

export function ConfigSnippets({ url, token = "tt_your_token" }: { url: string; token?: string }) {
  const [tab, setTab] = useState(0);
  const items = [
    { label: "Claude Code", text: `claude mcp add --transport http taxtidy ${url} --header "Authorization: Bearer ${token}"` },
    { label: "Claude Desktop, Cursor", text: JSON.stringify({ mcpServers: { taxtidy: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2) },
    { label: "Codex, ChatGPT", text: `[mcp_servers.taxtidy]\nurl = "${url}"\nhttp_headers = { Authorization = "Bearer ${token}" }` },
    { label: "Antigravity, others", text: JSON.stringify({ mcpServers: { taxtidy: { serverUrl: url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2) },
  ];
  return (
    <div className="stack">
      <div className="tabs" role="tablist" aria-label="Agent">
        {items.map((it, i) => (
          <a key={it.label} href="#" role="tab" aria-selected={tab === i} aria-current={tab === i ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab(i); }}>{it.label}</a>
        ))}
      </div>
      <pre className="config" tabIndex={0}>{items[tab].text}</pre>
      <div className="actions"><CopyButton text={items[tab].text} label="Copy config" /></div>
    </div>
  );
}

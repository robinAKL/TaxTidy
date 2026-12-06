import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABEL, type FilingStatus } from "@/lib/services/filings";
import { classLabel } from "@/lib/tax-core/gst";
import { getT } from "@/lib/i18n/server";

export async function StatusBadge({ status }: { status: FilingStatus }) {
  const t = await getT();
  const cls = status === "submitted" || status === "settled" ? "badge badge--done"
    : status === "ready_for_review" || status === "approved" ? "badge badge--strong" : "badge";
  return <span className={cls}>{t(STATUS_LABEL[status])}</span>;
}

export async function ClassBadge({ value }: { value: string }) {
  const t = await getT();
  return <span className={value === "unclassified" ? "badge badge--warn" : "badge"}>{t(classLabel(value))}</span>;
}

export async function PageHead({ title, lead, crumbs, children }: { title: string; lead?: ReactNode; crumbs?: { href: string; label: string }[]; children?: ReactNode }) {
  const t = await getT();
  return (
    <header className="page-head">
      <div className="page-head__text">
        {crumbs?.length ? (
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            {crumbs.map((c) => <Link key={c.href} href={c.href}>{c.label}</Link>)}
          </nav>
        ) : null}
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
      {children ? <div className="actions">{children}</div> : null}
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

/** Hidden field that brings the person back to the page they acted on. */
export const Back = ({ to }: { to: string }) => <input type="hidden" name="back" value={to} />;

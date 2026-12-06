import Link from "next/link";
import type { Mailbox } from "@/lib/services/mailboxes";
import { getT } from "@/lib/i18n/server";
import { CopyButton } from "./client";

const PROVIDER = { gmail: "Gmail", outlook: "Outlook" } as const;

/** Where this entity's invoices come from: the mailboxes agents search, plus a forwarding address when one is set up. */
export async function EntityMailboxes({ boxes, forward }: { boxes: Mailbox[]; forward: string | null }) {
  const t = await getT();
  return (
    <section className="panel" aria-labelledby="mb-title">
      <div className="panel__head">
        <h2 id="mb-title">{t("Mailboxes")}</h2>
        <Link className="btn btn--quiet btn--sm" href="/app/mailboxes">{t("Manage")}</Link>
      </div>
      {boxes.length ? (
        <>
          <p className="muted small">{t("Agents search these with their own Gmail or Outlook connection and file what they find here.")}</p>
          <ul className="list">
            {boxes.map((m) => (
              <li key={m.id}>
                <p><strong>{m.address}</strong> <span className="badge">{PROVIDER[m.provider]}</span></p>
                <p className="small muted">{m.checked_until ? t("Searched up to {date}", { date: t.date(m.checked_until) }) : t("Not searched yet")}</p>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted small">{t("No mailbox is listed for this entity.")} <Link href="/app/mailboxes">{t("Add the Gmail or Outlook mailbox its invoices arrive in")}</Link>{t(", and agents will look there.")}</p>
      )}
      {forward ? (
        <div className="field">
          <span className="label">{t("Or forward invoices to")}</span>
          <div className="inline-form"><code className="secret grow">{forward}</code><CopyButton text={forward} /></div>
        </div>
      ) : null}
    </section>
  );
}

import Link from "next/link";
import { session } from "../../../_lib/session";
import { getEntity, inboundAddress } from "@/lib/services/entities";
import { DOC_KIND_LABEL, listDocuments } from "@/lib/services/documents";
import { bytes } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Back, Empty } from "../../../_ui/bits";
import { Submit } from "../../../_ui/client";
import { EntityMailboxes } from "../../../_ui/EntityMailboxes";
import { listMailboxes } from "@/lib/services/mailboxes";
import { deleteDocumentAction, updateDocumentAction, uploadDocumentsAction } from "../../../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Inbox") };
}
const TABS = [["inbox", "To sort"], ["processed", "Done"], ["ignored", "Ignored"], ["all", "All"]] as const;

export default async function InboxPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  const { id } = await params;
  const { status = "inbox" } = await searchParams;
  const { ctx } = await session();
  const t = await getT();
  const e = await getEntity(ctx, id);
  const [docs, boxes] = await Promise.all([listDocuments(ctx, id, status === "all" ? undefined : status), listMailboxes(ctx, id)]);
  const base = `/app/e/${id}/inbox`;
  const back = status === "inbox" ? base : `${base}?status=${status}`;

  return (
    <div className="grid-2">
      <section className="panel panel--flush" aria-labelledby="docs-title">
        <div className="panel__head"><h2 id="docs-title">{t("Documents")}</h2></div>
        <nav className="tabs tabs--inset" aria-label={t("Filter documents")}>
          {TABS.map(([v, l]) => <Link key={v} href={v === "inbox" ? base : `${base}?status=${v}`} aria-current={status === v ? "page" : undefined}>{t(l)}</Link>)}
        </nav>
        {docs.length === 0 ? (
          <Empty title={status === "inbox" ? t("Nothing waiting") : t("No documents here")}>
            {status === "inbox" ? t("Upload a file, or ask an agent to search the mailboxes listed for this entity.") : t("Documents you sort or ignore show up here.")}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t("Document")}</th><th scope="col">{t("Type")}</th><th scope="col">{t("Received")}</th><th scope="col"><span className="visually-hidden">{t("Actions")}</span></th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link className="row-link" href={`${base}/${d.id}`}>{d.file_name}</Link>
                      <div className="muted small">{d.email_subject ? t("From email: {subject}", { subject: d.email_subject }) : `${bytes(d.size)}${t(", ")}${d.source === "agent" ? t("added by an agent") : d.source === "email" ? t("forwarded") : t("uploaded")}`}</div>
                    </td>
                    <td>{t(DOC_KIND_LABEL[d.kind])}</td>
                    <td className="small">{t.dateTime(d.created_at)}</td>
                    <td>
                      {ctx.canWrite ? (
                        <div className="actions row-actions">
                          {d.status === "inbox" ? (
                            <form action={updateDocumentAction}><Back to={back} /><input type="hidden" name="id" value={d.id} /><input type="hidden" name="status" value="ignored" /><Submit className="btn btn--quiet btn--sm" pending={t("Saving")}>{t("Ignore")}</Submit></form>
                          ) : (
                            <form action={updateDocumentAction}><Back to={back} /><input type="hidden" name="id" value={d.id} /><input type="hidden" name="status" value="inbox" /><Submit className="btn btn--quiet btn--sm" pending={t("Saving")}>{t("Move to inbox")}</Submit></form>
                          )}
                          <form action={deleteDocumentAction}><Back to={back} /><input type="hidden" name="id" value={d.id} /><Submit className="btn btn--quiet btn--sm" pending={t("Removing")} aria-label={t("Remove {name}", { name: d.file_name })}>{t("Remove")}</Submit></form>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="stack">
        {ctx.canWrite ? (
          <section className="panel" aria-labelledby="up-title">
            <h2 id="up-title">{t("Add documents")}</h2>
            <form action={uploadDocumentsAction} className="form">
              <Back to={base} /><input type="hidden" name="entity_id" value={id} />
              <div className="dropzone">
                <label htmlFor="files" className="label">{t("Invoices, receipts or statements")}</label>
                <input id="files" name="files" type="file" multiple accept="application/pdf,image/*,text/plain,text/csv,.eml" required />
                <p className="help">{t("PDF, images, CSV or email files, up to 15 MB each. Duplicates are skipped.")}</p>
              </div>
              <div className="field">
                <label htmlFor="up-kind">{t("Type")}</label>
                <select id="up-kind" name="kind" defaultValue="invoice">
                  {Object.entries(DOC_KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
                </select>
              </div>
              <div className="actions"><Submit pending={t("Uploading")}>{t("Upload")}</Submit></div>
            </form>
          </section>
        ) : null}
        <EntityMailboxes boxes={boxes} forward={inboundAddress(e)} />
      </div>
    </div>
  );
}

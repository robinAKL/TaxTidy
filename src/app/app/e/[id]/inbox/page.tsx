import Link from "next/link";
import { session } from "../../../_lib/session";
import { getEntity, inboundAddress } from "@/lib/services/entities";
import { DOC_KIND_LABEL, listDocuments } from "@/lib/services/documents";
import { bytes, fmtDateTime } from "@/lib/format";
import { Back, Empty } from "../../../_ui/bits";
import { CopyButton, Submit } from "../../../_ui/client";
import { deleteDocumentAction, updateDocumentAction, uploadDocumentsAction } from "../../../actions";

export const metadata = { title: "Inbox" };
const TABS = [["inbox", "To sort"], ["processed", "Done"], ["ignored", "Ignored"], ["all", "All"]] as const;

export default async function InboxPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  const { id } = await params;
  const { status = "inbox" } = await searchParams;
  const { ctx } = await session();
  const e = await getEntity(ctx, id);
  const docs = await listDocuments(ctx, id, status === "all" ? undefined : status);
  const base = `/app/e/${id}/inbox`;
  const back = status === "inbox" ? base : `${base}?status=${status}`;

  return (
    <div className="grid-2">
      <section className="panel panel--flush" aria-labelledby="docs-title">
        <div className="panel__head"><h2 id="docs-title">Documents</h2></div>
        <nav className="tabs tabs--inset" aria-label="Filter documents">
          {TABS.map(([v, l]) => <Link key={v} href={v === "inbox" ? base : `${base}?status=${v}`} aria-current={status === v ? "page" : undefined}>{l}</Link>)}
        </nav>
        {docs.length === 0 ? (
          <Empty title={status === "inbox" ? "Nothing waiting" : "No documents here"}>
            {status === "inbox" ? "Forward an invoice to this entity's address, upload a file, or ask an agent to search your email." : "Documents you sort or ignore show up here."}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Document</th><th scope="col">Type</th><th scope="col">Received</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link className="row-link" href={`${base}/${d.id}`}>{d.file_name}</Link>
                      <div className="muted small">{d.email_subject ? `From email: ${d.email_subject}` : `${bytes(d.size)}, ${d.source === "agent" ? "added by an agent" : d.source === "email" ? "forwarded" : "uploaded"}`}</div>
                    </td>
                    <td>{DOC_KIND_LABEL[d.kind]}</td>
                    <td className="small">{fmtDateTime(d.created_at)}</td>
                    <td>
                      {ctx.canWrite ? (
                        <div className="actions row-actions">
                          {d.status === "inbox" ? (
                            <form action={updateDocumentAction}><Back to={back} /><input type="hidden" name="id" value={d.id} /><input type="hidden" name="status" value="ignored" /><Submit className="btn btn--quiet btn--sm" pending="Saving">Ignore</Submit></form>
                          ) : (
                            <form action={updateDocumentAction}><Back to={back} /><input type="hidden" name="id" value={d.id} /><input type="hidden" name="status" value="inbox" /><Submit className="btn btn--quiet btn--sm" pending="Saving">Move to inbox</Submit></form>
                          )}
                          <form action={deleteDocumentAction}><Back to={back} /><input type="hidden" name="id" value={d.id} /><Submit className="btn btn--quiet btn--sm" pending="Removing" aria-label={`Remove ${d.file_name}`}>Remove</Submit></form>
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
            <h2 id="up-title">Add documents</h2>
            <form action={uploadDocumentsAction} className="form">
              <Back to={base} /><input type="hidden" name="entity_id" value={id} />
              <div className="dropzone">
                <label htmlFor="files" className="label">Invoices, receipts or statements</label>
                <input id="files" name="files" type="file" multiple accept="application/pdf,image/*,text/plain,text/csv,.eml" required />
                <p className="help">PDF, images, CSV or email files, up to 15 MB each. Duplicates are skipped.</p>
              </div>
              <div className="field">
                <label htmlFor="up-kind">Type</label>
                <select id="up-kind" name="kind" defaultValue="invoice">
                  {Object.entries(DOC_KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="actions"><Submit pending="Uploading">Upload</Submit></div>
            </form>
          </section>
        ) : null}
        <section className="panel" aria-labelledby="fw-title">
          <h2 id="fw-title">Forward by email</h2>
          <p className="muted">Anything sent to this address lands in the inbox above, attachments included.</p>
          <div className="inline-form"><code className="secret grow">{inboundAddress(e)}</code><CopyButton text={inboundAddress(e)} /></div>
          <p className="help">Agents can also search your connected mailbox through TaxTidy and file what they find here.</p>
        </section>
      </div>
    </div>
  );
}

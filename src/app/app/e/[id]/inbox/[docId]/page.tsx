import { session, orNotFound } from "../../../../_lib/session";
import { DOC_KIND_LABEL, getDocument } from "@/lib/services/documents";
import { listPaymentMethods, listTransactions } from "@/lib/services/ledger";
import { bytes, fmtDate, fmtDateTime, money } from "@/lib/format";
import { Back, ClassBadge, PageHead } from "../../../../_ui/bits";
import { Submit } from "../../../../_ui/client";
import { TxnFields } from "../../../../_ui/TxnFields";
import { saveTransactionAction, updateDocumentAction } from "../../../../actions";

export const metadata = { title: "Document" };

export default async function DocPage({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const { ctx } = await session();
  const d = await orNotFound(getDocument(ctx, docId));
  const [cards, all] = await Promise.all([listPaymentMethods(ctx, id), listTransactions(ctx, id)]);
  const linked = all.filter((t) => t.document_id === docId);
  const src = `/api/files/${d.id}`;
  const back = `/app/e/${id}/inbox/${docId}`;
  const isImage = d.mime.startsWith("image/");
  const isPdf = d.mime === "application/pdf";

  return (
    <>
      <PageHead title={d.file_name} crumbs={[{ href: `/app/e/${id}/inbox`, label: "Inbox" }]}
        lead={`${DOC_KIND_LABEL[d.kind]}, ${bytes(d.size)}, received ${fmtDateTime(d.created_at)}${d.email_from ? ` from ${d.email_from}` : ""}`}>
        <a className="btn btn--quiet" href={src} target="_blank" rel="noopener">Open the file</a>
      </PageHead>
      <div className="grid-2">
        <section className="panel panel--flush" aria-label="Preview">
          {isPdf ? <iframe className="preview" src={src} title={d.file_name} /> : isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="preview preview--img" src={src} alt={`Scan of ${d.file_name}`} />
          ) : <pre className="preview preview--text">{d.extracted_text ?? "No preview for this file type."}</pre>}
        </section>
        <div className="stack">
          {ctx.canWrite ? (
            <section className="panel" aria-labelledby="t-title">
              <h2 id="t-title">{linked.length ? "Add another transaction" : "Record it as a transaction"}</h2>
              <p className="muted small">Saving marks this document as done.</p>
              <form action={saveTransactionAction} className="form">
                <Back to={`/app/e/${id}/inbox`} /><input type="hidden" name="entity_id" value={id} /><input type="hidden" name="document_id" value={docId} />
                <TxnFields cards={cards} />
                <div className="actions"><Submit>Save transaction</Submit></div>
              </form>
            </section>
          ) : null}
          {linked.length ? (
            <section className="panel" aria-labelledby="l-title">
              <h2 id="l-title">Recorded from this document</h2>
              <ul className="list">{linked.map((t) => <li key={t.id}><p><strong>{t.counterparty ?? "Unknown"}</strong> {money(t.amount_nzd)}</p><p className="meta"><span>{fmtDate(t.date)}</span><ClassBadge value={t.gst_class} /></p></li>)}</ul>
            </section>
          ) : null}
          {ctx.canWrite ? (
            <section className="panel" aria-labelledby="k-title">
              <h2 id="k-title">Document type</h2>
              <form action={updateDocumentAction} className="inline-form">
                <Back to={back} /><input type="hidden" name="id" value={docId} />
                <label htmlFor="kind" className="visually-hidden">Type</label>
                <select id="kind" name="kind" defaultValue={d.kind}>{Object.entries(DOC_KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <Submit className="btn btn--card btn--sm">Save</Submit>
              </form>
            </section>
          ) : null}
          {d.extracted_text && (isPdf || isImage) ? (
            <details className="disclose panel"><summary>Text found in the file</summary><pre className="preview--text small">{d.extracted_text.slice(0, 6000)}</pre></details>
          ) : null}
        </div>
      </div>
    </>
  );
}

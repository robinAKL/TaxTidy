import { session, orNotFound } from "../../../../_lib/session";
import { DOC_KIND_LABEL, getDocument } from "@/lib/services/documents";
import { listPaymentMethods, listTransactions } from "@/lib/services/ledger";
import { bytes, money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Back, ClassBadge, PageHead } from "../../../../_ui/bits";
import { Submit } from "../../../../_ui/client";
import { TxnFields } from "../../../../_ui/TxnFields";
import { saveTransactionAction, updateDocumentAction } from "../../../../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Document") };
}

export default async function DocPage({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const { ctx } = await session();
  const t = await getT();
  const d = await orNotFound(getDocument(ctx, docId));
  const [cards, all] = await Promise.all([listPaymentMethods(ctx, id), listTransactions(ctx, id)]);
  const linked = all.filter((x) => x.document_id === docId);
  const src = `/api/files/${d.id}`;
  const back = `/app/e/${id}/inbox/${docId}`;
  const isImage = d.mime.startsWith("image/");
  const isPdf = d.mime === "application/pdf";

  return (
    <>
      <PageHead title={d.file_name} crumbs={[{ href: `/app/e/${id}/inbox`, label: t("Inbox") }]}
        lead={d.email_from
          ? t("{kind}, {size}, received {when} from {from}", { kind: t(DOC_KIND_LABEL[d.kind]), size: bytes(d.size), when: t.dateTime(d.created_at), from: d.email_from })
          : t("{kind}, {size}, received {when}", { kind: t(DOC_KIND_LABEL[d.kind]), size: bytes(d.size), when: t.dateTime(d.created_at) })}>
        <a className="btn btn--quiet" href={src} target="_blank" rel="noopener">{t("Open the file")}</a>
      </PageHead>
      <div className="grid-2">
        <section className="panel panel--flush" aria-label={t("Preview")}>
          {isPdf ? <iframe className="preview" src={src} title={d.file_name} /> : isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="preview preview--img" src={src} alt={t("Scan of {name}", { name: d.file_name })} />
          ) : <pre className="preview preview--text">{d.extracted_text ?? t("No preview for this file type.")}</pre>}
        </section>
        <div className="stack">
          {ctx.canWrite ? (
            <section className="panel" aria-labelledby="t-title">
              <h2 id="t-title">{linked.length ? t("Add another transaction") : t("Record it as a transaction")}</h2>
              <p className="muted small">{t("Saving marks this document as done.")}</p>
              <form action={saveTransactionAction} className="form">
                <Back to={`/app/e/${id}/inbox`} /><input type="hidden" name="entity_id" value={id} /><input type="hidden" name="document_id" value={docId} />
                <TxnFields cards={cards} />
                <div className="actions"><Submit pending={t("Saving")}>{t("Save transaction")}</Submit></div>
              </form>
            </section>
          ) : null}
          {linked.length ? (
            <section className="panel" aria-labelledby="l-title">
              <h2 id="l-title">{t("Recorded from this document")}</h2>
              <ul className="list">{linked.map((x) => <li key={x.id}><p><strong>{x.counterparty ?? t("Unknown")}</strong> {money(x.amount_nzd)}</p><p className="meta"><span>{t.date(x.date)}</span><ClassBadge value={x.gst_class} /></p></li>)}</ul>
            </section>
          ) : null}
          {ctx.canWrite ? (
            <section className="panel" aria-labelledby="k-title">
              <h2 id="k-title">{t("Document type")}</h2>
              <form action={updateDocumentAction} className="inline-form">
                <Back to={back} /><input type="hidden" name="id" value={docId} />
                <label htmlFor="kind" className="visually-hidden">{t("Type")}</label>
                <select id="kind" name="kind" defaultValue={d.kind}>{Object.entries(DOC_KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>
                <Submit className="btn btn--card btn--sm" pending={t("Saving")}>{t("Save")}</Submit>
              </form>
            </section>
          ) : null}
          {d.extracted_text && (isPdf || isImage) ? (
            <details className="disclose panel"><summary>{t("Text found in the file")}</summary><pre className="preview--text small">{d.extracted_text.slice(0, 6000)}</pre></details>
          ) : null}
        </div>
      </div>
    </>
  );
}

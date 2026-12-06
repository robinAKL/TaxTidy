import Link from "next/link";
import { session } from "../_lib/session";
import { DOC_KIND_LABEL, listWorkspaceInbox } from "@/lib/services/documents";
import { getT } from "@/lib/i18n/server";
import { Empty, PageHead } from "../_ui/bits";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Inbox") };
}

export default async function AllInbox() {
  const { ctx } = await session();
  const t = await getT();
  const docs = await listWorkspaceInbox(ctx);
  return (
    <>
      <PageHead title={t("Inbox")} lead={t("Documents waiting to be sorted, across every entity. Open one to record it, or let an agent work through the pile.")} />
      <section className="panel panel--flush">
        {docs.length === 0 ? <Empty title={t("Every inbox is empty")}>{t("Invoices agents bring in from your mailboxes, and files you upload, arrive here first.")}</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t("Document")}</th><th scope="col">{t("Entity")}</th><th scope="col">{t("Type")}</th><th scope="col">{t("Received")}</th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td><Link className="row-link" href={`/app/e/${d.entity_id}/inbox/${d.id}`}>{d.file_name}</Link>{d.email_subject ? <div className="muted small">{d.email_subject}</div> : null}</td>
                    <td>{d.entity_name}</td>
                    <td>{t(DOC_KIND_LABEL[d.kind])}</td>
                    <td className="small">{t.dateTime(d.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

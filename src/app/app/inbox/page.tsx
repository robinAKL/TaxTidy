import Link from "next/link";
import { session } from "../_lib/session";
import { DOC_KIND_LABEL, listWorkspaceInbox } from "@/lib/services/documents";
import { fmtDateTime } from "@/lib/format";
import { Empty, PageHead } from "../_ui/bits";

export const metadata = { title: "Inbox" };

export default async function AllInbox() {
  const { ctx } = await session();
  const docs = await listWorkspaceInbox(ctx);
  return (
    <>
      <PageHead title="Inbox" lead="Documents waiting to be sorted, across every entity. Open one to record it, or let an agent work through the pile." />
      <section className="panel panel--flush">
        {docs.length === 0 ? <Empty title="Every inbox is empty">Invoices agents bring in from your mailboxes, and files you upload, arrive here first.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Document</th><th scope="col">Entity</th><th scope="col">Type</th><th scope="col">Received</th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td><Link className="row-link" href={`/app/e/${d.entity_id}/inbox/${d.id}`}>{d.file_name}</Link>{d.email_subject ? <div className="muted small">{d.email_subject}</div> : null}</td>
                    <td>{d.entity_name}</td>
                    <td>{DOC_KIND_LABEL[d.kind]}</td>
                    <td className="small">{fmtDateTime(d.created_at)}</td>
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

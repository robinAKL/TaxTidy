import Link from "next/link";
import { Plus } from "lucide-react";
import { session } from "./_lib/session";
import { overview } from "@/lib/services/workflow";
import { dueText, fmtDate, KIND_LABEL, money, periodText } from "@/lib/format";
import { Empty, PageHead, StatusBadge } from "./_ui/bits";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const { ctx, ws } = await session();
  const rows = await overview(ctx);
  const soon = rows.filter((r) => r.filing && r.dueInDays !== null && r.dueInDays <= 30).length;
  const waiting = rows.filter((r) => r.filing?.status === "ready_for_review").length;
  const inbox = rows.reduce((a, r) => a + r.inbox, 0);
  const questions = rows.reduce((a, r) => a + r.questions, 0);

  return (
    <>
      <PageHead title={ws.name} lead="Every IRD number in this workspace, the return each one owes next, and what is holding it up.">
        <Link href="/app/entities/new" className="btn btn--ink"><Plus size={16} aria-hidden />Add an entity</Link>
      </PageHead>

      <dl className="stats">
        <div className="stat"><dt>Entities</dt><dd>{rows.length}</dd></div>
        <Link className="stat" href="/app/approvals"><dt>Waiting for your approval</dt><dd>{waiting}</dd></Link>
        <div className="stat"><dt>Returns due in 30 days</dt><dd>{soon}</dd></div>
        <Link className="stat" href="/app/questions"><dt>Open questions</dt><dd>{questions}<small>{inbox} documents in inboxes</small></dd></Link>
      </dl>

      <section className="panel panel--flush" aria-labelledby="ent-title">
        <div className="panel__head"><h2 id="ent-title">Entities</h2></div>
        {rows.length === 0 ? (
          <Empty title="Add the first company or person you file for"
            action={<Link href="/app/entities/new" className="btn btn--ink"><Plus size={16} aria-hidden />Add an entity</Link>}>
            Each entity has its own IRD number, inbox and returns. Add a company and the shareholder who runs it, and switch between them from the menu.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Next return</th><th scope="col">Status</th><th scope="col">Due</th><th scope="col" className="num">To pay or refund</th><th scope="col">Needs</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.entity.id}>
                    <td>
                      <Link className="row-link" href={`/app/e/${r.entity.id}`}>{r.entity.name}</Link>
                      <div className="muted small">{KIND_LABEL[r.entity.kind]}{r.entity.ird_number ? `, IRD ${r.entity.ird_number}` : ""}</div>
                    </td>
                    <td>{r.filing ? <><div>{r.filing.tax_type}</div><div className="muted small">{periodText(r.filing.start_date, r.filing.end_date)}</div></> : <span className="muted">{r.entity.gst_registered ? "Nothing open" : "Not GST registered"}</span>}</td>
                    <td>{r.filing ? <StatusBadge status={r.filing.status} /> : null}</td>
                    <td>{r.filing ? <><div>{fmtDate(r.filing.due_date)}</div><div className={r.dueInDays !== null && r.dueInDays < 0 ? "small" : "muted small"}>{dueText(r.filing.due_date)}</div></> : null}</td>
                    <td className="num">{r.figures && r.figures.lines ? <>{money(Math.abs(r.figures.box15))}<div className="muted small">{r.figures.box15 < 0 ? "refund" : "to pay"}</div></> : <span className="muted">None yet</span>}</td>
                    <td className="small">
                      {[r.inbox ? `${r.inbox} to sort` : "", r.unsorted ? `${r.unsorted} unclassified` : "", r.questions ? `${r.questions} question${r.questions === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ") || <span className="muted">Nothing</span>}
                    </td>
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

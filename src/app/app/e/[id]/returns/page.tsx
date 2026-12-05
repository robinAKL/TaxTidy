import Link from "next/link";
import { session } from "../../../_lib/session";
import { getEntity } from "@/lib/services/entities";
import { ensureGstPeriods, listFilings } from "@/lib/services/filings";
import { dueText, fmtDate, money, periodText } from "@/lib/format";
import { Empty, StatusBadge } from "../../../_ui/bits";

export const metadata = { title: "Returns" };

export default async function ReturnsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const e = await getEntity(ctx, id);
  await ensureGstPeriods(ctx, id);
  const filings = await listFilings(ctx, id);
  return (
    <section className="panel panel--flush" aria-labelledby="r-title">
      <div className="panel__head"><h2 id="r-title">Returns</h2></div>
      {filings.length === 0 ? (
        <Empty title={e.gst_registered ? "No returns yet" : "No GST returns to track"}
          action={<Link className="btn btn--quiet" href={`/app/e/${id}/settings`}>Check the details</Link>}>
          {e.gst_registered ? "Set the GST frequency and the date GST started, and the periods appear here." : "Turn on GST in the details. Income tax returns are tracked by agents through progress notes for now."}
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">Period</th><th scope="col">Return</th><th scope="col">Status</th><th scope="col">Due</th><th scope="col" className="num">To pay or refund</th><th scope="col">Confirmation</th></tr></thead>
            <tbody>
              {filings.map((f) => {
                const closed = f.status === "submitted" || f.status === "settled";
                return (
                  <tr key={f.id}>
                    <td><Link className="row-link" href={`/app/e/${id}/returns/${f.id}`}>{periodText(f.start_date, f.end_date)}</Link></td>
                    <td>{f.tax_type}</td>
                    <td><StatusBadge status={f.status} /></td>
                    <td>{fmtDate(f.due_date)}{!closed ? <div className="muted small">{dueText(f.due_date)}</div> : null}</td>
                    <td className="num">{f.figures ? <>{money(Math.abs(f.figures.box15))}<div className="muted small">{f.figures.box15 < 0 ? "refund" : "to pay"}</div></> : <span className="muted">Not worked out</span>}</td>
                    <td className="small">{f.confirmation_no ?? <span className="muted">None yet</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

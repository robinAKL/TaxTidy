import Link from "next/link";
import { session } from "../../../_lib/session";
import { getEntity } from "@/lib/services/entities";
import { ensureGstPeriods, listFilings } from "@/lib/services/filings";
import { money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Empty, StatusBadge } from "../../../_ui/bits";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Returns") };
}

export default async function ReturnsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const t = await getT();
  const e = await getEntity(ctx, id);
  await ensureGstPeriods(ctx, id);
  const filings = await listFilings(ctx, id);
  return (
    <section className="panel panel--flush" aria-labelledby="r-title">
      <div className="panel__head"><h2 id="r-title">{t("Returns")}</h2></div>
      {filings.length === 0 ? (
        <Empty title={e.gst_registered ? t("No returns yet") : t("No GST returns to track")}
          action={<Link className="btn btn--quiet" href={`/app/e/${id}/settings`}>{t("Check the details")}</Link>}>
          {e.gst_registered ? t("Set the GST frequency and the date GST started, and the periods appear here.") : t("Turn on GST in the details. Income tax returns are tracked by agents through progress notes for now.")}
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">{t("Period")}</th><th scope="col">{t("Return")}</th><th scope="col">{t("Status")}</th><th scope="col">{t("Due")}</th><th scope="col" className="num">{t("To pay or refund")}</th><th scope="col">{t("Confirmation")}</th></tr></thead>
            <tbody>
              {filings.map((f) => {
                const closed = f.status === "submitted" || f.status === "settled";
                return (
                  <tr key={f.id}>
                    <td><Link className="row-link" href={`/app/e/${id}/returns/${f.id}`}>{t.period(f.start_date, f.end_date)}</Link></td>
                    <td>{f.tax_type}</td>
                    <td><StatusBadge status={f.status} /></td>
                    <td>{t.date(f.due_date)}{!closed ? <div className="muted small">{t.due(f.due_date)}</div> : null}</td>
                    <td className="num">{f.figures ? <>{money(Math.abs(f.figures.box15))}<div className="muted small">{f.figures.box15 < 0 ? t("refund") : t("to pay")}</div></> : <span className="muted">{t("Not worked out")}</span>}</td>
                    <td className="small">{f.confirmation_no ?? <span className="muted">{t("None yet")}</span>}</td>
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

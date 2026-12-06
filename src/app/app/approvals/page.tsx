import Link from "next/link";
import { session } from "../_lib/session";
import { listFilings } from "@/lib/services/filings";
import { money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Empty, PageHead, StatusBadge } from "../_ui/bits";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Approvals") };
}

export default async function Approvals() {
  const { ctx } = await session();
  const t = await getT();
  const all = await listFilings(ctx);
  const waiting = all.filter((f) => f.status === "ready_for_review");
  const toFile = all.filter((f) => f.status === "approved");
  const table = (rows: typeof all) => (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th scope="col">{t("Entity")}</th><th scope="col">{t("Return")}</th><th scope="col">{t("Due")}</th><th scope="col" className="num">{t("To pay or refund")}</th><th scope="col">{t("Status")}</th></tr></thead>
        <tbody>
          {rows.map((f) => (
            <tr key={f.id}>
              <td><Link className="row-link" href={`/app/e/${f.entity_id}/returns/${f.id}`}>{f.entity_name}</Link></td>
              <td>{f.tax_type}<div className="muted small">{t.period(f.start_date, f.end_date)}</div></td>
              <td>{t.date(f.due_date)}<div className="muted small">{t.due(f.due_date)}</div></td>
              <td className="num">{f.figures ? <>{money(Math.abs(f.figures.box15))}<div className="muted small">{f.figures.box15 < 0 ? t("refund") : t("to pay")}</div></> : null}</td>
              <td><StatusBadge status={f.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      <PageHead title={t("Approvals")} lead={t("No agent can file a return until a person approves its figures here. Any change to the figures afterwards withdraws the approval.")} />
      <section className="panel panel--flush" aria-labelledby="w-title">
        <div className="panel__head"><h2 id="w-title">{t("Waiting for approval")}</h2></div>
        {waiting.length ? table(waiting) : <Empty title={t("Nothing to approve")}>{t("When an agent finishes preparing a return, it asks for approval and the return shows up here.")}</Empty>}
      </section>
      <section className="panel panel--flush" aria-labelledby="f-title">
        <div className="panel__head"><h2 id="f-title">{t("Approved, not filed yet")}</h2></div>
        {toFile.length ? table(toFile) : <Empty title={t("Nothing waiting to be filed")} />}
      </section>
    </>
  );
}

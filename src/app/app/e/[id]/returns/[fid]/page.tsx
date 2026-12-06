import Link from "next/link";
import { canApprove, orNotFound, session } from "../../../../_lib/session";
import { getFiling } from "@/lib/services/filings";
import { GST_BOXES } from "@/lib/tax-core/gst";
import { todayNz } from "@/lib/tax-core/periods";
import { actionText, money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/core";
import { Back, ClassBadge, PageHead, StatusBadge } from "../../../../_ui/bits";
import { Submit } from "../../../../_ui/client";
import { approveAction, recordSettlementAction, recordSubmissionAction, requestApprovalAction, saveDraftAction, sendBackAction } from "../../../../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Return") };
}
const STEPS = ["in_progress", "ready_for_review", "approved", "submitted", "settled"] as const;
const STEP_LABEL = ["Prepared", "Approval asked", "Approved", "Filed", "Settled"];

/** The filings service words its blockers in English; translate the known shapes and keep anything else as written. */
function blockerText(t: T, b: string) {
  const unsorted = b.match(/^(\d+) transactions? (?:is|are) not sorted yet\.$/);
  if (unsorted) return t.n(Number(unsorted[1]), "{n} transaction is not sorted yet.", "{n} transactions are not sorted yet.");
  const open = b.match(/^(\d+) open questions? to answer first\.$/);
  if (open) return t.n(Number(open[1]), "{n} open question to answer first.", "{n} open questions to answer first.");
  return t(b);
}

export default async function ReturnPage({ params }: { params: Promise<{ id: string; fid: string }> }) {
  const { id, fid } = await params;
  const { ctx, ws } = await session();
  const t = await getT();
  const d = await orNotFound(getFiling(ctx, fid));
  const f = d.filing;
  const back = `/app/e/${id}/returns/${fid}`;
  const at = Math.max(0, STEPS.indexOf(f.status as (typeof STEPS)[number]));
  const filed = f.status === "submitted" || f.status === "settled";
  const fig = filed && f.figures ? f.figures : d.figures;
  const stale = f.figures_hash !== null && f.figures_hash !== d.hash && !filed;
  const hidden = <><Back to={back} /><input type="hidden" name="filing_id" value={fid} /></>;

  return (
    <>
      <PageHead title={t("{type} return, {period}", { type: f.tax_type, period: t.period(f.start_date, f.end_date) })} crumbs={[{ href: `/app/e/${id}/returns`, label: t("Returns") }]}
        lead={filed
          ? (f.confirmation_no ? t("Filed with IRD, confirmation {no}.", { no: f.confirmation_no }) : t("Filed with IRD."))
          : t("Due {date}. {due}.", { date: t.date(f.due_date), due: t.due(f.due_date) })}>
        <StatusBadge status={f.status} />
      </PageHead>

      <ol className="steps" aria-label={t("Progress")}>
        {STEP_LABEL.map((l, i) => <li key={l} aria-current={i === at && f.status !== "not_started" ? "step" : undefined} className={i < at || (i === at && f.status === "settled") ? "is-done" : undefined}>{t(l)}</li>)}
      </ol>

      <div className="grid-2">
        <section className="panel sheet" aria-labelledby="box-title">
          <div className="panel__head"><h2 id="box-title">GST101A</h2><span className="muted small">{t.n(fig.lines, "{n} transaction counted", "{n} transactions counted")}</span></div>
          <table className="table boxes-table">
            <tbody>
              {GST_BOXES.slice(0, 10).map((b) => (
                <tr key={b.key}><th scope="row"><div className="box-row"><span className="box-no">{b.key.replace("box", "")}</span><span>{t(b.label)}</span></div></th><td className="num">{money(fig[b.key])}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="sheet-total"><span>{fig.box15 < 0 ? t("Box 15, refund due to you") : t("Box 15, GST to pay")}</span><strong>{money(Math.abs(fig.box15))}</strong></div>
          {stale ? <p className="notice">{t("The transactions changed since these figures were last saved. Work them out again before asking for approval.")}</p> : null}
        </section>

        <div className="stack">
          <section className="panel" aria-labelledby="next-title">
            <h2 id="next-title">{filed ? t("Filed") : f.status === "approved" ? t("Ready to file") : f.status === "ready_for_review" ? t("Waiting for approval") : t("Prepare the return")}</h2>
            {d.blockers.length && !filed ? <ul className="list">{d.blockers.map((b) => <li key={b} className="small">{blockerText(t, b)}</li>)}</ul> : null}

            {(f.status === "not_started" || f.status === "in_progress") && ctx.canWrite ? (
              <>
                <p className="muted">{t("Work out the figures from the transactions, check them, then ask someone with approval rights to sign off.")}</p>
                <div className="actions">
                  <form action={saveDraftAction}>{hidden}<Submit className="btn btn--card" pending={t("Working out")}>{t("Work out the figures")}</Submit></form>
                  <form action={requestApprovalAction}>{hidden}<Submit pending={t("Sending")} disabled={d.blockers.length > 0}>{t("Ask for approval")}</Submit></form>
                </div>
              </>
            ) : null}

            {f.status === "ready_for_review" ? (
              canApprove(ws.role) ? (
                <>
                  <p className="muted">{d.figures.box15 < 0
                    ? t("Approving lets an agent file exactly {amount} as a refund in myIR. Any later change to the transactions withdraws the approval.", { amount: money(Math.abs(d.figures.box15)) })
                    : t("Approving lets an agent file exactly {amount} to pay in myIR. Any later change to the transactions withdraws the approval.", { amount: money(Math.abs(d.figures.box15)) })}</p>
                  <form action={approveAction}>{hidden}<Submit pending={t("Approving")} disabled={d.blockers.length > 0}>{t("Approve these figures")}</Submit></form>
                  <details className="disclose">
                    <summary>{t("Send it back instead")}</summary>
                    <form action={sendBackAction} className="form">{hidden}
                      <div className="field"><label htmlFor="reason">{t("What needs fixing")}</label><textarea id="reason" name="reason" required placeholder={t("The office rent invoice belongs to the next period.")} /></div>
                      <Submit className="btn btn--quiet" pending={t("Sending")}>{t("Send back")}</Submit>
                    </form>
                  </details>
                </>
              ) : <p className="muted">{t("Someone with the approver role in this workspace needs to approve it.")}</p>
            ) : null}

            {f.status === "approved" ? (
              <>
                <p className="muted">{t("Approved by {name} on {when}. Log in to myIR yourself, or let your agent guide you, and enter exactly these figures. Then record the confirmation number here.", { name: d.approval?.approver ?? "", when: t.dateTime(d.approval?.approved_at) })}</p>
                {ctx.canWrite ? (
                  <form action={recordSubmissionAction} className="form">{hidden}
                    <div className="form-grid">
                      <div className="field"><label htmlFor="conf">{t("myIR confirmation number")}</label><input id="conf" name="confirmation_no" required autoComplete="off" /></div>
                      <div className="field"><label htmlFor="b15">{t("Box 15 as shown in myIR")}</label><input id="b15" name="box15" inputMode="decimal" defaultValue={d.figures.box15.toFixed(2)} /><p className="help">{t("Negative for a refund. It must match the approved figure.")}</p></div>
                    </div>
                    <Submit pending={t("Recording")}>{t("Record the filing")}</Submit>
                  </form>
                ) : null}
              </>
            ) : null}

            {f.status === "submitted" ? (
              <>
                <p className="muted">{t("Filed by {name} on {when}. Record the payment or refund when it lands.", { name: f.submitted_by ?? "", when: t.dateTime(f.submitted_at) })}</p>
                {ctx.canWrite ? (
                  <form action={recordSettlementAction} className="form">{hidden}
                    <div className="form-grid">
                      <div className="field"><label htmlFor="sd">{t("Date")}</label><input id="sd" name="date" type="date" required defaultValue={todayNz()} /></div>
                      <div className="field"><label htmlFor="sa">{t("Amount")}</label><input id="sa" name="amount" inputMode="decimal" required defaultValue={Math.abs(fig.box15).toFixed(2)} /></div>
                    </div>
                    <Submit pending={t("Recording")}>{t("Record settlement")}</Submit>
                  </form>
                ) : null}
              </>
            ) : null}

            {f.status === "settled" ? <p className="muted">{t("Settled on {date} for {amount}. Nothing more to do.", { date: t.date(f.settled_at), amount: money(f.settlement_amount) })}</p> : null}
          </section>

          <section className="panel" aria-labelledby="tl-title">
            <h2 id="tl-title">{t("History")}</h2>
            {d.timeline.length === 0 ? <p className="muted">{t("No steps recorded yet.")}</p> : (
              <ol className="timeline">
                {d.timeline.map((x, i) => (
                  <li key={i}><time dateTime={new Date(x.created_at).toISOString()}>{t.dateTime(x.created_at)}</time><span><strong>{x.actor_label}</strong> {t(actionText(x.action))}</span></li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <section className="panel panel--flush" aria-labelledby="ln-title">
        <div className="panel__head"><h2 id="ln-title">{t("Transactions in this period")}</h2><Link className="small" href={`/app/e/${id}/transactions?from=${f.start_date}&to=${f.end_date}`}>{t("Edit them")}</Link></div>
        {d.lines.length === 0 ? <p className="panel__pad muted">{t("No transactions dated in this period yet.")}</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t("Date")}</th><th scope="col">{t("Supplier or customer")}</th><th scope="col">{t("GST class")}</th><th scope="col" className="num">{t("Amount")}</th><th scope="col" className="num">GST</th></tr></thead>
              <tbody>
                {d.lines.map((l) => (
                  <tr key={l.id}>
                    <td className="small nowrap">{t.date(l.date)}</td>
                    <td>{l.counterparty ?? t("Unknown")}{l.invoice_no ? <span className="muted small"> {l.invoice_no}</span> : null}{l.carried ? <div className="muted small">{t("moved into this period")}</div> : null}</td>
                    <td><ClassBadge value={l.gst_class} /></td>
                    <td className="num">{l.direction === "sale" ? "" : "-"}{money(l.amount_nzd)}</td>
                    <td className="num">{money(l.gst_amount)}</td>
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

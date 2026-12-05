import Link from "next/link";
import { canApprove, orNotFound, session } from "../../../../_lib/session";
import { getFiling } from "@/lib/services/filings";
import { GST_BOXES } from "@/lib/tax-core/gst";
import { todayNz } from "@/lib/tax-core/periods";
import { actionText, dueText, fmtDate, fmtDateTime, money, periodText } from "@/lib/format";
import { Back, ClassBadge, PageHead, StatusBadge } from "../../../../_ui/bits";
import { Submit } from "../../../../_ui/client";
import { approveAction, recordSettlementAction, recordSubmissionAction, requestApprovalAction, saveDraftAction, sendBackAction } from "../../../../actions";

export const metadata = { title: "Return" };
const STEPS = ["in_progress", "ready_for_review", "approved", "submitted", "settled"] as const;
const STEP_LABEL = ["Prepared", "Approval asked", "Approved", "Filed", "Settled"];

export default async function ReturnPage({ params }: { params: Promise<{ id: string; fid: string }> }) {
  const { id, fid } = await params;
  const { ctx, ws } = await session();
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
      <PageHead title={`${f.tax_type} return, ${periodText(f.start_date, f.end_date)}`} crumbs={[{ href: `/app/e/${id}/returns`, label: "Returns" }]}
        lead={filed ? `Filed with IRD${f.confirmation_no ? `, confirmation ${f.confirmation_no}` : ""}.` : `Due ${fmtDate(f.due_date)}. ${dueText(f.due_date)}.`}>
        <StatusBadge status={f.status} />
      </PageHead>

      <ol className="steps" aria-label="Progress">
        {STEP_LABEL.map((l, i) => <li key={l} aria-current={i === at && f.status !== "not_started" ? "step" : undefined} className={i < at || (i === at && f.status === "settled") ? "is-done" : undefined}>{l}</li>)}
      </ol>

      <div className="grid-2">
        <section className="panel sheet" aria-labelledby="box-title">
          <div className="panel__head"><h2 id="box-title">GST101A</h2><span className="muted small">{fig.lines} transaction{fig.lines === 1 ? "" : "s"} counted</span></div>
          <table className="table boxes-table">
            <tbody>
              {GST_BOXES.slice(0, 10).map((b) => (
                <tr key={b.key}><th scope="row"><div className="box-row"><span className="box-no">{b.key.replace("box", "")}</span><span>{b.label}</span></div></th><td className="num">{money(fig[b.key])}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="sheet-total"><span>Box 15, {fig.box15 < 0 ? "refund due to you" : "GST to pay"}</span><strong>{money(Math.abs(fig.box15))}</strong></div>
          {stale ? <p className="notice">The transactions changed since these figures were last saved. Work them out again before asking for approval.</p> : null}
        </section>

        <div className="stack">
          <section className="panel" aria-labelledby="next-title">
            <h2 id="next-title">{filed ? "Filed" : f.status === "approved" ? "Ready to file" : f.status === "ready_for_review" ? "Waiting for approval" : "Prepare the return"}</h2>
            {d.blockers.length && !filed ? <ul className="list">{d.blockers.map((b) => <li key={b} className="small">{b}</li>)}</ul> : null}

            {(f.status === "not_started" || f.status === "in_progress") && ctx.canWrite ? (
              <>
                <p className="muted">Work out the figures from the transactions, check them, then ask someone with approval rights to sign off.</p>
                <div className="actions">
                  <form action={saveDraftAction}>{hidden}<Submit className="btn btn--card" pending="Working out">Work out the figures</Submit></form>
                  <form action={requestApprovalAction}>{hidden}<Submit pending="Sending" disabled={d.blockers.length > 0}>Ask for approval</Submit></form>
                </div>
              </>
            ) : null}

            {f.status === "ready_for_review" ? (
              canApprove(ws.role) ? (
                <>
                  <p className="muted">Approving lets an agent file exactly {money(Math.abs(d.figures.box15))} {d.figures.box15 < 0 ? "as a refund" : "to pay"} in myIR. Any later change to the transactions withdraws the approval.</p>
                  <form action={approveAction}>{hidden}<Submit pending="Approving" disabled={d.blockers.length > 0}>Approve these figures</Submit></form>
                  <details className="disclose">
                    <summary>Send it back instead</summary>
                    <form action={sendBackAction} className="form">{hidden}
                      <div className="field"><label htmlFor="reason">What needs fixing</label><textarea id="reason" name="reason" required placeholder="The office rent invoice belongs to the next period." /></div>
                      <Submit className="btn btn--quiet">Send back</Submit>
                    </form>
                  </details>
                </>
              ) : <p className="muted">Someone with the approver role in this workspace needs to approve it.</p>
            ) : null}

            {f.status === "approved" ? (
              <>
                <p className="muted">Approved by {d.approval?.approver} on {fmtDateTime(d.approval?.approved_at)}. Log in to myIR yourself, or let your agent guide you, and enter exactly these figures. Then record the confirmation number here.</p>
                {ctx.canWrite ? (
                  <form action={recordSubmissionAction} className="form">{hidden}
                    <div className="form-grid">
                      <div className="field"><label htmlFor="conf">myIR confirmation number</label><input id="conf" name="confirmation_no" required autoComplete="off" /></div>
                      <div className="field"><label htmlFor="b15">Box 15 as shown in myIR</label><input id="b15" name="box15" inputMode="decimal" defaultValue={d.figures.box15.toFixed(2)} /><p className="help">Negative for a refund. It must match the approved figure.</p></div>
                    </div>
                    <Submit pending="Recording">Record the filing</Submit>
                  </form>
                ) : null}
              </>
            ) : null}

            {f.status === "submitted" ? (
              <>
                <p className="muted">Filed by {f.submitted_by} on {fmtDateTime(f.submitted_at)}. Record the payment or refund when it lands.</p>
                {ctx.canWrite ? (
                  <form action={recordSettlementAction} className="form">{hidden}
                    <div className="form-grid">
                      <div className="field"><label htmlFor="sd">Date</label><input id="sd" name="date" type="date" required defaultValue={todayNz()} /></div>
                      <div className="field"><label htmlFor="sa">Amount</label><input id="sa" name="amount" inputMode="decimal" required defaultValue={Math.abs(fig.box15).toFixed(2)} /></div>
                    </div>
                    <Submit pending="Recording">Record settlement</Submit>
                  </form>
                ) : null}
              </>
            ) : null}

            {f.status === "settled" ? <p className="muted">Settled on {fmtDate(f.settled_at)} for {money(f.settlement_amount)}. Nothing more to do.</p> : null}
          </section>

          <section className="panel" aria-labelledby="tl-title">
            <h2 id="tl-title">History</h2>
            {d.timeline.length === 0 ? <p className="muted">No steps recorded yet.</p> : (
              <ol className="timeline">
                {d.timeline.map((t, i) => (
                  <li key={i}><time dateTime={new Date(t.created_at).toISOString()}>{fmtDateTime(t.created_at)}</time><span><strong>{t.actor_label}</strong> {actionText(t.action)}</span></li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <section className="panel panel--flush" aria-labelledby="ln-title">
        <div className="panel__head"><h2 id="ln-title">Transactions in this period</h2><Link className="small" href={`/app/e/${id}/transactions?from=${f.start_date}&to=${f.end_date}`}>Edit them</Link></div>
        {d.lines.length === 0 ? <p className="panel__pad muted">No transactions dated in this period yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Date</th><th scope="col">Supplier or customer</th><th scope="col">GST class</th><th scope="col" className="num">Amount</th><th scope="col" className="num">GST</th></tr></thead>
              <tbody>
                {d.lines.map((l) => (
                  <tr key={l.id}>
                    <td className="small nowrap">{fmtDate(l.date)}</td>
                    <td>{l.counterparty ?? "Unknown"}{l.invoice_no ? <span className="muted small"> {l.invoice_no}</span> : null}{l.carried ? <div className="muted small">moved into this period</div> : null}</td>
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

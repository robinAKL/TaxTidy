import Link from "next/link";
import { session } from "../../_lib/session";
import { getEntity, inboundAddress } from "@/lib/services/entities";
import { handoff, listActivity, listProgressNotes, listQuestions } from "@/lib/services/workflow";
import { actionText, money } from "@/lib/format";
import { classLabel } from "@/lib/tax-core/gst";
import { STATUS_LABEL } from "@/lib/services/filings";
import { gstByPeriod, returnsTimeline, shareholderBalances, spendByClass, spendByMonth, taxYearStart, topSuppliers } from "@/lib/services/dashboard";
import { getT } from "@/lib/i18n/server";
import { blockerText } from "@/lib/i18n/core";
import { BarList, MonthChart, PeriodChart } from "../../_ui/charts";
import { Back, Empty, StatusBadge } from "../../_ui/bits";
import { CopyButton, Submit } from "../../_ui/client";
import { addNoteAction, answerQuestionAction, askQuestionAction } from "../../actions";

export default async function EntityDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const e = await getEntity(ctx, id);
  const h = await handoff(ctx, id);
  const t = await getT();
  const from = taxYearStart();
  const [questions, notes, activity, timeline, months, classes, suppliers, owed] = await Promise.all([
    listQuestions(ctx, { entityId: id }), listProgressNotes(ctx, id, 6), listActivity(ctx, { entityId: id, limit: 12 }),
    returnsTimeline(ctx, id), spendByMonth(ctx, id, from), spendByClass(ctx, id, from), topSuppliers(ctx, id, from, 5), shareholderBalances(ctx, id),
  ]);
  const open = questions.filter((q) => q.status === "open");
  const answered = questions.filter((q) => q.status !== "open").slice(0, 4);
  const r = h.current_return;
  const back = `/app/e/${id}`;
  const fw = inboundAddress(e);
  const live = new Map<string, number>(r?.figures?.lines ? [[r.filing_id, r.figures.box15]] : []);
  const periods = gstByPeriod(timeline.all, live);
  const spent = months.reduce((a, m) => a + m.total, 0);
  const gstClaimable = months.reduce((a, m) => a + m.gst, 0);
  const [rs, re] = r ? r.period.split(" to ") : ["", ""];

  return (
    <>
      <dl className="stats">
        <div className="stat"><dt>{r ? `${r.tax_type} ${r.figures && r.figures.box15 < 0 ? t("refund") : t("to pay")}` : t("Current return")}</dt><dd>{r?.figures ? money(Math.abs(r.figures.box15)) : t("None")}<small>{r ? t.period(rs, re) : t("No open return")}</small></dd></div>
        <div className="stat"><dt>{t("Due")}</dt><dd className="stat__text">{r ? t.date(r.due) : t("None")}<small>{r ? t.due(r.due) : ""}</small></dd></div>
        <Link className="stat" href={`${back}/inbox`}><dt>{t("In the inbox")}</dt><dd>{h.counts.inbox}<small>{t("documents to sort")}</small></dd></Link>
        <Link className="stat" href={`${back}/transactions?class=unclassified`}><dt>{t("Not sorted")}</dt><dd>{h.counts.unsorted_transactions}<small>{t("transactions")}</small></dd></Link>
      </dl>

      <div className="dash-grid">
        <section className="panel" aria-labelledby="gst-title">
          <div className="panel__head"><h2 id="gst-title">{t("GST by period")}</h2><Link href={`${back}/returns`} className="small">{t("All returns")}</Link></div>
          <PeriodChart points={periods} t={t} caption={t("GST refund or payment for each period, oldest to newest")} />
        </section>
        <section className="panel" aria-labelledby="spend-title">
          <div className="panel__head"><h2 id="spend-title">{t("Spending this tax year")}</h2><span className="muted small">{t("Since {date}", { date: t.date(from) })}</span></div>
          <dl className="boxes">
            <div><dt>{t("Business costs")}</dt><dd className="fig">{money(spent)}</dd></div>
            <div><dt>{t("GST claimable on them")}</dt><dd className="fig">{money(gstClaimable)}</dd></div>
          </dl>
          <MonthChart rows={months} from={from} t={t} caption={t("Business costs per month this tax year")} />
        </section>
      </div>

      <div className="dash-grid dash-grid--3">
        <section className="panel" aria-labelledby="class-title">
          <div className="panel__head"><h2 id="class-title">{t("Where it went")}</h2></div>
          {classes.length === 0 ? <p className="muted small">{t("Nothing recorded yet.")}</p> : (
            <BarList label={t("Costs by GST treatment")} rows={classes.map((c) => ({ key: c.gst_class, label: t(classLabel(c.gst_class)), value: c.total, sub: t.n(c.n, "{n} transaction", "{n} transactions") }))} />
          )}
        </section>
        <section className="panel" aria-labelledby="sup-title">
          <div className="panel__head"><h2 id="sup-title">{t("Top suppliers")}</h2><Link href={`${back}/transactions`} className="small">{t("Transactions")}</Link></div>
          {suppliers.length === 0 ? <p className="muted small">{t("Nothing recorded yet.")}</p> : (
            <BarList label={t("Top suppliers")} rows={suppliers.map((s) => ({ key: s.name, label: s.name, value: s.total, sub: t.n(s.n, "{n} transaction", "{n} transactions") }))} />
          )}
        </section>
        <section className="panel" aria-labelledby="owed-title">
          <div className="panel__head"><h2 id="owed-title">{t("Owed to shareholders")}</h2><Link href={`${back}/ledger`} className="small">{t("Ledger")}</Link></div>
          {owed.length === 0 ? <p className="muted small">{t("Costs paid with a personal card show up here as money the company owes back.")}</p> : (
            <ul className="due-list">
              {owed.map((o) => (
                <li key={o.person}>
                  <span>{o.person}<span className="muted small">{t("paid {a}, repaid {b}", { a: money(o.paid), b: money(o.repaid) })}</span></span>
                  <span className="when fig">{money(o.balance)}</span>
                </li>
              ))}
            </ul>
          )}
          {timeline.filed.length ? (
            <>
              <h3>{t("Filed with IRD")}</h3>
              <ul className="due-list">
                {timeline.filed.slice(0, 3).map((f) => (
                  <li key={f.id}>
                    <span><Link className="row-link" href={`${back}/returns/${f.id}`}>{t.period(f.start_date, f.end_date)}</Link>
                      <span className="muted small">{f.confirmation_no ? t("Confirmation {no}", { no: f.confirmation_no }) : t(STATUS_LABEL[f.status])}</span></span>
                    <span className="when fig">{f.figures ? money(Math.abs(f.figures.box15)) : ""}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </div>

      <div className="grid-2">
        <div className="stack">
          <section className="panel" aria-labelledby="ret-title">
            <div className="panel__head">
              <h2 id="ret-title">{t("Current return")}</h2>
              {r ? <StatusBadge status={r.status} /> : null}
            </div>
            {r && r.figures ? (
              <>
                <p className="muted">{t.n(r.figures.lines, "{tax} for {period}, from {n} transaction.", "{tax} for {period}, from {n} transactions.", { tax: r.tax_type, period: t.period(rs, re) })}</p>
                <dl className="boxes">
                  <div><dt>{t("Box 5, sales")}</dt><dd className="fig">{money(r.figures.box5)}</dd></div>
                  <div><dt>{t("Box 11, purchases")}</dt><dd className="fig">{money(r.figures.box11)}</dd></div>
                  <div><dt>{t("Box 10, GST collected")}</dt><dd className="fig">{money(r.figures.box10)}</dd></div>
                  <div><dt>{t("Box 14, GST credit")}</dt><dd className="fig">{money(r.figures.box14)}</dd></div>
                </dl>
                <div className="sheet-total"><span>{r.figures.box15 < 0 ? t("Refund") : t("To pay")}</span><strong>{money(Math.abs(r.figures.box15))}</strong></div>
                {r.blockers.length ? <ul className="list">{r.blockers.map((b) => <li key={b} className="small">{blockerText(t, b)}</li>)}</ul> : null}
                <div className="actions"><Link className="btn btn--card" href={`${back}/returns/${r.filing_id}`}>{t("Open the return")}</Link></div>
              </>
            ) : (
              <Empty title={e.gst_registered ? t("No GST return is open") : t("This entity is not registered for GST")}
                action={<Link className="btn btn--quiet" href={`${back}/settings`}>{t("Check the details")}</Link>}>
                {e.gst_registered ? t("Returns appear here once the GST frequency and period are set.") : t("Turn on GST in the details to track returns and due dates.")}
              </Empty>
            )}
          </section>

          <section className="panel" aria-labelledby="q-title">
            <div className="panel__head"><h2 id="q-title">{t("Questions")}</h2><span className="muted small">{t("{n} open", { n: open.length })}</span></div>
            {open.length === 0 ? <p className="muted">{t("No open questions. When an agent is unsure about a cost, it asks here instead of guessing.")}</p> : (
              <ul className="list">
                {open.map((q) => (
                  <li key={q.id}>
                    <p>{q.text}</p>
                    <p className="meta"><span>{t("Asked by {who}", { who: q.raised_by })}</span><span>{t.dateTime(q.created_at)}</span></p>
                    {ctx.canWrite ? (
                      <form action={answerQuestionAction} className="inline-form">
                        <Back to={back} /><input type="hidden" name="id" value={q.id} />
                        <label className="visually-hidden" htmlFor={`a-${q.id}`}>{t("Your answer")}</label>
                        <input id={`a-${q.id}`} name="answer" placeholder={t("Your answer")} required />
                        <Submit className="btn btn--card btn--sm">{t("Answer")}</Submit>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {answered.length ? (
              <details className="disclose">
                <summary>{t("Recently answered")}</summary>
                <ul className="list">{answered.map((q) => <li key={q.id}><p>{q.text}</p><p className="small">{q.answer}</p><p className="meta"><span>{t("Answered by {who}", { who: q.answered_by ?? "" })}</span></p></li>)}</ul>
              </details>
            ) : null}
            {ctx.canWrite ? (
              <form action={askQuestionAction} className="inline-form">
                <Back to={back} /><input type="hidden" name="entity_id" value={id} />
                <label className="visually-hidden" htmlFor="new-q">{t("Add a question or instruction")}</label>
                <input id="new-q" name="text" placeholder={t("Add a question or instruction for the next agent")} />
                <Submit className="btn btn--quiet btn--sm">{t("Add")}</Submit>
              </form>
            ) : null}
          </section>
        </div>

        <div className="stack">
          <section className="panel" aria-labelledby="h-title">
            <div className="panel__head"><h2 id="h-title">{t("Handoff")}</h2></div>
            <p className="muted small">{t("What any agent reads first when it calls get_handoff for this entity.")}</p>
            <div className="handoff-next"><strong>{t("Next step.")}</strong> {h.next_step}</div>
            {h.mailboxes.length ? (
              <p className="small">{h.mailboxes.some((m) => m.checked_until)
              ? t("Agents search {list}, last searched up to {date}.", { list: h.mailboxes.map((m) => m.address).join(t(" and ")), date: t.date(h.mailboxes.map((m) => m.checked_until).filter(Boolean).sort()[0] as string) })
              : t("Agents search {list}, not searched yet.", { list: h.mailboxes.map((m) => m.address).join(t(" and ")) })}</p>
            ) : <p className="small muted">{t("No mailbox listed for this entity.")} <Link href="/app/mailboxes">{t("Add one so agents know where invoices arrive.")}</Link></p>}
            {fw ? (
              <div className="field">
                <span className="label">{t("Or forward invoices to")}</span>
                <div className="inline-form"><code className="secret grow">{fw}</code><CopyButton text={fw} /></div>
              </div>
            ) : null}
            {notes.length ? (
              <ul className="list">
                {notes.map((n) => (
                  <li key={n.id}>
                    <p>{n.step}</p>
                    {n.next_step ? <p className="small muted">{t("Next: {step}", { step: n.next_step })}</p> : null}
                    <p className="meta"><span>{n.actor}</span><span>{t.dateTime(n.created_at)}</span></p>
                  </li>
                ))}
              </ul>
            ) : <p className="muted small">{t("No progress notes yet. Agents leave one after each step they finish.")}</p>}
            {ctx.canWrite ? (
              <details className="disclose">
                <summary>{t("Leave a note for the next agent")}</summary>
                <form action={addNoteAction} className="form">
                  <Back to={back} /><input type="hidden" name="entity_id" value={id} />
                  <div className="field"><label htmlFor="n-step">{t("What happened")}</label><input id="n-step" name="step" placeholder={t("Paid the GST refund into the company account")} /></div>
                  <div className="field"><label htmlFor="n-next">{t("What comes next")}</label><input id="n-next" name="next_step" placeholder={t("Record the settlement on the return")} /></div>
                  <div className="actions"><Submit className="btn btn--card btn--sm">{t("Save note")}</Submit></div>
                </form>
              </details>
            ) : null}
          </section>

          <section className="panel" aria-labelledby="act-title">
            <div className="panel__head"><h2 id="act-title">{t("Recent activity")}</h2><Link href={`/app/activity?entity=${id}`} className="small">{t("All activity")}</Link></div>
            {activity.length === 0 ? <p className="muted">{t("Nothing yet.")}</p> : (
              <ol className="timeline">
                {activity.map((a) => (
                  <li key={a.id}>
                    <time dateTime={new Date(a.created_at).toISOString()}>{t.dateTime(a.created_at)}</time>
                    <span><strong>{a.actor_label}</strong> {a.actor_kind === "agent" ? <span className="badge">{t("agent")}</span> : null} {t(actionText(a.action))}{a.target && !/^[0-9a-f-]{36}$/.test(a.target) ? `: ${a.target}` : ""}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

import Link from "next/link";
import { session } from "../../_lib/session";
import { getEntity, inboundAddress } from "@/lib/services/entities";
import { handoff, listActivity, listProgressNotes, listQuestions } from "@/lib/services/workflow";
import { actionText, dueText, fmtDate, fmtDateTime, money, periodText } from "@/lib/format";
import { Back, Empty, StatusBadge } from "../../_ui/bits";
import { CopyButton, Submit } from "../../_ui/client";
import { addNoteAction, answerQuestionAction, askQuestionAction } from "../../actions";

export default async function EntityDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const e = await getEntity(ctx, id);
  const h = await handoff(ctx, id);
  const [questions, notes, activity] = await Promise.all([
    listQuestions(ctx, { entityId: id }), listProgressNotes(ctx, id, 6), listActivity(ctx, { entityId: id, limit: 12 }),
  ]);
  const open = questions.filter((q) => q.status === "open");
  const answered = questions.filter((q) => q.status !== "open").slice(0, 4);
  const r = h.current_return;
  const back = `/app/e/${id}`;
  const fw = inboundAddress(e);

  return (
    <>
      <dl className="stats">
        <div className="stat"><dt>{r ? `${r.tax_type} ${r.figures && r.figures.box15 < 0 ? "refund" : "to pay"}` : "Current return"}</dt><dd>{r?.figures ? money(Math.abs(r.figures.box15)) : "None"}<small>{r ? periodText(r.period.split(" to ")[0], r.period.split(" to ")[1]) : "No open return"}</small></dd></div>
        <div className="stat"><dt>Due</dt><dd className="stat__text">{r ? fmtDate(r.due) : "None"}<small>{r ? dueText(r.due) : ""}</small></dd></div>
        <Link className="stat" href={`${back}/inbox`}><dt>In the inbox</dt><dd>{h.counts.inbox}<small>documents to sort</small></dd></Link>
        <Link className="stat" href={`${back}/transactions?class=unclassified`}><dt>Not sorted</dt><dd>{h.counts.unsorted_transactions}<small>transactions</small></dd></Link>
      </dl>

      <div className="grid-2">
        <div className="stack">
          <section className="panel" aria-labelledby="ret-title">
            <div className="panel__head">
              <h2 id="ret-title">Current return</h2>
              {r ? <StatusBadge status={r.status} /> : null}
            </div>
            {r && r.figures ? (
              <>
                <p className="muted">{r.tax_type} for {r.period.replace(/(\d{4}-\d{2}-\d{2})/g, (m) => fmtDate(m))}, from {r.figures.lines} transaction{r.figures.lines === 1 ? "" : "s"}.</p>
                <dl className="boxes">
                  <div><dt>Box 5, sales</dt><dd className="fig">{money(r.figures.box5)}</dd></div>
                  <div><dt>Box 11, purchases</dt><dd className="fig">{money(r.figures.box11)}</dd></div>
                  <div><dt>Box 10, GST collected</dt><dd className="fig">{money(r.figures.box10)}</dd></div>
                  <div><dt>Box 14, GST credit</dt><dd className="fig">{money(r.figures.box14)}</dd></div>
                </dl>
                <div className="sheet-total"><span>{r.figures.box15 < 0 ? "Refund" : "To pay"}</span><strong>{money(Math.abs(r.figures.box15))}</strong></div>
                {r.blockers.length ? <ul className="list">{r.blockers.map((b) => <li key={b} className="small">{b}</li>)}</ul> : null}
                <div className="actions"><Link className="btn btn--card" href={`${back}/returns/${r.filing_id}`}>Open the return</Link></div>
              </>
            ) : (
              <Empty title={e.gst_registered ? "No GST return is open" : "This entity is not registered for GST"}
                action={<Link className="btn btn--quiet" href={`${back}/settings`}>Check the details</Link>}>
                {e.gst_registered ? "Returns appear here once the GST frequency and period are set." : "Turn on GST in the details to track returns and due dates."}
              </Empty>
            )}
          </section>

          <section className="panel" aria-labelledby="q-title">
            <div className="panel__head"><h2 id="q-title">Questions</h2><span className="muted small">{open.length} open</span></div>
            {open.length === 0 ? <p className="muted">No open questions. When an agent is unsure about a cost, it asks here instead of guessing.</p> : (
              <ul className="list">
                {open.map((q) => (
                  <li key={q.id}>
                    <p>{q.text}</p>
                    <p className="meta"><span>Asked by {q.raised_by}</span><span>{fmtDateTime(q.created_at)}</span></p>
                    {ctx.canWrite ? (
                      <form action={answerQuestionAction} className="inline-form">
                        <Back to={back} /><input type="hidden" name="id" value={q.id} />
                        <label className="visually-hidden" htmlFor={`a-${q.id}`}>Your answer</label>
                        <input id={`a-${q.id}`} name="answer" placeholder="Your answer" required />
                        <Submit className="btn btn--card btn--sm">Answer</Submit>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {answered.length ? (
              <details className="disclose">
                <summary>Recently answered</summary>
                <ul className="list">{answered.map((q) => <li key={q.id}><p>{q.text}</p><p className="small">{q.answer}</p><p className="meta"><span>Answered by {q.answered_by}</span></p></li>)}</ul>
              </details>
            ) : null}
            {ctx.canWrite ? (
              <form action={askQuestionAction} className="inline-form">
                <Back to={back} /><input type="hidden" name="entity_id" value={id} />
                <label className="visually-hidden" htmlFor="new-q">Add a question or instruction</label>
                <input id="new-q" name="text" placeholder="Add a question or instruction for the next agent" />
                <Submit className="btn btn--quiet btn--sm">Add</Submit>
              </form>
            ) : null}
          </section>
        </div>

        <div className="stack">
          <section className="panel" aria-labelledby="h-title">
            <div className="panel__head"><h2 id="h-title">Handoff</h2></div>
            <p className="muted small">What any agent reads first when it calls get_handoff for this entity.</p>
            <div className="handoff-next"><strong>Next step.</strong> {h.next_step}</div>
            {h.mailboxes.length ? (
              <p className="small">Agents search {h.mailboxes.map((m) => m.address).join(" and ")}{h.mailboxes.some((m) => m.checked_until) ? `, last searched up to ${fmtDate(h.mailboxes.map((m) => m.checked_until).filter(Boolean).sort()[0] as string)}` : ", not searched yet"}.</p>
            ) : <p className="small muted">No mailbox listed for this entity. <Link href="/app/mailboxes">Add one</Link> so agents know where invoices arrive.</p>}
            {fw ? (
              <div className="field">
                <span className="label">Or forward invoices to</span>
                <div className="inline-form"><code className="secret grow">{fw}</code><CopyButton text={fw} /></div>
              </div>
            ) : null}
            {notes.length ? (
              <ul className="list">
                {notes.map((n) => (
                  <li key={n.id}>
                    <p>{n.step}</p>
                    {n.next_step ? <p className="small muted">Next: {n.next_step}</p> : null}
                    <p className="meta"><span>{n.actor}</span><span>{fmtDateTime(n.created_at)}</span></p>
                  </li>
                ))}
              </ul>
            ) : <p className="muted small">No progress notes yet. Agents leave one after each step they finish.</p>}
            {ctx.canWrite ? (
              <details className="disclose">
                <summary>Leave a note for the next agent</summary>
                <form action={addNoteAction} className="form">
                  <Back to={back} /><input type="hidden" name="entity_id" value={id} />
                  <div className="field"><label htmlFor="n-step">What happened</label><input id="n-step" name="step" placeholder="Paid the GST refund into the company account" /></div>
                  <div className="field"><label htmlFor="n-next">What comes next</label><input id="n-next" name="next_step" placeholder="Record the settlement on the return" /></div>
                  <div className="actions"><Submit className="btn btn--card btn--sm">Save note</Submit></div>
                </form>
              </details>
            ) : null}
          </section>

          <section className="panel" aria-labelledby="act-title">
            <div className="panel__head"><h2 id="act-title">Recent activity</h2><Link href={`/app/activity?entity=${id}`} className="small">All activity</Link></div>
            {activity.length === 0 ? <p className="muted">Nothing yet.</p> : (
              <ol className="timeline">
                {activity.map((a) => (
                  <li key={a.id}>
                    <time dateTime={new Date(a.created_at).toISOString()}>{fmtDateTime(a.created_at)}</time>
                    <span><strong>{a.actor_label}</strong> {a.actor_kind === "agent" ? <span className="badge">agent</span> : null} {actionText(a.action)}{a.target && !/^[0-9a-f-]{36}$/.test(a.target) ? `: ${a.target}` : ""}</span>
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

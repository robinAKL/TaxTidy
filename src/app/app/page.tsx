import Link from "next/link";
import { Plus } from "lucide-react";
import { session } from "./_lib/session";
import { listActivity, overview } from "@/lib/services/workflow";
import { listMailboxes } from "@/lib/services/mailboxes";
import { gstByPeriod, returnsTimeline, shareholderBalances, spendByClass, spendByMonth, taxYearStart, topSuppliers } from "@/lib/services/dashboard";
import { actionText, KIND_LABEL, money } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/services/filings";
import { classLabel } from "@/lib/tax-core/gst";
import { todayNz } from "@/lib/tax-core/periods";
import { getT } from "@/lib/i18n/server";
import { Empty, PageHead, StatusBadge } from "./_ui/bits";
import { BarList, MonthChart, PeriodChart } from "./_ui/charts";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Overview") };
}

export default async function Overview() {
  const { ctx, ws } = await session();
  const t = await getT();
  const rows = await overview(ctx);
  const from = taxYearStart();
  const today = todayNz();
  const [timeline, months, classes, suppliers, owed, agentWork, mailboxes] = await Promise.all([
    returnsTimeline(ctx), spendByMonth(ctx, undefined, from), spendByClass(ctx, undefined, from), topSuppliers(ctx, undefined, from),
    shareholderBalances(ctx), listActivity(ctx, { actorKind: "agent", limit: 6 }), listMailboxes(ctx),
  ]);

  const live = new Map(rows.filter((r) => r.filing && r.figures?.lines).map((r) => [r.filing!.id, r.figures!.box15]));
  const periods = gstByPeriod(timeline.all, live);
  const current = rows.filter((r) => r.filing && r.figures?.lines);
  const refunds = current.filter((r) => r.figures!.box15 < 0).reduce((a, r) => a - r.figures!.box15, 0);
  const toPay = current.filter((r) => r.figures!.box15 > 0).reduce((a, r) => a + r.figures!.box15, 0);
  const waiting = rows.filter((r) => r.filing?.status === "ready_for_review").length;
  const soon = timeline.open.filter((f) => f.due_date <= addDays(today, 30)).length;
  const overdue = timeline.open.filter((f) => f.due_date < today).length;
  const inbox = rows.reduce((a, r) => a + r.inbox, 0);
  const unsorted = rows.reduce((a, r) => a + r.unsorted, 0);
  const questions = rows.reduce((a, r) => a + r.questions, 0);
  const spent = months.reduce((a, m) => a + m.total, 0);
  const gstClaimable = months.reduce((a, m) => a + m.gst, 0);
  const owedTotal = owed.reduce((a, o) => a + Math.max(0, o.balance), 0);
  const filedRefunds = timeline.filed.filter((f) => f.end_date >= from && f.figures).reduce((a, f) => a - Math.min(0, f.figures!.box15), 0);
  const many = rows.length > 1;
  const checked = mailboxes.map((m) => m.checked_until).filter(Boolean).sort()[0] as string | undefined;

  return (
    <>
      <PageHead title={ws.name} lead={t("Where every return stands, what this year has cost, and what is waiting on you.")}>
        <Link href="/app/entities/new" className="btn btn--ink"><Plus size={16} aria-hidden />{t("Add an entity")}</Link>
      </PageHead>

      <dl className="stats">
        <div className="stat">
          <dt>{t("Open returns, net")}</dt>
          <dd>{current.length ? money(Math.abs(refunds - toPay)) : t("None")}
            <small>{current.length ? (refunds >= toPay ? t("refund coming") : t("to pay")) : t("No figures yet")}</small></dd>
        </div>
        <Link className="stat" href="/app/approvals"><dt>{t("Waiting for your approval")}</dt><dd>{waiting}<small>{waiting ? t("Agents cannot file until you approve") : t("Nothing to approve")}</small></dd></Link>
        <div className="stat"><dt>{t("Returns due in 30 days")}</dt><dd>{soon}<small>{overdue ? t("{n} overdue", { n: overdue }) : t("None overdue")}</small></dd></div>
        <Link className="stat" href="/app/inbox"><dt>{t("To sort")}</dt><dd>{inbox + unsorted + questions}
          <small>{t("{a} documents, {b} transactions, {c} questions", { a: inbox, b: unsorted, c: questions })}</small></dd></Link>
      </dl>

      <div className="dash-grid">
        <section className="panel" aria-labelledby="gst-title">
          <div className="panel__head"><h2 id="gst-title">{t("GST by period")}</h2>{filedRefunds ? <span className="muted small">{t("Refunded this tax year: {a}", { a: money(filedRefunds) })}</span> : null}</div>
          <PeriodChart points={periods} t={t} caption={t("GST refund or payment for each period, oldest to newest")} />
        </section>

        <section className="panel" aria-labelledby="due-title">
          <div className="panel__head"><h2 id="due-title">{t("Coming up")}</h2><Link href="/app/approvals" className="small">{t("Approvals")}</Link></div>
          {timeline.open.length === 0 ? <p className="muted">{t("No open returns. New periods appear here when they start.")}</p> : (
            <ul className="due-list">
              {timeline.open.slice(0, 6).map((f) => (
                <li key={f.id}>
                  <span>
                    <Link className="row-link" href={`/app/e/${f.entity_id}/returns/${f.id}`}>{f.tax_type} {t.period(f.start_date, f.end_date)}</Link>
                    <span className="muted small"> {many ? `${f.entity_name}, ` : ""}{t(STATUS_LABEL[f.status])}</span>
                  </span>
                  <span className="when"><span className="fig">{t.date(f.due_date)}</span><br />
                    <span className={f.due_date < today ? "late small" : "muted small"}>{t.due(f.due_date)}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="dash-grid">
        <section className="panel" aria-labelledby="spend-title">
          <div className="panel__head">
            <h2 id="spend-title">{t("Spending this tax year")}</h2>
            <span className="muted small">{t("Since {date}", { date: t.date(from) })}</span>
          </div>
          <dl className="boxes">
            <div><dt>{t("Business costs")}</dt><dd className="fig">{money(spent)}</dd></div>
            <div><dt>{t("GST claimable on them")}</dt><dd className="fig">{money(gstClaimable)}</dd></div>
          </dl>
          <MonthChart rows={months} from={from} t={t} caption={t("Business costs per month this tax year")} />
        </section>

        <section className="panel" aria-labelledby="class-title">
          <div className="panel__head"><h2 id="class-title">{t("Where it went")}</h2></div>
          {classes.length === 0 ? <p className="muted small">{t("Nothing recorded yet.")}</p> : (
            <BarList label={t("Costs by GST treatment")} rows={classes.map((c) => ({ key: c.gst_class, label: t(classLabel(c.gst_class)), value: c.total, sub: t.n(c.n, "{n} transaction", "{n} transactions") }))} />
          )}
          {suppliers.length ? (
            <>
              <h3>{t("Top suppliers")}</h3>
              <BarList label={t("Top suppliers")} rows={suppliers.map((s) => ({ key: s.name, label: s.name, value: s.total, sub: t.n(s.n, "{n} transaction", "{n} transactions") }))} />
            </>
          ) : null}
        </section>
      </div>

      <div className="dash-grid">
        <section className="panel" aria-labelledby="owed-title">
          <div className="panel__head"><h2 id="owed-title">{t("Owed to shareholders")}</h2><span className="fig">{money(owedTotal)}</span></div>
          {owed.length === 0 ? <p className="muted small">{t("Costs paid with a personal card show up here as money the company owes back.")}</p> : (
            <ul className="due-list">
              {owed.map((o) => (
                <li key={`${o.entity_id}-${o.person}`}>
                  <span><Link className="row-link" href={`/app/e/${o.entity_id}/ledger`}>{o.person}</Link>
                    <span className="muted small"> {many ? `${o.entity_name}, ` : ""}{t("paid {a}, repaid {b}", { a: money(o.paid), b: money(o.repaid) })}</span></span>
                  <span className="when fig">{money(o.balance)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="filed-title">
          <div className="panel__head"><h2 id="filed-title">{t("Filed with IRD")}</h2></div>
          {timeline.filed.length === 0 ? <p className="muted small">{t("Returns you file appear here with their confirmation numbers.")}</p> : (
            <ul className="due-list">
              {timeline.filed.slice(0, 5).map((f) => (
                <li key={f.id}>
                  <span><Link className="row-link" href={`/app/e/${f.entity_id}/returns/${f.id}`}>{f.tax_type} {t.period(f.start_date, f.end_date)}</Link>
                    <span className="muted small"> {many ? `${f.entity_name}, ` : ""}{f.confirmation_no ? t("Confirmation {no}", { no: f.confirmation_no }) : t(STATUS_LABEL[f.status])}</span></span>
                  <span className="when">{f.figures ? <><span className="fig">{money(Math.abs(f.figures.box15))}</span><br /><span className="muted small">{f.figures.box15 < 0 ? t("refund") : t("to pay")}</span></> : null}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel panel--flush" aria-labelledby="ent-title">
        <div className="panel__head"><h2 id="ent-title">{t("Entities")}</h2></div>
        {rows.length === 0 ? (
          <Empty title={t("Add the first company or person you file for")}
            action={<Link href="/app/entities/new" className="btn btn--ink"><Plus size={16} aria-hidden />{t("Add an entity")}</Link>}>
            {t("Each entity has its own IRD number, inbox and returns. Add a company and the shareholder who runs it, and switch between them from the menu.")}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th scope="col">{t("Name")}</th><th scope="col">{t("Next return")}</th><th scope="col">{t("Status")}</th><th scope="col">{t("Due")}</th><th scope="col" className="num">{t("To pay or refund")}</th><th scope="col">{t("Needs")}</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.entity.id}>
                    <td>
                      <Link className="row-link" href={`/app/e/${r.entity.id}`}>{r.entity.name}</Link>
                      <div className="muted small">{t(KIND_LABEL[r.entity.kind])}{r.entity.ird_number ? `, IRD ${r.entity.ird_number}` : ""}</div>
                    </td>
                    <td>{r.filing ? <><div>{r.filing.tax_type}</div><div className="muted small">{t.period(r.filing.start_date, r.filing.end_date)}</div></> : <span className="muted">{r.entity.gst_registered ? t("Nothing open") : t("Not GST registered")}</span>}</td>
                    <td>{r.filing ? <StatusBadge status={r.filing.status} /> : null}</td>
                    <td>{r.filing ? <><div>{t.date(r.filing.due_date)}</div><div className={r.dueInDays !== null && r.dueInDays < 0 ? "small" : "muted small"}>{t.due(r.filing.due_date)}</div></> : null}</td>
                    <td className="num">{r.figures && r.figures.lines ? <>{money(Math.abs(r.figures.box15))}<div className="muted small">{r.figures.box15 < 0 ? t("refund") : t("to pay")}</div></> : <span className="muted">{t("None yet")}</span>}</td>
                    <td className="small">
                      {[r.inbox ? t("{n} to sort", { n: r.inbox }) : "", r.unsorted ? t("{n} unclassified", { n: r.unsorted }) : "", r.questions ? t.n(r.questions, "{n} question", "{n} questions") : ""].filter(Boolean).join(", ") || <span className="muted">{t("Nothing")}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="agent-title">
        <div className="panel__head">
          <h2 id="agent-title">{t("Agent work")}</h2>
          <span className="muted small">{mailboxes.length ? (checked ? t("Mailboxes searched up to {date}", { date: t.date(checked) }) : t("Mailboxes not searched yet")) : <Link href="/app/mailboxes">{t("List a mailbox")}</Link>}</span>
        </div>
        {agentWork.length === 0 ? <p className="muted small">{t("Nothing from agents yet. Connect one under Connect an agent.")}</p> : (
          <ol className="timeline">
            {agentWork.map((a) => (
              <li key={a.id}>
                <time dateTime={new Date(a.created_at).toISOString()}>{t.dateTime(a.created_at)}</time>
                <span><strong>{a.actor_label}</strong> {t(actionText(a.action))}{a.target && !/^[0-9a-f-]{36}$/.test(a.target) ? `: ${a.target}` : ""}{many && a.entity_name ? <span className="muted"> ({a.entity_name})</span> : null}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

import type { CSSProperties } from "react";
import { money } from "@/lib/format";
import type { T } from "@/lib/i18n/core";
import type { PeriodPoint } from "@/lib/services/dashboard";

// Server-rendered charts: plain HTML marks sized with custom properties, a hover and focus tooltip
// on every mark, a legend when there is more than one kind of mark, and a table view underneath.

const pct = (n: number) => `${Math.max(0, Math.min(100, n)).toFixed(2)}%`;
const short = (n: number) => {
  const a = Math.abs(n);
  const s = a >= 10000 ? `${Math.round(a / 1000)}k` : a >= 1000 ? `${(a / 1000).toFixed(1)}k` : `${Math.round(a)}`;
  return `$${s}`;
};

/** GST per period: refunds hang below the zero line, payments stand above it. Open periods are hatched. */
export function PeriodChart({ points, t, caption }: { points: PeriodPoint[]; t: T; caption: string }) {
  if (points.length === 0) return <p className="muted small">{t("No GST returns worked out yet. Bars appear once a return has figures.")}</p>;
  const up = Math.max(0, ...points.map((p) => p.box15));
  const down = Math.max(0, ...points.map((p) => -p.box15));
  const span = up + down || 1;
  const zero = (up / span) * 100;
  const last = points[points.length - 1];
  const hasOpen = points.some((p) => !p.filed);
  const hasPay = points.some((p) => p.box15 > 0);
  const hasRefund = points.some((p) => p.box15 < 0);
  return (
    <figure className="viz">
      <ul className="viz-legend" aria-hidden="true">
        {hasRefund ? <li><i className="key key--refund" />{t("Refund")}</li> : null}
        {hasPay ? <li><i className="key key--pay" />{t("To pay")}</li> : null}
        {hasOpen ? <li><i className="key key--open" />{t("Not filed yet")}</li> : null}
      </ul>
      <ol className="cols cols--diverge" style={{ "--zero": pct(zero) } as CSSProperties} aria-label={caption}>
        {points.map((p) => {
          const h = (Math.abs(p.box15) / span) * 100;
          const kind = p.box15 < 0 ? t("Refund") : t("To pay");
          const label = `${t.period(p.start, p.end)}: ${kind} ${money(Math.abs(p.box15))}, ${p.filed ? t("filed") : t("not filed yet")}`;
          return (
            <li key={p.end} className="col" tabIndex={0} aria-label={label}>
              <span className={`bar ${p.box15 < 0 ? "bar--refund" : "bar--pay"}${p.filed ? "" : " bar--open"}`}
                style={{ "--h": pct(h) } as CSSProperties} />
              {p === last ? <span className={`col__val ${p.box15 < 0 ? "col__val--below" : ""}`} style={{ "--h": pct(h) } as CSSProperties}>{short(p.box15)}</span> : null}
              <span className="col__x">{t.month(p.end)}</span>
              <span className="tip" role="presentation">
                <strong>{t.period(p.start, p.end)}</strong>
                <span>{kind} {money(Math.abs(p.box15))}</span>
                <span>{p.filed ? t("Filed with IRD") : t("Not filed yet")}</span>
                {p.entities.length > 1 ? <span>{p.entities.join(", ")}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="visually-hidden">{caption}</figcaption>
      <details className="disclose">
        <summary>{t("Show as a table")}</summary>
        <table className="table table--compact">
          <thead><tr><th scope="col">{t("Period")}</th><th scope="col">{t("Status")}</th><th scope="col" className="num">{t("Refund or to pay")}</th></tr></thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.end}>
                <td>{t.period(p.start, p.end)}</td>
                <td>{p.filed ? t("Filed with IRD") : t("Not filed yet")}</td>
                <td className="num">{p.box15 < 0 ? `${t("Refund")} ${money(-p.box15)}` : `${t("To pay")} ${money(p.box15)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Business spending per month of the tax year, one series. */
export function MonthChart({ rows, from, t, caption }: { rows: { month: string; total: number; gst: number }[]; from: string; t: T; caption: string }) {
  const months: { month: string; total: number; gst: number }[] = [];
  const [y0, m0] = from.split("-").map(Number);
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const y = y0 + Math.floor((m0 - 1 + i) / 12);
    const m = ((m0 - 1 + i) % 12) + 1;
    const key = `${y}-${String(m).padStart(2, "0")}-01`;
    if (new Date(`${key}T00:00:00Z`) > now) break;
    months.push(rows.find((r) => r.month === key) ?? { month: key, total: 0, gst: 0 });
  }
  const max = Math.max(1, ...months.map((m) => m.total));
  const peak = months.reduce((a, b) => (b.total > a.total ? b : a), months[0]);
  if (!rows.length) return <p className="muted small">{t("No business costs recorded this tax year yet.")}</p>;
  return (
    <figure className="viz">
      <ol className="cols" aria-label={caption}>
        {months.map((m) => {
          const h = (m.total / max) * 100;
          return (
            <li key={m.month} className="col" tabIndex={0} aria-label={`${t.month(m.month, true)}: ${money(m.total)}, ${t("GST claimable")} ${money(m.gst)}`}>
              <span className="bar bar--one" style={{ "--h": pct(h) } as CSSProperties} />
              {m === peak && m.total > 0 ? <span className="col__val" style={{ "--h": pct(h) } as CSSProperties}>{short(m.total)}</span> : null}
              <span className="col__x">{t.month(m.month)}</span>
              <span className="tip" role="presentation">
                <strong>{t.month(m.month, true)}</strong>
                <span>{t("Spent")} {money(m.total)}</span>
                <span>{t("GST claimable")} {money(m.gst)}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="visually-hidden">{caption}</figcaption>
      <details className="disclose">
        <summary>{t("Show as a table")}</summary>
        <table className="table table--compact">
          <thead><tr><th scope="col">{t("Month")}</th><th scope="col" className="num">{t("Spent")}</th><th scope="col" className="num">{t("GST claimable")}</th></tr></thead>
          <tbody>{months.map((m) => <tr key={m.month}><td>{t.month(m.month, true)}</td><td className="num">{money(m.total)}</td><td className="num">{money(m.gst)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Ranked amounts as horizontal bars; the label and value are text, the bar only shows size. */
export function BarList({ rows, label }: { rows: { key: string; label: string; value: number; sub?: string }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ul className="barlist" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key}>
          <span className="barlist__label">{r.label}{r.sub ? <span className="muted small">{r.sub}</span> : null}</span>
          <span className="barlist__val fig">{money(r.value)}</span>
          <span className="barlist__track" aria-hidden="true"><span className="barlist__bar" style={{ "--w": pct((Math.abs(r.value) / max) * 100) } as CSSProperties} /></span>
        </li>
      ))}
    </ul>
  );
}

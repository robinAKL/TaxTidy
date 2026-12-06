// Translation core, shared by server and client code. Strings are keyed by their English text:
// t("Due {date}", { date }) looks the English up in the Chinese dictionary and falls back to English.
import { daysUntil } from "../tax-core/periods";

export type Locale = "en" | "zh";
export const LANG_COOKIE = "tt_lang";
export type Dict = Record<string, string>;
export type Vars = Record<string, string | number>;

export const htmlLang = (l: Locale) => (l === "zh" ? "zh-CN" : "en-NZ");
export const toLocale = (v: string | null | undefined): Locale => (v === "zh" ? "zh" : "en");

function fill(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

const fmt = {
  en: {
    d: new Intl.DateTimeFormat("en-NZ", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
    dt: new Intl.DateTimeFormat("en-NZ", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Pacific/Auckland" }),
    m: new Intl.DateTimeFormat("en-NZ", { month: "short", timeZone: "UTC" }),
    my: new Intl.DateTimeFormat("en-NZ", { month: "short", year: "numeric", timeZone: "UTC" }),
  },
  zh: {
    d: new Intl.DateTimeFormat("zh-CN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
    dt: new Intl.DateTimeFormat("zh-CN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Pacific/Auckland" }),
    m: new Intl.DateTimeFormat("zh-CN", { month: "short", timeZone: "UTC" }),
    my: new Intl.DateTimeFormat("zh-CN", { month: "short", year: "numeric", timeZone: "UTC" }),
  },
};

const asDate = (iso: string | Date) => (iso instanceof Date ? iso : new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso));

export function makeT(locale: Locale, dict: Dict) {
  const t = (s: string, vars?: Vars) => fill(locale === "zh" ? dict[s] ?? s : s, vars);
  const f = fmt[locale];
  /** Plural: picks the English form for n, then translates it. Both forms use {n}. */
  const plural = (n: number, one: string, other: string, vars?: Vars) => t(n === 1 ? one : other, { n, ...vars });
  return Object.assign(t, {
    locale,
    n: plural,
    date: (iso: string | null | undefined) => {
      if (!iso) return "";
      const v = asDate(iso);
      return Number.isNaN(v.getTime()) ? iso : f.d.format(v);
    },
    dateTime: (iso: string | Date | null | undefined) => {
      if (!iso) return "";
      const v = asDate(iso);
      return Number.isNaN(v.getTime()) ? String(iso) : f.dt.format(v);
    },
    month: (iso: string, withYear = false) => (withYear ? f.my : f.m).format(asDate(iso)),
    period: (start: string, end: string) => t("{start} to {end}", { start: f.d.format(asDate(start)), end: f.d.format(asDate(end)) }),
    due: (iso: string) => {
      const n = daysUntil(iso);
      if (n === 0) return t("Due today");
      if (n === 1) return t("Due tomorrow");
      if (n > 1) return t("Due in {n} days", { n });
      return plural(-n, "{n} day overdue", "{n} days overdue");
    },
  });
}

export type T = ReturnType<typeof makeT>;

/** Return blockers come from the filings service as English sentences with a count; rebuild them in the reader's language. */
export function blockerText(t: T, b: string) {
  let m = b.match(/^(\d+) transactions? (?:is|are) not sorted yet\.$/);
  if (m) return t.n(Number(m[1]), "{n} transaction is not sorted yet.", "{n} transactions are not sorted yet.");
  m = b.match(/^(\d+) open questions? to answer first\.$/);
  if (m) return t.n(Number(m[1]), "{n} open question to answer first.", "{n} open questions to answer first.");
  return t(b);
}

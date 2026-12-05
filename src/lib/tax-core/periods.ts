// GST period dates. Dates are ISO strings (YYYY-MM-DD), computed in UTC so no timezone drift.
export type GstFrequency = "monthly" | "two_monthly" | "six_monthly";

const months: Record<GstFrequency, number> = { monthly: 1, two_monthly: 2, six_monthly: 6 };

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** IRD due date for a GST period ending on `end`: the 28th of the next month, except
 *  periods ending in November (15 January) and March (7 May). */
export function gstDueDate(end: string): string {
  const [y, m] = end.split("-").map(Number);
  if (m === 11) return iso(y + 1, 1, 15);
  if (m === 3) return iso(y, 5, 7);
  const nm = m === 12 ? 1 : m + 1;
  return iso(m === 12 ? y + 1 : y, nm, 28);
}

/** The period containing `date`, given the frequency and one month that ends a period. */
export function gstPeriodFor(date: string, freq: GstFrequency, endMonth: number) {
  const n = months[freq];
  const [y, m] = date.split("-").map(Number);
  // find the first period end month >= m that is in the cycle
  let em = m, ey = y;
  while (((em - endMonth) % n + n) % n !== 0) {
    em++;
    if (em > 12) { em = 1; ey++; }
  }
  let sm = em - n + 1, sy = ey;
  while (sm < 1) { sm += 12; sy--; }
  const start = iso(sy, sm, 1);
  const end = iso(ey, em, lastDay(ey, em));
  return { start, end, due: gstDueDate(end) };
}

/** The period before the one containing `date`. */
export function previousGstPeriod(date: string, freq: GstFrequency, endMonth: number) {
  const cur = gstPeriodFor(date, freq, endMonth);
  const d = new Date(cur.start + "T00:00:00Z");
  d.setUTCDate(0);
  return gstPeriodFor(d.toISOString().slice(0, 10), freq, endMonth);
}

export function todayNz(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Auckland" }).format(new Date());
}

export function daysUntil(dateIso: string, from = todayNz()): number {
  return Math.round((Date.parse(dateIso + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);
}

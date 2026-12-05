export const toCents = (n: number | string | null | undefined): number => Math.round(Number(n ?? 0) * 100);
export const fromCents = (c: number): number => Math.round(c) / 100;

const nzd = new Intl.NumberFormat("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function money(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  const s = nzd.format(Math.abs(v));
  return v < 0 ? `-$${s}` : `$${s}`;
}

/** GST content of a GST-inclusive amount (15%): 3/23. */
export function gstFromInclusive(inclusive: number): number {
  return fromCents(Math.round((toCents(inclusive) * 3) / 23));
}

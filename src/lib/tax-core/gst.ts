import { fromCents, toCents } from "./money";

export type GstClass =
  | "unclassified"
  | "claimable"
  | "offshore_no_gst"
  | "zero_rated"
  | "exempt"
  | "personal"
  | "not_this_entity"
  | "capital";

export const GST_CLASSES: { value: GstClass; label: string; hint: string }[] = [
  { value: "unclassified", label: "Not sorted yet", hint: "Waiting for a decision" },
  { value: "claimable", label: "GST claimable", hint: "NZ tax invoice, used for the business" },
  { value: "offshore_no_gst", label: "Overseas, no GST", hint: "No NZ GST to claim; still an expense" },
  { value: "zero_rated", label: "Zero-rated", hint: "Exports and other 0% supplies" },
  { value: "exempt", label: "Exempt", hint: "Financial services, residential rent" },
  { value: "capital", label: "Capital item", hint: "An asset; GST claimable, depreciated for income tax" },
  { value: "personal", label: "Personal", hint: "Not a business cost" },
  { value: "not_this_entity", label: "Another entity", hint: "Belongs to a different IRD number" },
];

export const classLabel = (c: string) => GST_CLASSES.find((x) => x.value === c)?.label ?? c;

export interface GstLine {
  direction: "purchase" | "sale";
  amount_nzd: number;
  gst_class: GstClass;
  private_pct?: number;
}

export interface GstAdjustments {
  debit?: number; // Box 9
  credit?: number; // Box 13
}

export interface GstFigures {
  box5: number; box6: number; box7: number; box8: number; box9: number; box10: number;
  box11: number; box12: number; box13: number; box14: number; box15: number;
  lines: number;
}

/** GST101A return, all amounts GST-inclusive in NZD. Box 15 positive = to pay, negative = refund. */
export function computeGstReturn(lines: GstLine[], adj: GstAdjustments = {}): GstFigures {
  let sales = 0, zero = 0, purchases = 0, n = 0;
  for (const l of lines) {
    const c = toCents(l.amount_nzd);
    if (l.direction === "sale") {
      if (l.gst_class === "claimable" || l.gst_class === "capital") { sales += c; n++; }
      else if (l.gst_class === "zero_rated") { sales += c; zero += c; n++; }
    } else if (l.gst_class === "claimable" || l.gst_class === "capital") {
      const business = 1 - Number(l.private_pct ?? 0) / 100;
      purchases += Math.round(c * business);
      n++;
    }
  }
  const box7 = sales - zero;
  const box8 = Math.round((box7 * 3) / 23);
  const box9 = toCents(adj.debit);
  const box10 = box8 + box9;
  const box12 = Math.round((purchases * 3) / 23);
  const box13 = toCents(adj.credit);
  const box14 = box12 + box13;
  const box15 = box10 - box14;
  return {
    box5: fromCents(sales), box6: fromCents(zero), box7: fromCents(box7), box8: fromCents(box8),
    box9: fromCents(box9), box10: fromCents(box10), box11: fromCents(purchases), box12: fromCents(box12),
    box13: fromCents(box13), box14: fromCents(box14), box15: fromCents(box15), lines: n,
  };
}

export const GST_BOXES: { key: keyof GstFigures; label: string }[] = [
  { key: "box5", label: "Total sales and income (incl. GST)" },
  { key: "box6", label: "Zero-rated supplies" },
  { key: "box7", label: "Box 5 minus Box 6" },
  { key: "box8", label: "GST on sales (Box 7 x 3/23)" },
  { key: "box9", label: "Debit adjustments" },
  { key: "box10", label: "Total GST collected" },
  { key: "box11", label: "Total purchases and expenses (incl. GST)" },
  { key: "box12", label: "GST on purchases (Box 11 x 3/23)" },
  { key: "box13", label: "Credit adjustments" },
  { key: "box14", label: "Total GST credit" },
  { key: "box15", label: "Difference: to pay, or refund if negative" },
];

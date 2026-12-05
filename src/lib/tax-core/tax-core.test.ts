import { describe, expect, it } from "vitest";
import { isValidIrd, formatIrd } from "./ird";
import { computeGstReturn } from "./gst";
import { gstDueDate, gstPeriodFor, previousGstPeriod } from "./periods";
import { gstFromInclusive } from "./money";

describe("IRD numbers", () => {
  it("accepts IRD's published valid examples", () => {
    for (const n of ["49091850", "35901981", "49098576", "136410132"]) expect(isValidIrd(n)).toBe(true);
  });
  it("rejects IRD's published invalid examples", () => {
    for (const n of ["136410133", "9125568", "12345678"]) expect(isValidIrd(n)).toBe(false);
  });
  it("formats with dashes", () => expect(formatIrd("49091850")).toBe("049-091-850"));
});

describe("GST return", () => {
  it("computes a purchases-only refund (3/23 of Box 11)", () => {
    const f = computeGstReturn([
      { direction: "purchase", amount_nzd: 4936.33, gst_class: "claimable" },
      { direction: "purchase", amount_nzd: 106.31, gst_class: "offshore_no_gst" },
      { direction: "purchase", amount_nzd: 25.36, gst_class: "personal" },
    ]);
    expect(f.box11).toBe(4936.33);
    expect(f.box12).toBe(643.87);
    expect(f.box15).toBe(-643.87);
    expect(f.lines).toBe(1);
  });
  it("handles sales, zero-rated sales and adjustments", () => {
    const f = computeGstReturn(
      [
        { direction: "sale", amount_nzd: 2300, gst_class: "claimable" },
        { direction: "sale", amount_nzd: 1000, gst_class: "zero_rated" },
        { direction: "purchase", amount_nzd: 1150, gst_class: "claimable" },
      ],
      { debit: 10, credit: 5 },
    );
    expect(f.box5).toBe(3300);
    expect(f.box7).toBe(2300);
    expect(f.box8).toBe(300);
    expect(f.box10).toBe(310);
    expect(f.box12).toBe(150);
    expect(f.box14).toBe(155);
    expect(f.box15).toBe(155);
  });
  it("excludes the private share of a mixed-use purchase", () => {
    const f = computeGstReturn([{ direction: "purchase", amount_nzd: 1000, gst_class: "claimable", private_pct: 20 }]);
    expect(f.box11).toBe(800);
  });
  it("gst from inclusive", () => expect(gstFromInclusive(560.05)).toBe(73.05));
});

describe("GST periods", () => {
  it("due dates follow IRD's calendar", () => {
    expect(gstDueDate("2026-09-30")).toBe("2026-10-28");
    expect(gstDueDate("2026-11-30")).toBe("2027-01-15");
    expect(gstDueDate("2027-03-31")).toBe("2027-05-07");
    expect(gstDueDate("2026-12-31")).toBe("2027-01-28");
  });
  it("finds two-monthly periods ending in odd months", () => {
    expect(gstPeriodFor("2026-10-17", "two_monthly", 11)).toEqual({ start: "2026-10-01", end: "2026-11-30", due: "2027-01-15" });
    expect(gstPeriodFor("2027-01-05", "two_monthly", 11)).toEqual({ start: "2026-12-01", end: "2027-01-31", due: "2027-02-28" });
    expect(previousGstPeriod("2026-12-05", "two_monthly", 11).start).toBe("2026-10-01");
  });
  it("six-monthly and monthly", () => {
    expect(gstPeriodFor("2026-05-10", "six_monthly", 3)).toMatchObject({ start: "2026-04-01", end: "2026-09-30" });
    expect(gstPeriodFor("2026-02-10", "monthly", 1)).toMatchObject({ start: "2026-02-01", end: "2026-02-28" });
  });
});

import { describe, expect, it } from "vitest";
import source from "../data/filings.json";
import { buildCompanyData as build } from "../src/lib/filings";
import { financialYearOf, parseFiledDate } from "../src/lib/filings/dates";
import { toRupees } from "../src/lib/filings/units";
import { accounts, dataset, event } from "./helpers";

const MAX = Number.MAX_SAFE_INTEGER;
const loan = (id: string, form: string, lender: string, filed = "2020-01-01") =>
  event(id, form, filed, { lender, amount_inr: 5 });
const codes = (r: ReturnType<typeof build>) => r.issues.map((i) => i.code);

describe("dates", () => {
  it.each(["0001-01-01", "0050-06-15", "0099-12-31"])("keeps year of %s", (d) => expect(parseFiledDate(d).iso).toBe(d));
  it("handles low years in DD/MM/YYYY and financial years", () => {
    expect(parseFiledDate("15/06/0050").iso).toBe("0050-06-15");
    expect(financialYearOf("0050-06-15")).toBe("0050-51");
  });
  it.each(["0000-01-01", "2019-02-29", "31/04/2020", "2020-00-10", "2020-01-00"])("rejects %s", (d) =>
    expect(() => parseFiledDate(d)).toThrow());
  it("accepts a real leap day", () => expect(parseFiledDate("29/02/2020").iso).toBe("2020-02-29"));
});

describe("safe rupee amounts", () => {
  it("accepts the boundary in both signs", () => {
    expect(toRupees(MAX, "rupees")).toBe(MAX);
    expect(toRupees(-MAX, "rupees")).toBe(-MAX);
    expect(toRupees(90071992547.40991, "lakhs")).toBeLessThanOrEqual(MAX);
  });
  it.each([[MAX + 1, "rupees"], [1e10, "crores"], [-1e11, "lakhs"], [Infinity, "rupees"]] as const)(
    "rejects %s %s", (v, u) => expect(() => toRupees(v, u)).toThrow(RangeError));
  it.each([[1.5, "rupees"], [0.000001, "lakhs"], [1.23456789, "crores"]] as const)(
    "will not round %s %s", (v, u) => expect(() => toRupees(v, u)).toThrow(RangeError));
  it("keeps ordinary decimals exact", () => {
    expect([toRupees(8.91, "lakhs"), toRupees(1124.6, "lakhs"), toRupees(0, "crores")]).toEqual([891000, 112460000, 0]);
  });
  it("rejects unsafe whole-rupee fields", () => {
    expect(() => build(dataset(event("1", "Loan repaid", "2020-01-01", { lender: "L", amount_inr: MAX + 1 })))).toThrow();
  });
  it("rejects a difference that leaves the safe range", () => {
    expect(() => build(dataset(
      accounts("A", "2019-20", 1, { unit: "rupees", profit: -MAX }),
      accounts("B", "2020-21", 1, { unit: "rupees", profit: MAX }),
    ))).toThrow(RangeError);
  });
});

describe("unmatched and ambiguous loans", () => {
  it("raises an issue for a lone repayment without claiming an outcome", () => {
    const r = build(dataset(loan("1", "Loan repaid", "A|B")));
    expect(r.loans[0]).toMatchObject({ status: "unresolved", relationship: "unmatched", amount: 5, lender: "A|B" });
    expect(codes(r)).toEqual(["loan-repayment-unmatched"]);
    expect(r.issues[0]!.message).not.toMatch(/outstanding|successfully/i);
  });
  it("reports a lone registration as having no repayment in the data", () => {
    const r = build(dataset(loan("1", "Loan registered", "L")));
    expect(r.loans[0]).toMatchObject({ status: "no-repayment-in-data", relationship: "unmatched" });
    expect(r.issues).toEqual([]);
  });
  it("picks neither of two registrations for one repayment", () => {
    const r = build(dataset(loan("1", "Loan registered", "L"), loan("2", "Loan registered", "L"), loan("3", "Loan repaid", "L")));
    expect(r.loans[0]).toMatchObject({ status: "unresolved", relationship: "ambiguous" });
    expect(r.loans[0]!.filings).toHaveLength(3);
    expect(codes(r)).toEqual(["loan-ambiguous"]);
  });
  it("labels the original pair as inferred and suspected", () => {
    const r = build(source);
    expect(r.loans[0]).toMatchObject({ relationship: "inferred", matchBasis: "lender-and-amount", status: "unresolved" });
    expect(r.issues.find((i) => i.code === "loan-chronology")!.certainty).toBe("suspected");
  });
});

describe("lender names", () => {
  it("ignores case and spacing but keeps the names as filed", () => {
    const r = build(dataset(loan("1", "Loan registered", "Sample Bank"), loan("2", "Loan repaid", "  sample   BANK ", "2021-01-01")));
    expect(r.loans).toHaveLength(1);
    expect(r.loans[0]!.lenderNamesAsFiled).toEqual(["Sample Bank", "  sample   BANK "]);
    expect(r.records[1]!.raw).toMatchObject({ lender: "  sample   BANK " });
  });
  it("does not merge different names", () => {
    expect(build(dataset(loan("1", "Loan registered", "Sample Bank"), loan("2", "Loan repaid", "Sample Bank Ltd"))).loans).toHaveLength(2);
  });
  it("never matches blank names to each other", () => {
    const r = build(dataset(loan("1", "Loan registered", ""), loan("2", "Loan repaid", "   ")));
    expect(r.loans.map((l) => l.status)).toEqual(["unresolved", "unresolved"]);
    expect(codes(r)).toEqual(["loan-lender-missing", "loan-lender-missing"]);
  });
  it.each([undefined, null])("rejects a %s lender", (lender) => {
    expect(() => build(dataset(event("1", "Loan repaid", "2020-01-01", { lender, amount_inr: 5 })))).toThrow();
  });
});

describe("immutability", () => {
  it("leaves the input alone when the result is changed", () => {
    const input = structuredClone(source);
    const snapshot = JSON.stringify(input);
    const r = build(input);
    for (const x of [...r.records, ...r.filings]) {
      Object.assign(x.raw, { filed: "changed", revenue: -1 });
      if (x.raw.form === "Incorporation") x.raw.directors.push("changed");
    }
    r.loans[0]!.filings.length = 0;
    expect(JSON.stringify(input)).toBe(snapshot);
  });
  it("keeps raw records apart from derived filings", () => {
    const r = build(source);
    for (const f of r.filings) Object.assign(f.raw, { id: "changed" });
    expect(r.records.map((x) => x.raw)).toEqual(source.filings);
  });
});

describe("financial edge cases", () => {
  const series = (...revenues: number[]) => build(dataset(...revenues.map((v, i) => accounts(`A${i}`, `${2015 + i}-${16 + i}`, v))));
  it.each([[20, 300, 320], [10, 250, 260], [500, 40, 45]])("does not flag large real moves %s, %s, %s", (...v) =>
    expect(codes(series(...v))).not.toContain("suspect-unit"));
  it("cannot tell a real 100x jump and back from a unit error", () => {
    expect(codes(series(10, 1000, 12))).toContain("suspect-unit");
  });
  it("keeps consecutive missing years", () => {
    const r = build(dataset(accounts("A", "2015-16", 10), accounts("B", "2019-20", 20)));
    expect(r.series.map((s) => s.status)).toEqual(["reported", "missing", "missing", "missing", "reported"]);
    expect(r.changes[0]!.yearsSpanned).toBe(4);
  });
  it("gives rupee change but no percentage across loss and profit", () => {
    const r = build(dataset(
      accounts("A", "2018-19", 10, { profit: -2 }), accounts("B", "2019-20", 10, { profit: 3 }),
      accounts("C", "2020-21", 10, { profit: -1 }),
    ));
    expect(r.changes.map((c) => [c.profitChange, c.profitChangePct])).toEqual([[500000, null], [-400000, null]]);
  });
  it("names each superseded version's role", () => {
    const r = build(dataset(
      accounts("O", "2019-20", 10),
      accounts("R1", "2019-20", 11, { note: "Revised", filed: "2021-01-01" }),
      accounts("R2", "2019-20", 12, { note: "Revised", filed: "2021-02-01" }),
    ));
    expect(r.revisions.map((d) => [d.supersededId, d.supersededRole, d.selectedId])).toEqual([
      ["O", "original", "R2"], ["R1", "earlier-revision", "R2"],
    ]);
  });
});

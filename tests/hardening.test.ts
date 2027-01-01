import { describe, expect, it } from "vitest";
import { buildCompanyData as build } from "../src/lib/filings";
import { accounts, dataset, event } from "./helpers";

const rev = (id: string, revenue: number, filed: string) =>
  accounts(id, "2019-20", revenue, { note: "Revised", filed });

describe("multiple revisions", () => {
  it("picks the later of two revisions when there is no original", () => {
    const r = build(dataset(rev("R2", 12, "2021-02-01"), rev("R1", 11, "2021-01-01")));
    expect(r.years[0]!.headline!.raw.id).toBe("R2");
    expect(r.years[0]!.status).toBe("revision-without-original");
    expect(r.years[0]!.superseded.map((f) => f.raw.id)).toEqual(["R1"]);
  });
  it("lets the latest revision win whatever the row order", () => {
    const r = build(dataset(rev("R2", 13, "2021-03-01"), accounts("O", "2019-20", 10), rev("R1", 11, "2021-01-01")));
    expect(r.years[0]!.headline!.raw.id).toBe("R2");
    expect(r.series[0]!.sourceId).toBe("R2");
    expect(r.revisions.map((d) => d.supersededId).sort()).toEqual(["O", "R1"]);
    expect(r.issues.find((i) => i.code === "revision")!.message).toContain("all versions");
  });
  it("will not choose between two revisions filed the same day", () => {
    const r = build(dataset(rev("R1", 11, "2021-01-01"), rev("R2", 12, "2021-01-01")));
    expect(r.years[0]!.headline).toBeNull();
  });
});

describe("revision with a conflicting filing ID", () => {
  it.each([
    ["original", [accounts("X", "2019-20", 10), rev("X", 11, "2021-01-01")]],
    ["another revision", [accounts("O", "2019-20", 10), rev("X", 11, "2021-01-01"), rev("X", 12, "2021-02-01")]],
  ])("shares an ID with the %s: no headline", (_, rows) => {
    const r = build(dataset(...rows));
    expect(r.years[0]!.status).toBe("conflict");
    expect(r.series[0]!.comparable).toBeNull();
    expect(r.issues.map((i) => i.code)).toContain("id-conflict");
    expect(r.filings).toHaveLength(rows.length);
  });
});

describe("suspected units", () => {
  const middle = (revenue: number, unit: string) =>
    build(dataset(accounts("A", "2017-18", 600), accounts("B", "2018-19", revenue, { unit }), accounts("C", "2019-20", 700)));

  it("offers lakhs when a crores figure looks 100x too large", () => {
    const r = middle(650, "crores");
    const y = r.series[1]!;
    expect(y.unitCheck!.detectedFactor).toBe(0.01);
    expect(y.hypothesis).toMatchObject({ assumedUnit: "lakhs", revenue: 65_000_000, label: "Unverified hypothesis" });
    expect(y.asFiled).toMatchObject({ revenue: 650, unit: "crores" });
    expect(y.comparable).toBeNull();
    expect(r.changes.map((c) => c.toFy)).toEqual(["2019-20"]);
  });
  it.each([
    [65000, "lakhs", 0.01],
    [6.5, "crores", null],
    [6.5e9, "rupees", 0.01],
    [650000, "rupees", 100],
  ] as const)("%s %s", (revenue, unit, factor) => {
    const y = middle(revenue, unit).series[1]!;
    if (factor === null) {
      // 6.5 crores is 650 lakhs: consistent, so nothing is flagged.
      expect(y.status).toBe("reported");
      expect(y.unitCheck).toBeNull();
      return;
    }
    expect(y.unitCheck!.detectedFactor).toBe(factor);
    expect(y.unitCheck!.explanation).toContain("No safe alternative interpretation");
    expect(y.hypothesis).toBeNull();
    expect(y.comparable).toBeNull();
  });
  it("is medium severity and only suspected", () => {
    expect(middle(9, "lakhs").issues.find((i) => i.code === "suspect-unit"))
      .toMatchObject({ severity: "medium", certainty: "suspected" });
  });
});

describe("two separate loans, same lender and amount", () => {
  const loan = (id: string, form: string, filed: string) => event(id, form, filed, { lender: "L", amount_inr: 5 });
  it("keeps all four records and does not pair them", () => {
    const r = build(dataset(
      loan("1", "Loan registered", "2018-01-01"), loan("2", "Loan repaid", "2019-01-01"),
      loan("3", "Loan registered", "2020-01-01"), loan("4", "Loan repaid", "2021-01-01"),
    ));
    expect(r.loans).toHaveLength(1);
    expect(r.loans[0]).toMatchObject({ status: "unresolved", ambiguous: true });
    expect(r.loans[0]!.filings).toHaveLength(4);
    expect(r.issues.map((i) => i.code)).toEqual(["loan-ambiguous"]);
  });
});

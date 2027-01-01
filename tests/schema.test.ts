import { describe, expect, it } from "vitest";
import { buildCompanyData } from "../src/lib/filings";
import { accounts, dataset } from "./helpers";

describe("validation", () => {
  it.each([
    ["unknown form", { form: "Merger" }],
    ["unknown unit", { unit: "millions" }],
    ["unknown field", { auditor: "x" }],
    ["missing revenue", { revenue: undefined }],
    ["null profit", { profit: null }],
    ["text number", { revenue: "12" }],
    ["negative revenue", { revenue: -1 }],
    ["impossible year", { financial_year: "2019-21" }],
  ])("rejects %s", (_, patch) => {
    expect(() => buildCompanyData(dataset(accounts("A", "2019-20", 10, patch)))).toThrow();
  });
  it("handles an empty filing list", () => {
    const r = buildCompanyData(dataset());
    expect([r.series, r.issues, r.timeline]).toEqual([[], [], []]);
  });
  it("gives no margin on zero revenue", () => {
    expect(buildCompanyData(dataset(accounts("A", "2019-20", 0))).series[0]!.reported!.marginPct).toBeNull();
  });
});

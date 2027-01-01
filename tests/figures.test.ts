import { describe, expect, it } from "vitest";
import source from "../data/filings.json";
import { buildCompanyData } from "../src/lib/filings";
import { toLakhs } from "../src/lib/filings/units";

const r = buildCompanyData(source);
const year = (fy: string) => r.series.find((s) => s.fy === fy)!;
const ids = (code: string) => r.issues.filter((i) => i.code === code).flatMap((i) => i.filingIds);
const years = (code: string) => r.issues.filter((i) => i.code === code).map((i) => i.fy);

describe("traceability", () => {
  it("accounts for all 19 rows and 18 IDs", () => {
    expect(r.records).toHaveLength(19);
    expect(r.filings).toHaveLength(18);
    expect(r.filings.flatMap((f) => f.sourceRows).sort((a, b) => a - b)).toEqual([...Array(19).keys()]);
    expect(r.records.map((x) => x.raw)).toEqual(source.filings);
    expect(new Set(r.timeline.map((t) => t.id))).toEqual(new Set(source.filings.map((f) => f.id)));
  });
});

describe("figures (lakhs)", () => {
  it.each([
    ["2016-17", "S1014", 18.4, -3.1, -16.85],
    ["2017-18", "S1042", 96.4, 4.1, 4.25],
    ["2018-19", "S1081", 214.7, 18.2, 8.48],
    ["2019-20", "S1129", 198.3, -22.6, -11.4],
    ["2021-22", "S1171", 412.9, 29.8, 7.22],
    ["2022-23", "S1204", 638, 54, 8.46],
    ["2023-24", "S1239", 8.91, 0.77, 8.64],
    ["2024-25", "S1266", 1124.6, 102.3, 9.1],
  ])("%s", (fy, id, revenue, profit, margin) => {
    const y = year(fy);
    expect([y.sourceId, toLakhs(y.reported!.revenue), toLakhs(y.reported!.profit), y.reported!.marginPct])
      .toEqual([id, revenue, profit, margin]);
  });
  it("leaves FY2020-21 empty, not zero", () => {
    expect(year("2020-21")).toMatchObject({ status: "missing", reported: null, comparable: null, asFiled: null });
  });
  it("keeps FY2023-24 as filed and out of the clean trend", () => {
    const y = year("2023-24");
    expect(y.asFiled).toEqual({ revenue: 8.91, profit: 0.77, unit: "lakhs" });
    expect(y.comparable).toBeNull();
    expect(y.hypothesis).toMatchObject({ label: "Unverified hypothesis", revenue: 89_100_000, profit: 7_700_000 });
  });
  it("calculates comparable changes", () => {
    expect(r.changes.map((c) => [c.toFy, c.yearsSpanned, c.revenueChangePct, toLakhs(c.profitChange), c.profitChangePct])).toEqual([
      ["2017-18", 1, 423.91, 7.2, null],
      ["2018-19", 1, 122.72, 14.1, 343.9],
      ["2019-20", 1, -7.64, -40.8, null],
      ["2021-22", 2, 108.22, 52.4, null],
      ["2022-23", 1, 54.52, 24.2, 81.21],
      ["2024-25", 2, 76.27, 48.3, 89.44],
    ]);
  });
  it("shows the FY2021-22 revision", () => {
    expect(r.revisions).toEqual([{ fy: "2021-22", supersededId: "S1166", supersededRole: "original", selectedId: "S1171",
      revenueChange: 1_000_000, revenueChangePct: 2.48, profitChange: -170_000, profitChangePct: -5.4,
      revenueLessProfitChange: 1_170_000 }]);
  });
  it("names the allotment average correctly", () => {
    expect(r.allotments[0]!.averageRaisedPerAllottedShare).toBe(300);
  });
});

describe("issues and rules", () => {
  it("finds each problem", () => {
    expect(ids("suspect-unit")).toEqual(["S1239"]);
    expect(ids("duplicate-record")).toEqual(["S1081"]);
    expect(ids("non-iso-date")).toEqual(["S1081"]);
    expect(ids("revision")).toEqual(["S1166", "S1171"]);
    expect(ids("loan-chronology")).toEqual(["S1102", "S1190"]);
    expect(years("missing-accounts")).toEqual(["2020-21"]);
    expect(years("missing-annual-return")).toEqual(["2018-19", "2019-20", "2020-21", "2021-22", "2023-24", "2024-25"]);
  });
  it("keeps the loan unresolved", () => expect(r.loans[0]!.status).toBe("unresolved"));
  it("never judges lateness", () => {
    expect(r.records.find((x) => x.raw.id === "S1129")!.filingTimeliness).toBe("Cannot be determined from supplied data");
    expect(r.issues.some((i) => /late/i.test(i.code + i.message))).toBe(false);
  });
  it("labels timeline by filing period", () => {
    expect(r.timeline.find((t) => t.id === "S1129")).toMatchObject({ filedLabel: "Filed during FY2020-21", relatesToFy: "2019-20" });
  });
});

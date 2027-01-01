import { describe, expect, it } from "vitest";
import { buildCompanyData as build } from "../src/lib/filings";
import { accounts, dataset, event } from "./helpers";

const loan = (id: string, form: string, filed: string) => event(id, form, filed, { lender: "L", amount_inr: 5 });

describe("duplicates and revisions", () => {
  it("merges identical rows", () => {
    const r = build(dataset(accounts("A", "2019-20", 10), accounts("A", "2019-20", 10)));
    expect(r.filings).toHaveLength(1);
    expect(r.filings[0]!.sourceRows).toEqual([0, 1]);
  });
  it("keeps same-ID rows that differ, with no headline", () => {
    const r = build(dataset(accounts("A", "2019-20", 10), accounts("A", "2019-20", 11)));
    expect(r.filings).toHaveLength(2);
    expect(r.series[0]!.status).toBe("conflict");
    expect(r.issues.map((i) => i.code)).toContain("id-conflict");
  });
  it("will not choose between unmarked versions", () => {
    expect(build(dataset(accounts("A", "2019-20", 10), accounts("B", "2019-20", 11))).years[0]!.headline).toBeNull();
  });
  it("flags a revision with no original", () => {
    expect(build(dataset(accounts("A", "2019-20", 10, { note: "Revised" }))).years[0]!.status).toBe("revision-without-original");
  });
  it("rejects a 'revision' filed before the original", () => {
    const r = build(dataset(accounts("A", "2019-20", 10), accounts("B", "2019-20", 11, { note: "Revised", filed: "2020-01-01" })));
    expect(r.years[0]!.status).toBe("conflict");
  });
});

describe("loans", () => {
  const status = (...rows: unknown[]) => build(dataset(...rows)).loans[0]!.status;
  it("ordered pair", () => expect(status(loan("1", "Loan registered", "2020-01-01"), loan("2", "Loan repaid", "2021-01-01"))).toBe("repayment-recorded"));
  it("no repayment", () => expect(status(loan("1", "Loan registered", "2020-01-01"))).toBe("no-repayment-in-data"));
  it("no registration", () => expect(status(loan("1", "Loan repaid", "2020-01-01"))).toBe("unresolved"));
  it("two equal loans", () => expect(status(loan("1", "Loan registered", "2020-01-01"), loan("2", "Loan registered", "2020-02-01"))).toBe("unresolved"));
});

describe("suspect units", () => {
  const flagged = (...revenues: number[]) =>
    build(dataset(...revenues.map((v, i) => accounts(`A${i}`, `${2015 + i}-${16 + i}`, v))))
      .series.filter((s) => s.status === "suspect-unit").map((s) => s.fy);
  it("flags a middle outlier only", () => expect(flagged(600, 9, 1100)).toEqual(["2016-17"]));
  it("flags a latest-year outlier", () => expect(flagged(500, 600, 7)).toEqual(["2017-18"]));
  it("ignores ordinary fast growth", () => expect(flagged(18, 96, 214)).toEqual([]));
  it("cannot judge with only two years", () => expect(flagged(600, 7)).toEqual([]));
});

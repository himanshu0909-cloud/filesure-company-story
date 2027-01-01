import { describe, expect, it } from "vitest";
import { financialYearOf, parseFiledDate } from "../src/lib/filings/dates";
import { toRupees } from "../src/lib/filings/units";

describe("units", () => {
  it.each([[1840000, "rupees", 1840000], [96.4, "lakhs", 9640000], [6.38, "crores", 63800000], [-22.6, "lakhs", -2260000]] as const)(
    "%s %s", (v, u, out) => expect(toRupees(v, u)).toBe(out));
});

describe("dates", () => {
  it("reads both formats identically", () => {
    expect(parseFiledDate("29/10/2019").iso).toBe(parseFiledDate("2019-10-29").iso);
  });
  it.each(["10-29-2019", "31/02/2020", "2020-13-01", ""])("rejects %s", (d) => expect(() => parseFiledDate(d)).toThrow());
  it("splits financial years at 1 April", () => {
    expect(financialYearOf("2020-03-31")).toBe("2019-20");
    expect(financialYearOf("2020-04-01")).toBe("2020-21");
  });
});

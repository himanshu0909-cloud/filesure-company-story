import { fyLabel, fyStart } from "./dates";
import type { SeriesYear } from "./metrics";
import type { NormalisedRecord } from "./normalise";
import type { Filing, YearAccounts } from "./resolve";

export type Issue = {
  code:
    | "suspect-unit" | "loan-chronology" | "loan-ambiguous" | "loan-repayment-unmatched" | "loan-lender-missing" | "missing-accounts" | "missing-annual-return"
    | "revision" | "revision-without-original" | "conflicting-accounts" | "id-conflict"
    | "duplicate-record" | "non-iso-date" | "mixed-units";
  severity: "high" | "medium" | "low" | "info";
  certainty: "confirmed" | "suspected";
  message: string;
  filingIds: string[];
  sourceRows: number[];
  fy?: string;
};

const refs = (filings: Filing[]) => ({
  filingIds: [...new Set(filings.map((f) => f.raw.id))],
  sourceRows: filings.flatMap((f) => f.sourceRows),
});

/** For comparison only. The name as filed is what gets reported. */
export const lenderKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Records are grouped on lender name (ignoring case and spacing) + amount, the only link
 * the data offers. A pair is therefore always an inference, never a confirmed relationship.
 * A blank lender matches nothing. See README.md.
 */
export function matchLoans(filings: Filing[]) {
  const groups = new Map<string, { lender: string; amount: number; filings: Filing[] }>();
  for (const f of filings) {
    if (f.raw.form !== "Loan registered" && f.raw.form !== "Loan repaid") continue;
    const name = lenderKey(f.raw.lender);
    // A blank lender gets a group of its own.
    const key = JSON.stringify(name ? [name, f.raw.amount_inr] : [null, f.sourceRows[0]]);
    const group = groups.get(key) ?? { lender: f.raw.lender, amount: f.raw.amount_inr, filings: [] };
    group.filings.push(f);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => {
    const registered = group.filings.filter((f) => f.raw.form === "Loan registered");
    const repaid = group.filings.filter((f) => f.raw.form === "Loan repaid");
    const lenderMissing = !lenderKey(group.lender);
    const ambiguous = registered.length > 1 || repaid.length > 1;
    const paired = !ambiguous && registered.length === 1 && repaid.length === 1;
    const outOfOrder = paired && repaid[0]!.filed < registered[0]!.filed;
    const status: "unresolved" | "repayment-recorded" | "no-repayment-in-data" =
      lenderMissing || ambiguous || outOfOrder || !registered.length ? "unresolved"
      : repaid.length ? "repayment-recorded"
      : "no-repayment-in-data";
    const relationship: "inferred" | "ambiguous" | "unmatched" =
      ambiguous ? "ambiguous" : paired ? "inferred" : "unmatched";
    return {
      ...group,
      lenderNamesAsFiled: [...new Set(group.filings.map((f) => ("lender" in f.raw ? f.raw.lender : "")))],
      matchBasis: "lender-and-amount" as const,
      relationship, status, ambiguous, outOfOrder, lenderMissing,
    };
  });
}

export function detectIssues(
  records: NormalisedRecord[], filings: Filing[], years: YearAccounts[], series: SeriesYear[],
): Issue[] {
  const issues: Issue[] = [];
  const add = (code: Issue["code"], severity: Issue["severity"], message: string, on: Filing[], fy?: string,
    certainty: Issue["certainty"] = "confirmed") =>
    issues.push({ code, severity, certainty, message, ...refs(on), fy });

  for (const f of filings) {
    if (f.sourceRows.length > 1) add("duplicate-record", "low", "The same filing appears more than once.", [f]);
    const odd = f.sourceRows.filter((i) => !records[i]!.filedWasIso);
    if (odd.length) issues.push({ code: "non-iso-date", severity: "low", certainty: "confirmed",
      message: "A filing date uses DD/MM/YYYY.", filingIds: [f.raw.id], sourceRows: odd });
    if (f.idConflict) add("id-conflict", "high", "One filing ID is used for different content.", [f]);
  }

  for (const y of years) {
    if (y.status === "conflict") add("conflicting-accounts", "high", "Accounts disagree and no version can be preferred.", y.all, y.fy);
    if (y.status === "revised") add("revision", "medium", "Accounts were revised; all versions are kept.", y.all, y.fy);
    if (y.status === "revision-without-original") add("revision-without-original", "medium", "Marked revised, but the original is not in the supplied data.", y.all, y.fy);
  }

  for (const s of series) {
    if (s.status === "missing") add("missing-accounts", "high", "No accounts for this year in the supplied data.", [], s.fy);
    if (s.status === "suspect-unit") add("suspect-unit", "medium", s.unitCheck!.explanation,
      filings.filter((f) => f.raw.id === s.sourceId), s.fy, "suspected");
  }

  // Annual returns are expected only across the years the accounts cover.
  if (series.length) {
    const returns = new Set(filings.flatMap((f) => (f.raw.form === "Annual return" ? [f.raw.financial_year] : [])));
    for (let y = fyStart(series[0]!.fy); y <= fyStart(series[series.length - 1]!.fy); y++) {
      if (!returns.has(fyLabel(y))) add("missing-annual-return", "medium", "No annual return for this year in the supplied data.", [], fyLabel(y));
    }
  }

  for (const loan of matchLoans(filings)) {
    if (loan.outOfOrder) add("loan-chronology", "high",
      "A repayment is dated before a registration with the same lender and amount. The two are only provisionally linked; loan status is unresolved.",
      loan.filings, undefined, "suspected");
    if (loan.lenderMissing) add("loan-lender-missing", "medium", "A loan record has a blank lender name and cannot be matched.", loan.filings);
    else if (loan.relationship === "unmatched" && loan.filings[0]!.raw.form === "Loan repaid") {
      add("loan-repayment-unmatched", "medium",
        "No matching registration is in the supplied data, so the records do not establish which loan this repayment relates to.", loan.filings);
    }
    if (loan.ambiguous) add("loan-ambiguous", "medium", "Several loan records match; they cannot be paired.", loan.filings);
  }

  const accounts = years.flatMap((y) => y.all);
  if (new Set(accounts.map((f) => f.raw.unit)).size > 1) add("mixed-units", "info", "Accounts are filed in different units.", accounts);
  return issues;
}

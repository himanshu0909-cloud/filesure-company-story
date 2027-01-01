import type { RawFiling } from "./schema";
import { financialYearOf, fyLabel, fyStart, parseFiledDate } from "./dates";
import { toRupees } from "./units";

export function normaliseRecord(raw: RawFiling, rowIndex: number) {
  const { iso, wasIso } = parseFiledDate(raw.filed);
  const fy = raw.financial_year;
  if (fy && fy !== fyLabel(fyStart(fy))) throw new Error(`Row ${rowIndex}: invalid financial year "${fy}"`);
  return {
    rowIndex,
    raw,
    filed: iso,
    filedWasIso: wasIso,
    filedDuringFy: financialYearOf(iso),
    money:
      raw.form === "Accounts"
        ? { revenue: toRupees(raw.revenue, raw.unit), profit: toRupees(raw.profit, raw.unit) }
        : null,
    // Statutory lateness needs facts (such as the AGM date) that are not supplied.
    filingTimeliness: fy ? ("Cannot be determined from supplied data" as const) : null,
  };
}

export type NormalisedRecord = ReturnType<typeof normaliseRecord>;

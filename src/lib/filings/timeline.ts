import type { Filing } from "./resolve";

export function buildTimeline(filings: Filing[]) {
  return [...filings]
    .sort((a, b) => a.filed.localeCompare(b.filed) || a.raw.id.localeCompare(b.raw.id))
    .map((f) => ({
      id: f.raw.id,
      form: f.raw.form,
      filed: f.filed,
      filedLabel: `Filed during FY${f.filedDuringFy}`,
      relatesToFy: f.raw.financial_year, // null for events
      sourceRows: f.sourceRows,
    }));
}

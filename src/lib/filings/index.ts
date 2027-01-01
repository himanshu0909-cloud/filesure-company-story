import { datasetSchema } from "./schema";
import { normaliseRecord } from "./normalise";
import { deduplicate, resolveAccounts } from "./resolve";
import { allotments, buildSeries, comparableChanges, revisionDifferences } from "./metrics";
import { detectIssues, matchLoans } from "./issues";
import { buildTimeline } from "./timeline";

export function buildCompanyData(input: unknown) {
  const data = datasetSchema.parse(input);
  const records = data.filings.map(normaliseRecord);
  const filings = deduplicate(records);
  const years = resolveAccounts(filings);
  const series = buildSeries(years);
  return {
    company: data.company,
    sourceNote: data.note,
    records, filings, years, series,
    changes: comparableChanges(series),
    revisions: revisionDifferences(years),
    allotments: allotments(filings),
    loans: matchLoans(filings),
    issues: detectIssues(records, filings, years, series),
    timeline: buildTimeline(filings),
  };
}

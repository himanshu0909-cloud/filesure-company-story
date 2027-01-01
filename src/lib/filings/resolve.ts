import type { NormalisedRecord } from "./normalise";
import type { RawFiling } from "./schema";

export type Filing = NormalisedRecord & { sourceRows: number[]; idConflict: boolean };
export type AccountsFiling = Filing & { raw: Extract<RawFiling, { form: "Accounts" }> };

const signature = (r: NormalisedRecord) =>
  JSON.stringify(Object.entries({ ...r.raw, filed: r.filed }).sort(([a], [b]) => a.localeCompare(b)));

/** Merges identical records only. Same ID with different content is kept and flagged. */
export function deduplicate(records: NormalisedRecord[]): Filing[] {
  const unique = new Map<string, Filing>();
  for (const r of records) {
    const key = signature(r);
    const seen = unique.get(key);
    if (seen) seen.sourceRows.push(r.rowIndex);
    // A copy, so that changing a filing cannot alter the raw source record.
    else unique.set(key, { ...structuredClone(r), sourceRows: [r.rowIndex], idConflict: false });
  }
  const filings = [...unique.values()];
  for (const f of filings) f.idConflict = filings.some((o) => o !== f && o.raw.id === f.raw.id);
  return filings;
}

export type YearAccounts = {
  fy: string;
  headline: AccountsFiling | null;
  superseded: AccountsFiling[];
  all: AccountsFiling[];
  status: "single" | "revised" | "revision-without-original" | "conflict";
};

const isAccounts = (f: Filing): f is AccountsFiling => f.raw.form === "Accounts";
const isRevised = (f: AccountsFiling) => f.raw.note === "Revised";

export function resolveAccounts(filings: Filing[]): YearAccounts[] {
  const byYear = new Map<string, AccountsFiling[]>();
  for (const f of filings.filter(isAccounts)) {
    const fy = f.raw.financial_year;
    byYear.set(fy, [...(byYear.get(fy) ?? []), f]);
  }
  return [...byYear].sort(([a], [b]) => a.localeCompare(b)).map(([fy, all]) => {
    const revised = all.filter(isRevised).sort((a, b) => b.filed.localeCompare(a.filed));
    const originals = all.filter((f) => !isRevised(f));
    const latest = revised[0];
    const conflict = (): YearAccounts => ({ fy, all, headline: null, superseded: [], status: "conflict" });

    if (all.some((f) => f.idConflict)) return conflict();
    if (!latest) {
      return all.length === 1 ? { fy, all, headline: all[0]!, superseded: [], status: "single" } : conflict();
    }
    // A revision must be strictly later than every other version.
    if (all.some((f) => f !== latest && f.filed >= latest.filed)) return conflict();
    return {
      fy, all, headline: latest,
      superseded: all.filter((f) => f !== latest),
      status: originals.length ? "revised" : "revision-without-original",
    };
  });
}

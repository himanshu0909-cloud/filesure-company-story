export function parseFiledDate(raw: string): { iso: string; wasIso: boolean } {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw);
  const parts = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : null;
  if (!parts) throw new Error(`Unsupported date format: "${raw}"`);
  const [y, m, d] = parts.map(Number) as [number, number, number];
  // setUTCFullYear, unlike Date.UTC, does not turn years 0-99 into 1900-1999.
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  if (y < 1 || date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) throw new Error(`Invalid date: "${raw}"`);
  return { iso: date.toISOString().slice(0, 10), wasIso: Boolean(iso) };
}

export const fyLabel = (startYear: number) => `${String(startYear).padStart(4, "0")}-${String((startYear + 1) % 100).padStart(2, "0")}`;
export const fyStart = (fy: string) => Number(fy.slice(0, 4));

/** Indian financial year: 1 April to 31 March. */
export function financialYearOf(iso: string): string {
  const year = Number(iso.slice(0, 4));
  return fyLabel(Number(iso.slice(5, 7)) >= 4 ? year : year - 1);
}

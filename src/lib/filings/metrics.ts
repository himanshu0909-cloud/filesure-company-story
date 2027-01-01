import { fyLabel, fyStart } from "./dates";
import type { AccountsFiling, Filing, YearAccounts } from "./resolve";
import { assertSafeRupees, round2, toRupees, type Unit } from "./units";

export type Figures = { revenue: number; profit: number; marginPct: number | null };

export const marginPct = (revenue: number, profit: number) =>
  revenue > 0 ? round2((profit / revenue) * 100) : null;

/** Null when a percentage would mislead: zero/negative base, or a move into loss. */
export const changePct = (from: number, to: number) =>
  from > 0 && to >= 0 ? round2((to / from - 1) * 100) : null;

const figures = (revenue: number, profit: number): Figures => ({ revenue, profit, marginPct: marginPct(revenue, profit) });

/**
 * Flags a year whose revenue is over 20x away from BOTH of its two nearest years,
 * but within 3x of both after a x100 or /100 unit swap. It is a hint, not proof.
 */
export function detectSuspectUnits(years: YearAccounts[]) {
  const points = years.flatMap((y) => (y.headline ? [{ fy: y.fy, filing: y.headline }] : []));
  const apart = (a: number, b: number) => Math.max(a / b, b / a);
  const suspects = new Map<string, { filing: AccountsFiling; factor: number }>();

  points.forEach((p, i) => {
    const start = Math.max(0, Math.min(i - 1, points.length - 3));
    const near = points.slice(start, start + 3).filter((n) => n !== p);
    const value = p.filing.money!.revenue;
    const others = near.map((n) => n.filing.money!.revenue);
    if (others.length < 2 || value <= 0 || others.some((o) => o <= 0)) return;
    if (!others.every((o) => apart(value, o) > 20)) return;
    const factor = [100, 0.01].find((f) => others.every((o) => apart(value * f, o) <= 3));
    if (factor) suspects.set(p.fy, { filing: p.filing, factor });
  });
  return suspects;
}

// Only swaps between supported units that differ by exactly 100 can explain a factor.
const ALTERNATIVE_UNIT: Partial<Record<Unit, { factor: number; unit: Unit }>> = {
  lakhs: { factor: 100, unit: "crores" },
  crores: { factor: 0.01, unit: "lakhs" },
};

function explainSuspect({ filing, factor }: { filing: AccountsFiling; factor: number }) {
  const { unit, revenue, profit } = filing.raw;
  const alternative = ALTERNATIVE_UNIT[unit];
  const safe = alternative?.factor === factor ? alternative.unit : null;
  const size = factor === 100 ? "100 times smaller" : "100 times larger";
  const explanation = `Revenue filed in ${unit} looks about ${size} than nearby years. ${
    safe ? `Reading it as ${safe} is an unverified possibility.` : "No safe alternative interpretation is available."
  }`;
  const hypothesis = safe
    ? {
        label: "Unverified hypothesis" as const,
        assumedUnit: safe,
        ...figures(toRupees(revenue, safe), toRupees(profit, safe)),
      }
    : null;
  return { unitCheck: { detectedFactor: factor, explanation }, hypothesis };
}

/** One entry per financial year, including years with no accounts. */
export function buildSeries(years: YearAccounts[]) {
  if (!years.length) return [];
  const suspects = detectSuspectUnits(years);
  const first = fyStart(years[0]!.fy);
  const last = fyStart(years[years.length - 1]!.fy);

  return Array.from({ length: last - first + 1 }, (_, i) => {
    const fy = fyLabel(first + i);
    const year = years.find((y) => y.fy === fy);
    const filing = year?.headline ?? null;
    const suspect = suspects.get(fy);
    const check = suspect ? explainSuspect(suspect) : null;
    const reported = filing ? figures(filing.money!.revenue, filing.money!.profit) : null;
    const status = !year ? "missing" : !filing ? "conflict" : suspect ? "suspect-unit" : "reported";

    return {
      fy,
      status: status as "missing" | "conflict" | "suspect-unit" | "reported",
      sourceId: filing?.raw.id ?? null,
      asFiled: filing ? { revenue: filing.raw.revenue, profit: filing.raw.profit, unit: filing.raw.unit } : null,
      reported, // figures under the unit exactly as filed
      comparable: status === "reported" ? reported : null,
      unitCheck: check?.unitCheck ?? null,
      // Display only. Never feeds a calculation.
      hypothesis: check?.hypothesis ?? null,
    };
  });
}

export type SeriesYear = ReturnType<typeof buildSeries>[number];

/** Change between consecutive comparable years; yearsSpanned > 1 means a gap was crossed. */
export function comparableChanges(series: SeriesYear[]) {
  const points = series.filter((s) => s.comparable);
  return points.slice(1).map((to, i) => {
    const from = points[i]!;
    const a = from.comparable!;
    const b = to.comparable!;
    return {
      fromFy: from.fy,
      toFy: to.fy,
      yearsSpanned: fyStart(to.fy) - fyStart(from.fy),
      revenueChange: assertSafeRupees(b.revenue - a.revenue),
      revenueChangePct: changePct(a.revenue, b.revenue),
      profitChange: assertSafeRupees(b.profit - a.profit),
      profitChangePct: changePct(a.profit, b.profit),
    };
  });
}

export function revisionDifferences(years: YearAccounts[]) {
  return years.flatMap((y) =>
    y.superseded.map((old) => {
      const a = old.money!;
      const b = y.headline!.money!;
      return {
        fy: y.fy,
        supersededId: old.raw.id,
        supersededRole: (old.raw.note === "Revised" ? "earlier-revision" : "original") as "original" | "earlier-revision",
        selectedId: y.headline!.raw.id,
        revenueChange: assertSafeRupees(b.revenue - a.revenue),
        revenueChangePct: changePct(a.revenue, b.revenue),
        profitChange: assertSafeRupees(b.profit - a.profit),
        profitChangePct: changePct(a.profit, b.profit),
        revenueLessProfitChange: assertSafeRupees(
          assertSafeRupees(b.revenue - b.profit) - assertSafeRupees(a.revenue - a.profit),
        ),
      };
    }),
  );
}

export function allotments(filings: Filing[]) {
  return filings.flatMap((f) =>
    f.raw.form === "Share allotment"
      ? [{
          id: f.raw.id,
          shares: f.raw.shares,
          raised: f.raw.raised_inr,
          // Not an issue price: just total raised divided by shares allotted.
          averageRaisedPerAllottedShare: round2(f.raw.raised_inr / f.raw.shares),
        }]
      : [],
  );
}

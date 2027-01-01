import { AlertTriangle, Banknote, Building2, FileText, Info, Landmark, OctagonAlert, PieChart, UserRound } from "lucide-react";
import { buildCompanyData } from "../lib/filings";
import type { Issue } from "../lib/filings/issues";
import { toLakhs } from "../lib/filings/units";
import { day, describe, lakh } from "../lib/view";
import { Charts } from "./Charts";
import { Explorer } from "./Explorer";
import { FilterList } from "./FilterList";
import { Shell } from "./Shell";

// Title and handling for each issue the engine can raise.
const ISSUES: Record<Issue["code"], [string, string]> = {
  "suspect-unit": ["Revenue unit needs review", "Kept as filed and excluded from charts, trends and changes."],
  "loan-chronology": ["Loan dates are out of order", "Both records are shown; loan status stays unresolved."],
  "loan-ambiguous": ["Loan records cannot be paired", "No pairing is chosen."],
  "loan-repayment-unmatched": ["Repayment without a registration", "Shown with no conclusion about the loan."],
  "loan-lender-missing": ["Lender name is blank", "The record is not matched."],
  "missing-accounts": ["Annual accounts not in this dataset", "Left blank, never counted as zero."],
  "missing-annual-return": ["Annual return not in this dataset", "No shareholder figure is filled in."],
  revision: ["Accounts were revised", "The latest revision is shown; earlier versions are kept."],
  "revision-without-original": ["Revision without an original", "The latest revision is shown."],
  "conflicting-accounts": ["Accounts conflict", "No figure is selected."],
  "id-conflict": ["Filing ID used twice for different content", "All records are kept."],
  "duplicate-record": ["Duplicate filing record", "Counted once; both source rows are kept."],
  "non-iso-date": ["Different date format", "Read as a date; the source text is unchanged."],
  "mixed-units": ["Mixed reporting units", "Converted to ₹ lakh using the filed unit."],
};
const card = "rounded-md border border-slate-200 bg-white p-4 shadow-sm";
const SEVERITY = {
  high: { order: 0, Icon: OctagonAlert, badge: "bg-red-50 text-red-800", edge: "border-l-red-600" },
  medium: { order: 1, Icon: AlertTriangle, badge: "bg-amber-50 text-amber-900", edge: "border-l-amber-500" },
  low: { order: 2, Icon: Info, badge: "bg-sky-50 text-sky-900", edge: "border-l-sky-500" },
  info: { order: 3, Icon: Info, badge: "bg-slate-100 text-slate-700", edge: "border-l-slate-400" },
};
const ICONS = {
  Incorporation: Building2, Accounts: FileText, "Annual return": FileText, "Share allotment": PieChart,
  "Loan registered": Landmark, "Loan repaid": Banknote, "Director joined": UserRound, "Director left": UserRound,
};

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pt-12 sm:scroll-mt-16">
      <h2 className="text-2xl">{title}</h2>
      {intro && <p className="mt-1 max-w-2xl text-sm text-slate-600">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Story({ input }: { input: unknown }) {
  let data: ReturnType<typeof buildCompanyData>;
  try { data = buildCompanyData(input); }
  catch { return <main role="alert" className="p-8">The filing data is invalid, so no story or figures are shown.</main>; }
  if (!data.filings.length) return <main className="p-8">No filings are available for this company.</main>;

  const { series, changes, filings, issues } = data;
  const inc = filings.find((f) => f.raw.form === "Incorporation");
  const latest = [...series].reverse().find((s) => s.comparable);
  const missing = series.filter((s) => s.status === "missing").map((s) => `FY${s.fy}`);
  const flagged = series.filter((s) => s.status === "suspect-unit");
  const span = (c: (typeof changes)[number]) => `FY${c.fromFy} to FY${c.toFy}${c.yearsSpanned > 1 ? ` (${c.yearsSpanned}-year span)` : ""}`;
  const turns = changes.flatMap((c) => {
    const a = series.find((s) => s.fy === c.fromFy)!.comparable!.profit;
    const b = series.find((s) => s.fy === c.toFy)!.comparable!.profit;
    return a < 0 !== b < 0 ? [`Reported profit turned ${b < 0 ? "to a loss" : "positive"}, ${span(c)}.`] : [];
  });
  const highlights = [
    latest && `Latest comparable year, FY${latest.fy}: revenue ${lakh(latest.comparable!.revenue)}, reported profit ${lakh(latest.comparable!.profit)}.`,
    ...turns,
    missing.length ? `No accounts in this dataset for ${missing.join(", ")}.` : null,
    ...flagged.map((s) => `FY${s.fy} is flagged for review and left out of comparisons.`),
  ].filter(Boolean);

  return (
    <>
      <header className="bg-[#0f1f3d] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-12">
          <p className="inline-block border-l-4 border-amber-400 bg-white/10 px-3 py-1 text-sm">Fictional data: this company and every figure are made up.</p>
          <div className="mt-7 flex items-start gap-3">
            <Building2 aria-hidden className="mt-1 hidden shrink-0 text-teal-300 sm:block" size={34} />
            <h1 className="min-w-0 text-3xl sm:text-4xl">{data.company}</h1>
          </div>
          <p className="lede mt-5">
            {inc?.raw.form === "Incorporation" ? `Incorporation was filed on ${day(inc.filed)}, naming ${inc.raw.directors.join(" and ")} as directors, with capital of\u00a0${lakh(inc.raw.capital_inr).replace(" ", "\u00a0")}.` : "No incorporation record is in this dataset."}
          </p>
          <p className="coverage mt-3 text-sm">Records cover filings dated {day(data.timeline[0]!.filed)} to {day(data.timeline.at(-1)!.filed)}: accounts, returns, directors, share allotments and loans.</p>
        </div>
      </header>
      <nav aria-label="Sections" className="sticky top-0 z-10 border-b border-slate-200 bg-white/95">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-2 text-sm sm:px-6">
          {["performance", "timeline", "quality", "revisions", "capital", "filings"].map((s) => <a key={s} href={`#${s}`} className="whitespace-nowrap border-b-2 border-transparent px-3 py-2 sm:py-3 hover:border-teal-700 hover:bg-slate-50">{s[0]!.toUpperCase() + s.slice(1)}</a>)}
          <Shell />
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 pb-12 sm:px-8">
        <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Latest comparable revenue", latest ? lakh(latest.comparable!.revenue) : "Not available", latest ? `FY${latest.fy}` : ""],
            ["Latest comparable reported profit", latest ? lakh(latest.comparable!.profit) : "Not available", latest ? `FY${latest.fy}` : ""],
            ["Latest comparable year", latest ? `FY${latest.fy}` : "None", latest ? `Source filing ${latest.sourceId}` : ""],
            ["Source records", String(data.records.length), `${new Set(filings.map((f) => f.raw.id)).size} unique filing IDs`],
          ].map(([label, value, note]) => (
            <div key={label} className={`${card} border-t-2 border-t-teal-700`}>
              <dt className="text-sm text-slate-600">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd><dd className="text-xs text-slate-500">{note}</dd>
            </div>))}
        </dl>

      <Section id="highlights" title="What the records show">
        <ul className="grid gap-3 md:grid-cols-2">{highlights.map((h) => <li key={String(h)} className={`${card} text-sm`}>{h}</li>)}</ul>
        <p className="mt-3 text-sm text-slate-600">The filings give figures and events, not reasons. No cause of any rise or fall can be concluded from them.</p>
      </Section>

      <Section id="performance" title="Financial performance">
        <Charts data={series.map((s) => ({ fy: s.fy, revenue: s.comparable ? toLakhs(s.comparable.revenue) : null, margin: s.comparable?.marginPct ?? null, source: s.sourceId, gap: s.comparable ? undefined : s.status === "suspect-unit" ? "Flagged" as const : "No data" as const, profit: s.comparable ? toLakhs(s.comparable.profit) : null }))} />
        <div className={`${card} mt-4 overflow-x-auto`}><table className="stack w-full text-left text-sm">
          <caption className="text-left font-semibold">Figures by financial year (₹ lakh)</caption>
          <thead><tr><th className="p-2">Year</th><th className="p-2">Revenue</th><th className="p-2">Reported profit</th><th className="p-2">Source</th></tr></thead>
          <tbody>{series.map((s) => (
            <tr key={s.fy} className={`border-t border-slate-200 ${s.status === "suspect-unit" ? "bg-amber-50" : ""}`}>
              <th scope="row" className="p-2">FY{s.fy}</th>
              <td data-label="Revenue" className="p-2">{s.reported ? lakh(s.reported.revenue) : "Not available"}</td>
              <td data-label="Reported profit" className="p-2">{s.reported ? lakh(s.reported.profit) : "Not available"}</td>
              <td data-label="Source" className="p-2">{s.sourceId ?? "None"}{s.status === "suspect-unit" && " · as filed, flagged for review"}</td>
            </tr>))}</tbody>
        </table></div>
        {flagged.map((s) => <p key={s.fy} className="mt-3 rounded bg-amber-50 p-3 text-sm">FY{s.fy}: {s.unitCheck!.explanation}{s.hypothesis && ` It would then be revenue ${lakh(s.hypothesis.revenue)}. This is not used anywhere.`}</p>)}
        <h3 className="mt-5 text-lg">Changes between comparable years</h3>
        <ul className={`${card} mt-2 divide-y divide-slate-100 text-sm [&>li]:py-2`}>{changes.map((c) => <li key={c.toFy}>{span(c)}: revenue {lakh(c.revenueChange)}{c.revenueChangePct !== null && ` (${c.revenueChangePct}%)`}; profit {lakh(c.profitChange)}{c.profitChangePct !== null && ` (${c.profitChangePct}%)`}.</li>)}</ul>
      </Section>

      <Section id="timeline" title="Year by year" intro="Grouped by the financial year in which each item was filed, which can differ from the year its accounts cover.">
        <FilterList label="Filing category" listClass="border-l-2 border-slate-300 pl-5" itemClass="mb-4" items={data.timeline.map((t) => {
          const f = filings.find((x) => x.sourceRows[0] === t.sourceRows[0])!;
          const Icon = ICONS[t.form];
          return (
            { key: String(t.sourceRows[0]), group: t.form, year: t.filedLabel, node: (
              <div className={`${card} relative transition-colors hover:border-slate-400`}>
                <span className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-white bg-teal-700" aria-hidden />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium"><Icon size={14} aria-hidden />{t.form}</span>
                  <time dateTime={t.filed} className="text-slate-600">{day(t.filed)}</time><span className="text-slate-500">Filing {t.id}</span>
                </div>
                <p className="mt-2 text-sm">{describe(f.raw)}</p>
                <details className="mt-2 text-xs"><summary className="cursor-pointer py-1">Source fields</summary><dl>{Object.entries(f.raw).map(([k, v]) => <div key={k} className="break-words"><dt className="inline text-slate-500">{k}: </dt><dd className="inline">{String(v)}</dd></div>)}</dl></details>
              </div>
            ) });
        })} />
      </Section>

      <Section id="quality" title="Data quality and anomalies" intro="These are limits of the records, not findings of wrongdoing. Ordered by severity.">
        <FilterList label="Severity" listClass="grid gap-3 md:grid-cols-2" items={[...issues].sort((a, b) => SEVERITY[a.severity].order - SEVERITY[b.severity].order).map((i, n) => {
          const { Icon, badge, edge } = SEVERITY[i.severity];
          return (
            { key: String(n), group: i.severity, node: <div className={`${card} h-full border-l-4 ${edge}`}>
              <p className="flex flex-wrap gap-2 text-xs">
                <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${badge}`}><Icon size={13} aria-hidden />{i.severity[0]!.toUpperCase() + i.severity.slice(1)} severity</span>
                <span className="py-0.5 text-slate-600">{i.certainty === "suspected" ? "Suspected" : "Confirmed in the data"}{i.filingIds.length > 0 && `. Filings: ${i.filingIds.join(", ")}`}</span>
              </p>
              <h3 className="mt-2 font-semibold">{ISSUES[i.code][0]}{i.fy && `, FY${i.fy}`}</h3>
              <p className="mt-1 text-sm">{i.message}</p>
              <p className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-700"><strong>Handling:</strong> {ISSUES[i.code][1]}</p>
            </div> });
        })} />
      </Section>

      <Section id="revisions" title="Revision history">
        {data.revisions.length === 0 ? <p>No revised accounts.</p> : data.revisions.map((r) => {
          const a = filings.find((f) => f.raw.id === r.supersededId)!;
          const b = filings.find((f) => f.raw.id === r.selectedId)!;
          return (
            <div key={r.supersededId} className={`${card} mb-3`}>
              <h3 className="mb-2 font-semibold">FY{r.fy} accounts</h3>
              <table className="stack w-full text-right text-sm">
                <thead><tr className="text-slate-600"><th className="p-2 text-left">Measure</th><th className="p-2">{r.supersededRole === "original" ? "Original" : "Earlier revision"} {r.supersededId}</th><th className="p-2">Selected {r.selectedId}</th><th className="p-2">Change</th></tr></thead>
                <tbody>{([["Revenue", "revenue", r.revenueChange], ["Reported profit", "profit", r.profitChange]] as const).map(([label, k, change]) => (
                  <tr key={k} className="border-t border-slate-200">
                    <th scope="row" className="p-2 text-left">{label}</th>
                    <td className="p-2" data-label={`${r.supersededRole === "original" ? "Original" : "Earlier"} ${r.supersededId}`}>{lakh(a.money![k])}</td>
                    <td className="bg-teal-50 p-2 font-semibold" data-label={`Selected ${r.selectedId}`}>{lakh(b.money![k])}</td>
                    <td className="p-2" data-label="Change">{change > 0 ? "+" : ""}{lakh(change)}</td>
                  </tr>))}</tbody>
              </table>
              <p className="mt-2 text-sm text-slate-600">Filed {day(a.filed)} and {day(b.filed)}. The filings give no reason for the change.</p>
            </div>);
        })}
      </Section>

      <Section id="capital" title="Share allotments and loans">
        <div className="grid gap-3 md:grid-cols-2">
          <div className={card}><h3 className="font-semibold">Share allotments</h3>
            {data.allotments.length === 0 && <p>None in this dataset.</p>}
            {data.allotments.map((a) => <p key={a.id} className="mt-2 text-sm">{a.id}: {a.shares.toLocaleString("en-IN")} shares, {lakh(a.raised)} raised. Average amount raised per allotted share: ₹{a.averageRaisedPerAllottedShare} (total raised ÷ shares).</p>)}
          </div>
          <div className={card}><h3 className="font-semibold">Loans</h3>
            {data.loans.length === 0 && <p>None in this dataset.</p>}
            {data.loans.map((l, n) => <div key={n} className="mt-2 text-sm">
              <p><strong>{l.lender || "Lender not named"}, {lakh(l.amount)}</strong></p>
              {l.filings.map((f) => <p key={f.sourceRows[0]}>{f.raw.id}: {f.raw.form}, filed {day(f.filed)}</p>)}
              <p className="mt-1">{l.relationship === "inferred" ? "Inferred match on lender and amount only, not confirmed. " : l.relationship === "ambiguous" ? "Several records could match. " : "No matching record. "}
                {l.status === "unresolved" ? "Status unresolved." : l.status === "repayment-recorded" ? "A repayment is recorded for the inferred match." : "No repayment is in this dataset."}</p>
            </div>)}
          </div>
        </div>
      </Section>

      <Section id="filings" title="Filing explorer">
        <Explorer rows={data.records.map((r) => ({ key: r.rowIndex, id: r.raw.id, type: r.raw.form, filed: r.filed, fy: r.raw.financial_year ?? "", details: describe(r.raw), raw: r.raw, duplicate: filings.some((f) => f.sourceRows.length > 1 && f.sourceRows.includes(r.rowIndex)) }))} />
      </Section>
      </main>
      <footer className="border-t border-slate-200 bg-white p-6 text-center text-sm text-slate-600">Fictional filing data. Missing from this dataset does not mean missing from MCA.</footer>
    </>
  );
}

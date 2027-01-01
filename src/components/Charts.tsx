"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type Point = { fy: string; revenue: number | null; profit: number | null; margin?: number | null; gap?: "No data" | "Flagged"; source?: string | null };

export function Charts({ data }: { data: Point[] }) {
  const [view, setView] = useState<"margin" | "both">("margin");
  // Eligibility comes from the data engine: only years without a gap are comparable.
  const eligible = data.filter((d) => !d.gap);
  const [a, setA] = useState(eligible.at(-2)?.fy ?? data[0]?.fy ?? "");
  const [b, setB] = useState(eligible.at(-1)?.fy ?? data.at(-1)?.fy ?? "");
  const span = Math.abs(Number(b.slice(0, 4)) - Number(a.slice(0, 4)));
  const pa = data.find((d) => d.fy === a), pb = data.find((d) => d.fy === b);
  const money = (v: number) => `${v < 0 ? "−" : ""}₹${Math.abs(v).toLocaleString("en-IN")} lakh`;
  const say = (d?: Point) => !d ? "" : d.gap === "Flagged" ? `FY${d.fy}: excluded, flagged. Source ${d.source}.` : d.gap ? `FY${d.fy}: not available in the supplied dataset.` : `FY${d.fy}: revenue ${money(d.revenue!)}, reported profit ${money(d.profit!)}, margin ${d.margin ?? "n/a"}%. Source ${d.source}.`;
  const diff = (x: number, y: number) => `${y >= x ? "+" : "−"}${money(Math.abs(Math.round((y - x) * 100) / 100))}`;
  const pick = (label: string, v: string, set: (v: string) => void) => <label>{label} <select className="rounded border border-slate-300 bg-white p-2" value={v} onChange={(e) => set(e.target.value)}>{data.map((d) => <option key={d.fy} value={d.fy}>FY{d.fy}</option>)}</select></label>;
  const gaps = data.filter((d) => d.gap);
  const tick = ({ x, y, payload }: { x?: number | string; y?: number | string; payload?: { value: string } }) => {
    const gap = data.find((d) => d.fy === payload!.value)?.gap;
    return (
      <text x={x} y={y} dy={10} textAnchor="end" transform={`rotate(-45 ${x} ${y})`} fontSize={gap ? 13 : 12} fontWeight={gap ? 700 : 400} fill={gap ? "#fde68a" : "#d5def2"}>
        {payload!.value.slice(2)}{gap ? (gap === "Flagged" ? " flagged" : " no data") : ""}
      </text>
    );
  };
  const axes = (unit: string) => (
    <>
      <CartesianGrid stroke="#223150" vertical={false} />
      {gaps.map((g) => <ReferenceArea key={g.fy} x1={g.fy} x2={g.fy} fill={g.gap === "Flagged" ? "#4a3a12" : "#1d2b4a"} fillOpacity={0.7} />)}
      <XAxis dataKey="fy" tick={tick} interval={0} height={78} tickLine={false} />
      <YAxis tick={{ fill: "#c5d0e4", fontSize: 12 }} width={48} tickLine={false} axisLine={false} unit={unit === "%" ? "%" : ""} />
      <Tooltip contentStyle={{ background: "#0b1428", borderColor: "#52658f", borderRadius: 6, fontSize: 13 }} itemStyle={{ color: "#e8eefc" }} labelStyle={{ fontWeight: 600 }} cursor={{ fill: "#8fa8ff1a", stroke: "#647596" }} offset={14} formatter={(v) => (unit === "%" ? `${String(v)}%` : `₹${String(v)} lakh`)} labelFormatter={(l) => { const g = data.find((d) => d.fy === l)?.gap; return `FY${String(l)}${g === "Flagged" ? ": excluded, flagged" : g ? ": not available" : ""}`; }} />
    </>
  );
  const box = (title: string, sub: string, chart: React.ReactElement, extra?: React.ReactNode) => (
    <figure className="min-w-0 rounded-md border border-slate-200 bg-white p-4 shadow-sm" aria-label={`${title}. ${sub}. Values are in the table below.`}>
      <figcaption className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <span><span className="block font-semibold">{title}</span><span className="text-xs text-slate-500">{sub}</span></span>{extra}
      </figcaption>
      <ResponsiveContainer width="100%" height={310} initialDimension={{ width: 260, height: 310 }}>{chart}</ResponsiveContainer>
    </figure>
  );
  return (
    <>
      <p className="mb-3 text-xs text-slate-600">Shaded years: “no data” means no accounts in this dataset; “flagged” means the figure is excluded from charts.</p>
      <div className="mb-4 rounded-md border border-slate-200 bg-white p-4 text-sm">
        <div className="flex flex-wrap gap-4">{pick("Compare", a, setA)}{pick("with", b, setB)}</div>
        <div aria-live="polite" className="mt-3 space-y-1"><p className={pa?.gap ? "text-amber-900" : ""}>{say(pa)}</p><p className={pb?.gap ? "text-amber-900" : ""}>{say(pb)}</p>
          <p className="font-semibold">{pa && pb && !pa.gap && !pb.gap ? `FY${a} to FY${b}: revenue ${diff(pa.revenue!, pb.revenue!)}, reported profit ${diff(pa.profit!, pb.profit!)}${span > 1 ? ` (${span}-year span)` : ""}.` : "No comparison: one of these years has no comparable figures."}</p></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {box("Revenue", "₹ lakh", <BarChart data={data}>{axes("")}<Bar dataKey="revenue" name="Revenue" fill="#6d8dff" maxBarSize={38} /></BarChart>)}
        {box("Reported profit or loss", "₹ lakh, own scale. Red is a loss", <BarChart data={data}>{axes("")}<ReferenceLine y={0} stroke="#64748b" />
          <Bar dataKey="profit" name="Reported profit" maxBarSize={38}>{data.map((d) => <Cell key={d.fy} fill={(d.profit ?? 0) < 0 ? "#fb7185" : "#2dd4bf"} />)}</Bar></BarChart>)}
        <div className="min-w-0 lg:col-span-2">
          {box(view === "margin" ? "Reported profit margin" : "Revenue and profit together", view === "margin" ? "Reported profit as a share of revenue" : "₹ lakh, one shared scale",
            <LineChart data={data}>{axes(view === "margin" ? "%" : "")}<ReferenceLine y={0} stroke="#64748b" /><Legend verticalAlign="top" wrapperStyle={{ fontSize: 13, paddingBottom: 12 }} formatter={(v) => <span style={{ color: "#e8eefc" }}>{v}</span>} />
              {view === "margin" ? <Line dataKey="margin" name="Profit margin" stroke="#2dd4bf" strokeWidth={2} connectNulls={false} /> : (
                <><Line dataKey="revenue" name="Revenue" stroke="#6d8dff" strokeWidth={2} connectNulls={false} />
                  <Line dataKey="profit" name="Reported profit" stroke="#2dd4bf" strokeWidth={2} strokeDasharray="5 3" connectNulls={false} /></>)}
            </LineChart>,
            <span className="flex gap-1 text-xs" role="group" aria-label="Trend view">
              {(["margin", "both"] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}
                className={`rounded border px-2 py-1 ${view === v ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 hover:bg-slate-100"}`}>{v === "margin" ? "Margin" : "Amounts"}</button>)}
            </span>)}
        </div>
      </div>
    </>
  );
}

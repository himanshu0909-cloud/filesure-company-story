"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { filterRows, type Filter, type Row } from "../lib/view";

const empty: Filter = { id: "", type: "", fy: "", from: "", to: "" };
const field = "mt-1 w-full rounded border border-slate-300 bg-white p-2";

export function Explorer({ rows }: { rows: Row[] }) {
  const [f, setF] = useState(empty);
  const [sort, setSort] = useState("source");
  const [open, setOpen] = useState<Row | null>(null);
  const shown = filterRows(rows, f);
  if (sort !== "source") shown.sort((a, b) => (sort === "new" ? b.filed.localeCompare(a.filed) : sort === "old" ? a.filed.localeCompare(b.filed) : a.id.localeCompare(b.id)));
  const set = (k: keyof Filter) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const options = (k: "type" | "fy") => [...new Set(rows.map((r) => r[k]).filter(Boolean))].sort().map((v) => <option key={v}>{v}</option>);
  return (
    <>
      <div className="grid gap-3 rounded-md border border-slate-200 bg-white p-4 text-sm shadow-sm sm:grid-cols-3 lg:grid-cols-5">
        <label><span className="flex items-center gap-1"><Search size={14} aria-hidden />Filing ID</span><input className={field} value={f.id} onChange={set("id")} /></label>
        <label>Filing type<select className={field} value={f.type} onChange={set("type")}><option value="">All</option>{options("type")}</select></label>
        <label>Accounting year<select className={field} value={f.fy} onChange={set("fy")}><option value="">All</option>{options("fy")}</select></label>
        <label>Filed from<input type="date" className={field} value={f.from} onChange={set("from")} /></label>
        <label>Filed to<input type="date" className={field} value={f.to} onChange={set("to")} /></label>
      </div>
      <p className="my-3 text-sm" aria-live="polite">{shown.length} of {rows.length} source records <button className="ml-2 underline" onClick={() => setF(empty)}>Clear filters</button>
        <label className="ml-4">Sort <select className="rounded border border-slate-300 bg-white p-2" value={sort} onChange={(e) => setSort(e.target.value)}><option value="source">Source order</option><option value="new">Newest first</option><option value="old">Oldest first</option><option value="id">Filing ID</option></select></label></p>
      {shown.length === 0 ? <p>No filings match these filters.</p> : (<>
        <div aria-hidden className="hidden gap-3 px-3 pb-1 text-xs font-semibold text-slate-600 md:grid md:grid-cols-[4rem_10rem_7rem_1fr]"><span>Filing ID</span><span>Type</span><span>Filed</span><span>Source information</span></div>
        <ul className="divide-y divide-slate-200 rounded border border-slate-200 bg-white text-sm">
          {shown.map((r) => (
            <li key={r.key} className="grid gap-1 p-3 md:grid-cols-[4rem_10rem_7rem_1fr] md:gap-3 hover:bg-slate-50">
              <button className="min-h-11 text-left font-bold underline md:min-h-0" aria-label={`Open filing ${r.id}`} onClick={() => setOpen(r)}>{r.id}</button>
              <span><span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium">{r.type}</span></span>
              <span className="tabular-nums text-slate-600">{r.filed}</span>
              <span className="min-w-0 break-words">{r.details}{r.duplicate && <em className="mt-1 block text-xs not-italic text-amber-800">Duplicate source row: listed twice, counted once in figures.</em>}</span>
            </li>
          ))}
        </ul>
      </>)}
      {open && (
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setOpen(null)} aria-label={`Filing ${open.id}`} className="my-0 ml-auto mr-0 h-dvh max-h-none w-full max-w-md overflow-y-auto p-6">
          <form method="dialog"><button className="min-h-11 rounded border border-slate-300 px-4">Close</button></form>
          <h3 className="mt-4 text-2xl">Filing {open.id}</h3>
          <p className="mt-2">{open.details}</p>
          {open.duplicate && <p className="mt-2 text-amber-800">Duplicate source row: counted once in figures.</p>}
          <h4 className="mt-5 font-semibold">Source fields, as supplied</h4>
          <dl className="mt-2 text-sm">{Object.entries(open.raw ?? {}).map(([k, v]) => <div key={k} className="border-t border-slate-200 py-2"><dt className="text-slate-500">{k}</dt><dd className="break-words">{String(v)}</dd></div>)}</dl>
        </dialog>
      )}
    </>
  );
}

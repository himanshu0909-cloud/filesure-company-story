"use client";
import { useState } from "react";

type Item = { key: string; group: string; year?: string; node: React.ReactNode };

export function FilterList({ label, items, listClass, itemClass }: { label: string; items: Item[]; listClass: string; itemClass?: string }) {
  const [group, setGroup] = useState("");
  const [year, setYear] = useState("");
  const years = [...new Set(items.flatMap((i) => i.year ?? []))];
  const shown = items.filter((i) => (!group || i.group === group) && (!year || i.year === year));
  const select = (name: string, value: string, set: (v: string) => void, options: string[]) => (
    <label>{name} <select className="rounded border border-slate-300 bg-white p-2 capitalize" value={value} onChange={(e) => set(e.target.value)}><option value="">All</option>{options.map((o) => <option key={o}>{o}</option>)}</select></label>
  );
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
        {select(label, group, setGroup, [...new Set(items.map((i) => i.group))])}
        {years.length > 0 && select("Filed in", year, setYear, years)}
        <span aria-live="polite">{shown.length} of {items.length}</span>
      </div>
      {shown.length === 0 && <p>Nothing matches. Choose All to reset.</p>}
      <ol className={listClass}>{shown.map((i, n) => (
        <li key={i.key} className={itemClass}>
          {i.year && i.year !== shown[n - 1]?.year && <h3 className="mb-3 mt-6 text-lg">{i.year}</h3>}
          {i.node}
        </li>))}</ol>
    </>
  );
}

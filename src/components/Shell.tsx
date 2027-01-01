"use client";
import { useEffect, useRef, useState } from "react";

const SECTIONS = [["highlights", "Highlights"], ["performance", "Performance"], ["timeline", "Timeline"], ["quality", "Data quality"], ["revisions", "Revisions"], ["capital", "Shares and loans"], ["filings", "Filing explorer"]] as const;

export function Shell() {
  const box = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState("");
  const found = SECTIONS.filter(([, n]) => n.toLowerCase().includes(q.trim().toLowerCase()));
  const show = () => { setQ(""); if (!box.current?.open) box.current?.showModal(); };
  const go = (id: string) => { box.current?.close(); location.hash = id; document.getElementById(id)?.scrollIntoView(); };

  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Sections"] a').forEach((a) => {
      const on = SECTIONS.find(([id]) => a.hash === `#${id}`)?.[1] === active;
      if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
  }, [active]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); show(); } };
    const scroll = () => {
      setProgress(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
      setActive([...SECTIONS].reverse().find(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 160)?.[1] ?? "");
    };
    addEventListener("keydown", key); addEventListener("scroll", scroll, { passive: true });
    return () => { removeEventListener("keydown", key); removeEventListener("scroll", scroll); };
  }, []);

  return (
    <>
      <div aria-hidden className="fixed left-0 top-0 z-20 h-1 bg-teal-700" style={{ width: `${progress * 100}%` }} />
      <div className="ml-auto flex items-center gap-2 py-1">
        <button className={`min-h-9 rounded border border-slate-300 bg-white px-3 ${progress > 0.1 ? "" : "invisible"}`} aria-label="Back to top" onClick={() => scrollTo({ top: 0 })}>Top</button>
        <button className="min-h-9 rounded border border-slate-300 bg-white px-3" onClick={show} aria-keyshortcuts="Control+K Meta+K">Jump to<span className="hidden sm:inline"> (Ctrl K)</span></button>
      </div>
      <dialog ref={box} aria-label="Jump to section" className="m-auto w-[min(28rem,92vw)] rounded-lg p-4">
        <input autoFocus aria-label="Search sections" placeholder="Search sections" className="w-full rounded border border-slate-300 bg-white p-3" value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && found[0]) { e.preventDefault(); go(found[0][0]); } }} />
        <ul className="mt-2">{found.map(([id, n]) => <li key={id}><button className="w-full rounded p-3 text-left hover:bg-slate-100" onClick={() => go(id)}>{n}</button></li>)}</ul>
        {found.length === 0 && <p className="p-3">No section matches.</p>}
        <form method="dialog"><button className="mt-2 underline">Close</button></form>
      </dialog>
    </>
  );
}

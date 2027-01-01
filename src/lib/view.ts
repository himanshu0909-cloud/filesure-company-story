import type { NormalisedRecord } from "./filings/normalise";
import { toLakhs } from "./filings/units";

export const lakh = (rupees: number) => `${rupees < 0 ? "−" : ""}₹${Math.abs(toLakhs(rupees)).toLocaleString("en-IN", { maximumFractionDigits: 2 })} lakh`;
export const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function describe(raw: NormalisedRecord["raw"]): string {
  switch (raw.form) {
    case "Incorporation": return `Directors: ${raw.directors.join(", ")}. Capital ${lakh(raw.capital_inr)}.`;
    case "Accounts": return `${raw.note === "Revised" ? "Revised accounts" : "Accounts"} for FY${raw.financial_year}: revenue ${raw.revenue}, reported profit ${raw.profit} (${raw.unit}, as filed).`;
    case "Annual return": return `Annual return for FY${raw.financial_year}: ${raw.shareholders} shareholders.`;
    case "Share allotment": return `${raw.shares.toLocaleString("en-IN")} shares allotted, raising ${lakh(raw.raised_inr)}.`;
    case "Loan registered": return `Loan of ${lakh(raw.amount_inr)} registered, lender ${raw.lender || "not named"}.`;
    case "Loan repaid": return `Repayment of ${lakh(raw.amount_inr)} recorded, lender ${raw.lender || "not named"}.`;
    case "Director joined": return `${raw.name} joined as a director.`;
    case "Director left": return `${raw.name} left as a director.`;
  }
}

export type Row = { key: number; id: string; type: string; filed: string; fy: string; details: string; duplicate?: boolean; raw?: object };
export type Filter = { id: string; type: string; fy: string; from: string; to: string };
export const filterRows = (rows: Row[], f: Filter) => rows.filter((r) =>
  r.id.toLowerCase().includes(f.id.trim().toLowerCase()) && (!f.type || r.type === f.type) &&
  (!f.fy || r.fy === f.fy) && (!f.from || r.filed >= f.from) && (!f.to || r.filed <= f.to));

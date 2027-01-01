# A Company's Story

A web page that explains the filing history of Tarangini Packaging Private Limited. **The company and every figure are fictional.**

## Stack
Next.js (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide, Zod, Vitest.

## Commands
    npm install
    npm run dev        # http://localhost:3000
    npm test
    npm run typecheck
    npm run build && npm start

## Architecture
`data/filings.json` → `src/lib/filings/` (all rules and calculations) → `src/components/Story.tsx` (server) → `Charts` and `Explorer` (client). `src/lib/view.ts` only formats and filters.

## Deploy on Vercel
Push to GitHub, import the repository in Vercel, keep the Next.js defaults and deploy. No environment variables are needed.

## AI conversations
Put genuine exported conversation records in `ai-chats/`.

## Data limitations
- "Not in this dataset" does not mean not filed with MCA.
- Filing lateness is not assessed.

`npm install`, `npm test`, `npm run typecheck`. Entry point: `src/lib/filings/index.ts`.

## Loan matching limitations
The filings carry no loan or charge reference, so records are grouped on lender name (ignoring case and spacing) and amount. Any pair is `relationship: "inferred"`, never confirmed.

- Two loans with the same lender and amount cannot be told apart, even if their dates alternate neatly. The group is `unresolved`.
- An ambiguous group gets no chronology check, so an out-of-order date inside it is not reported separately.
- A lender written two ways ("Sample Bank", "Sample Bank Ltd") forms two groups.
- A blank lender matches nothing. A record with no lender field at all is rejected by validation.
- Part repayments, or a repayment amount that differs from the registration, do not match.
- A single ordered pair is reported as `repayment-recorded`. That is still an inference from lender and amount.

## Unit check limitations
A heuristic on revenue only. An alternative reading is offered only for lakhs read as crores, or crores read as lakhs.

## Revision differences
Each superseded version is compared with the selected one. `supersededRole` says whether it is the original or an earlier revision.

## Amounts
Values with a fraction of a rupee, or beyond the safe integer range, reject the whole dataset. JSON parsing itself can round an extremely long number before validation sees it.

## Interface update
Dark theme, Ctrl/Cmd+K section jump, scroll progress, year comparison, timeline and severity filters, explorer sorting and filing drawer.
New files: `src/components/Shell.tsx`, `FilterList.tsx`. Changed: `Story.tsx`, `Charts.tsx`, `Explorer.tsx`, `globals.css`, `src/lib/view.ts` (one optional type field). No dependencies added.
Run: `npm ci`, `npm run dev`. Check: `npm test`, `npm run typecheck`, `npm run build`.

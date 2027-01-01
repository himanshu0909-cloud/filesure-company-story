import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import source from "../data/filings.json";
import { Story } from "../src/components/Story";
import { filterRows } from "../src/lib/view";

const html = renderToStaticMarkup(<Story input={source} />);
const row = (fy: string) => html.match(new RegExp(`<th scope="row"[^>]*>FY(?:<!-- -->)?${fy}</th>.*?</tr>`))![0];

describe("story page", () => {
  it("discloses fictional data and shows figures", () => {
    expect(html).toContain("Fictional data");
    expect(row("2024-25")).toContain("₹1,124.6 lakh");
    expect(row("2019-20")).toContain("−₹22.6 lakh");
  });
  it("shows the missing year as not available", () => {
    expect(row("2020-21")).toContain("Not available");
    expect(row("2020-21")).not.toContain("₹0");
  });
  it("shows warnings, revision and loan uncertainty", () => {
    expect(row("2023-24")).toContain("₹8.91 lakh");
    expect(row("2023-24")).toContain("flagged for review");
    expect(html).toContain("S1166");
    expect(html).toContain("Inferred match");
    expect(html).toContain("Status unresolved");
  });
  it("renders every timeline event", () => expect(html.match(/<li class="mb-4">/g)).toHaveLength(18));
  it("handles empty and invalid data", () => {
    expect(renderToStaticMarkup(<Story input={{ note: "", company: "X", filings: [] }} />)).toContain("No filings are available");
    expect(renderToStaticMarkup(<Story input={{}} />)).toContain("invalid");
  });
});

describe("filing filters", () => {
  const rows = [
    { key: 0, id: "S1", type: "Accounts", filed: "2020-01-01", fy: "2018-19", details: "" },
    { key: 1, id: "S2", type: "Loan repaid", filed: "2021-01-01", fy: "", details: "" },
  ];
  const none = { id: "", type: "", fy: "", from: "", to: "" };
  it.each([
    [{ id: " s2 " }, ["S2"]], [{ type: "Accounts" }, ["S1"]], [{ fy: "2018-19" }, ["S1"]],
    [{ from: "2020-06-01" }, ["S2"]], [{ to: "2020-01-01" }, ["S1"]], [{ id: "zz" }, []],
  ])("%j", (f, ids) => expect(filterRows(rows, { ...none, ...f }).map((r) => r.id)).toEqual(ids));
});

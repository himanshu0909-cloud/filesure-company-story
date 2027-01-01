import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Charts, type Point } from "../src/components/Charts";

const year = (fy: string, gap?: Point["gap"]): Point => ({ fy, revenue: gap ? null : 1, profit: gap ? null : 1, gap });
const selected = (data: Point[]) => [...renderToStaticMarkup(<Charts data={data} />).matchAll(/<option value="([^"]+)" selected=""/g)].map((m) => m[1]);

it("compares the latest two comparable years by default", () => {
  expect(selected([year("2001-02"), year("2002-03"), year("2003-04", "Flagged"), year("2004-05"), year("2005-06", "No data")])).toEqual(["2002-03", "2004-05"]);
});

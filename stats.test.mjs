// The expected numbers come from the separate SQL project (supermarket-sql-analysis).
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { parseCsv, filterRows, kpis, groupBy, daily, niceMax } from "./stats.js";
const rows = parseCsv(readFileSync(new URL("./data.csv", import.meta.url), "utf8"));
test("totals match the SQL project", () => {
  assert.equal(rows.length, 1000);
  const b = Object.fromEntries(groupBy(rows, "branch").map((d) => [d.name[0], Math.round(d.value)]));
  assert.deepEqual(b, { A: 106200, B: 106198, C: 110569 });
});
test("filters match the SQL project", () => {
  assert.equal(Math.round(kpis(filterRows(rows, { month: "2" })).revenue), 97219);
  const m = kpis(filterRows(rows, { type: "Member" }));
  assert.equal(m.invoices, 501); assert.equal(m.basket.toFixed(2), "327.79");
});
test("empty selection does not divide by zero", () => assert.equal(kpis([]).basket, 0));
test("axis top is never below the data", () => { for (const v of [1, 37, 7228, 55000]) assert.ok(niceMax(v) >= v); });
test("days without sales are kept as zero", () => {
  const one = filterRows(rows, { branch: "B · Mandalay", type: "Member" }), d = daily(one, rows);
  assert.equal(d.length, 89); assert.ok(d.some((x) => x.value === 0));
  assert.ok(Math.abs(d.reduce((a, x) => a + x.value, 0) - kpis(one).revenue) < 1e-6);
});

// Pure data functions, shared by the page and the tests.
export function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((line) => {
    const r = Object.fromEntries(line.split(",").map((v, i) => [cols[i], v]));
    const [m, d, y] = r.Date.split("/");
    return {
      branch: `${r.Branch} · ${r.City}`, type: r["Customer type"], line: r["Product line"],
      total: Number(r.Total), rating: Number(r.Rating), hour: Number(r.Time.split(":")[0]),
      month: Number(m), date: `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`,
    };
  });
}
export const filterRows = (rows, f) =>
  rows.filter((r) => (!f.month || r.month === Number(f.month)) && (!f.branch || r.branch === f.branch) && (!f.type || r.type === f.type));
export const sum = (rows) => rows.reduce((a, r) => a + r.total, 0);
export function kpis(rows) {
  const n = rows.length, revenue = sum(rows);
  return { revenue, invoices: n, basket: n ? revenue / n : 0, rating: n ? rows.reduce((a, r) => a + r.rating, 0) / n : 0 };
}
export function groupBy(rows, key) {
  const m = new Map();
  for (const r of rows) m.set(r[key], (m.get(r[key]) ?? 0) + r.total);
  return [...m].map(([name, value]) => ({ name, value }));
}
export function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 8, 10].map((k) => k * p).find((x) => x >= v);
}
// One entry per calendar day between the first and last sale, with 0 on days without sales.
export function daily(rows, from) {
  const totals = new Map(groupBy(rows, "date").map((d) => [d.name, d.value]));
  const dates = from.map((r) => r.date).sort(), out = [];
  if (!dates.length) return out;
  for (let t = Date.parse(dates[0]); t <= Date.parse(dates.at(-1)); t += 864e5) {
    const name = new Date(t).toISOString().slice(0, 10);
    out.push({ name, value: totals.get(name) ?? 0 });
  }
  return out;
}

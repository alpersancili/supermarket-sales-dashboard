import { parseCsv, filterRows, kpis, groupBy, daily, niceMax } from "./stats.js";
const $ = (id) => document.getElementById(id);
const fmt = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const day = (s) => new Date(s + "T00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
function tip(x, y, value, label) {
  const b = document.createElement("b"); b.textContent = value;
  $("tip").replaceChildren(b, label); $("tip").hidden = false;
  $("tip").style.left = Math.max(8, Math.min(x + 12, innerWidth - $("tip").offsetWidth - 8)) + "px";
  $("tip").style.top = Math.max(8, y - 52) + "px";
}
const hide = () => { $("tip").hidden = true; };
function hover(node, value, label) {
  node.addEventListener("pointermove", (e) => tip(e.clientX, e.clientY, value, label));
  node.addEventListener("focus", () => { const r = node.getBoundingClientRect(); tip(r.left + r.width / 2, r.top + 20, value, label); });
  node.addEventListener("pointerleave", hide); node.addEventListener("blur", hide);
}
const svg = (host, w, h, label) => { const s = el("svg", { viewBox: `0 0 ${w} ${h}`, role: "group", "aria-label": label }); host.replaceChildren(s); return s; };

function bars(host, data, label) {          // horizontal bars, value at the tip
  const W = 480, left = 150, right = 62, row = 34, max = Math.max(...data.map((d) => d.value), 1);
  const s = svg(host, W, data.length * row, label);
  data.forEach((d, i) => {
    const y = i * row, w = Math.max(5, (d.value / max) * (W - left - right));
    const hit = el("rect", { x: 0, y, width: W, height: row, class: "hit", tabindex: 0, role: "img", "aria-label": `${d.name}: ${fmt(d.value)}` });
    hover(hit, fmt(d.value), d.name);
    s.append(hit, el("path", { class: "bar", "pointer-events": "none", d: `M${left} ${y + 7}h${w - 4}q4 0 4 4v12q0 4-4 4h${4 - w}z` }),
      el("text", { x: left - 8, y: y + 21, "text-anchor": "end", "pointer-events": "none" }, d.name),
      el("text", { x: left + w + 6, y: y + 21, class: "val", "pointer-events": "none" }, fmt(d.value)));
  });
}
function axis(s, W, H, left, bottom, top) { // three clean y ticks
  for (const k of [0, 0.5, 1]) {
    const y = H - bottom - k * (H - bottom - 10);
    s.append(el("line", { x1: left, x2: W, y1: y, y2: y, stroke: "var(--grid)" }), el("text", { x: left - 8, y: y + 4, "text-anchor": "end" }, fmt(top * k)));
  }
}
function columns(host, data, label) {
  const W = 480, H = 238, left = 52, bottom = 24, top = niceMax(Math.max(...data.map((d) => d.value), 0));
  const s = svg(host, W, H, label), step = (W - left) / data.length, bw = Math.min(24, step - 6);
  axis(s, W, H, left, bottom, top);
  data.forEach((d, i) => {
    const h = Math.max(4, (d.value / top) * (H - bottom - 10)), x = left + i * step + (step - bw) / 2;
    const hit = el("rect", { x: left + i * step, y: 0, width: step, height: H, class: "hit", tabindex: 0, role: "img", "aria-label": `${d.name}:00: ${fmt(d.value)}` });
    hover(hit, fmt(d.value), `${d.name}:00 to ${d.name}:59`);
    s.append(hit, el("path", { class: "bar", "pointer-events": "none", d: `M${x} ${H - bottom}v${4 - h}q0-4 4-4h${bw - 8}q4 0 4 4v${h - 4}z` }),
      el("text", { x: x + bw / 2, y: H - 6, "text-anchor": "middle" }, d.name));
  });
}
function line(host, data, label) {
  const W = host.clientWidth < 600 ? 480 : 1000, H = 250, left = 52, bottom = 24, top = niceMax(Math.max(...data.map((d) => d.value), 0));
  const s = svg(host, W, H, label), x = (i) => left + 6 + (i / Math.max(1, data.length - 1)) * (W - left - 24), y = (v) => H - bottom - (v / top) * (H - bottom - 10);
  axis(s, W, H, left, bottom, top);
  s.append(el("path", { d: data.map((d, i) => `${i ? "L" : "M"}${x(i)} ${y(d.value)}`).join(""), fill: "none", stroke: "var(--s1)", "stroke-width": 2, "stroke-linejoin": "round" }));
  const ticks = Math.min(W < 600 ? 3 : 5, data.length);
  for (let t = 0; t < ticks; t++) {
    const i = Math.round((t / Math.max(1, ticks - 1)) * (data.length - 1));
    s.append(el("text", { x: x(i), y: H - 6, "text-anchor": t === 0 ? "start" : t === ticks - 1 ? "end" : "middle" }, day(data[i].name)));
  }
  const hair = el("line", { y1: 10, y2: H - bottom, stroke: "var(--ink2)", visibility: "hidden" });
  const dot = el("circle", { r: 5, fill: "var(--s1)", stroke: "var(--card)", "stroke-width": 2, visibility: "hidden" });
  const hit = el("rect", { x: left, y: 0, width: W - left, height: H, class: "hit", tabindex: 0, role: "slider", "aria-label": "Daily revenue. Use the left and right arrow keys.", "aria-valuemin": 0, "aria-valuemax": data.length - 1, "aria-valuenow": 0 });
  let cur = 0;
  const show = (i, cx, cy) => {
    cur = Math.max(0, Math.min(data.length - 1, i)); const d = data[cur], r = s.getBoundingClientRect(), k = r.width / W;
    for (const a of ["x1", "x2"]) hair.setAttribute(a, x(cur));
    dot.setAttribute("cx", x(cur)); dot.setAttribute("cy", y(d.value));
    for (const n of [hair, dot]) n.setAttribute("visibility", "visible");
    hit.setAttribute("aria-valuenow", cur); hit.setAttribute("aria-valuetext", `${day(d.name)}: ${fmt(d.value)}`);
    tip(cx ?? r.left + x(cur) * k, cy ?? r.top + y(d.value) * k, fmt(d.value), day(d.name));
  };
  const off = () => { hide(); for (const n of [hair, dot]) n.setAttribute("visibility", "hidden"); };
  hit.addEventListener("pointermove", (e) => { const r = s.getBoundingClientRect(); show(Math.round((((e.clientX - r.left) / r.width) * W - left - 6) / (W - left - 24) * (data.length - 1)), e.clientX, e.clientY); });
  hit.addEventListener("focus", () => show(cur));
  hit.addEventListener("keydown", (e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); show(cur + step); } });
  hit.addEventListener("pointerleave", off); hit.addEventListener("blur", off);
  s.append(hair, dot, hit);
}

const res = await fetch("data.csv");
if (!res.ok) { $("status").textContent = "The sales data could not be loaded. Reload the page to try again."; throw new Error(res.status); }
const rows = parseCsv(await res.text());
for (const b of [...new Set(rows.map((r) => r.branch))].sort()) $("branch").append(new Option(b, b));
function render() {
  hide();
  const r = filterRows(rows, { month: $("month").value, branch: $("branch").value, type: $("type").value }), k = kpis(r);
  $("revenue").textContent = fmt(k.revenue); $("invoices").textContent = fmt(k.invoices);
  $("basket").textContent = fmt(k.basket, 2); $("rating").textContent = fmt(k.rating, 2);
  const by = (key) => groupBy(r, key), desc = (a, b) => b.value - a.value;
  const lines = by("line").sort(desc);
  line($("daily"), daily(r, filterRows(rows, { month: $("month").value })), "Revenue per day");
  bars($("lines"), lines, "Revenue by product line");
  columns($("hours"), by("hour").sort((a, b) => a.name - b.name), "Revenue by hour");
  $("table").replaceChildren(...[...by("branch").sort(desc), ...lines].map((d) => {
    const tr = document.createElement("tr");
    for (const v of [d.name, fmt(d.value), fmt((100 * d.value) / k.revenue, 1) + "%"]) { const td = document.createElement("td"); td.textContent = v; tr.append(td); }
    return tr;
  }));
  $("status").textContent = `${fmt(k.invoices)} of ${fmt(rows.length)} invoices shown.`;
}
for (const id of ["month", "branch", "type"]) $(id).addEventListener("change", render);
let width = innerWidth;
addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; render(); } });
render();

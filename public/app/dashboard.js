// /dashboard: every deal is a line to "Paid in full"; a loose end is a tangle that stops its train.
// The words, stages and money come from /api/me (worked out in src/lib/engine/looseEnds.ts).
import { $, COL, actions, api, esc, inOut, lerp, links, out, payList, short, still, el, track, tween, when, wireButtons } from "./line.js";

const ON_MAP = 5;
let deals = [], order = [], picked = null, trains = new Map(), small = innerWidth < 760, money = { received: 0, coming: 0, late: 0 }, shown = null, last = "", nudged = new Set();
const byId = (id) => deals.find((d) => d.id === id);

// ---------- the map
const rowY = (k) => (small ? 58 + k * 84 : 66 + k * 62);
const X = [0, 250, 405, 560, 715, 870];
function point(k, rows) {
  const y = rowY(k), mid = (rowY(0) + rowY(rows - 1)) / 2;
  return (u) => {
    if (small) return [lerp(18, 330, (u - 1) / 5), y];
    if (u <= 5) { const i = Math.min(4, Math.floor(u)); return [lerp(X[i], X[i + 1], u - i), y]; }
    const t = u - 5, q = 1 - t, e = mid + (k - (rows - 1) / 2) * 7, c = (a, b, g, d) => q * q * q * a + 3 * q * q * t * b + 3 * q * t * t * g + t * t * t * d;
    return [c(870, 950, 975, 1072), c(y, y, e, e)];
  };
}
/** The deals on the map: the most urgent ones, always including the one picked. Rows keep their place while the page is open. */
function onMap() {
  const ids = order.slice(0, ON_MAP);
  if (picked && !ids.includes(picked)) ids[ids.length - 1] = picked;
  return ids.map(byId).filter(Boolean);
}
function build(intro) {
  const map = $("map"), list = onMap(), rows = list.length, old = trains;
  map.innerHTML = "";
  map.setAttribute("viewBox", small ? `0 0 360 ${rows * 84}` : `0 0 1120 ${Math.max(150, 40 + rows * 62)}`);
  if (!small) ["Sent", "Opened", "Accepted", "Started", "Delivered"].forEach((s, i) => {
    el("line", { x1: X[i + 1], x2: X[i + 1], y1: 34, y2: 26 + rows * 62, class: "gr" }, map);
    el("text", { x: X[i + 1], y: 20, "text-anchor": "middle", class: "sta" }, map, s);
  });
  trains = new Map();
  list.forEach((d, k) => {
    const g = el("g", { class: "ln" }, map), y = rowY(k), was = old.get(d.id), at = point(k, rows);
    el("rect", { x: small ? 0 : -14, y: y - (small ? 46 : 31), width: small ? 360 : 1000, height: small ? 80 : 62, rx: 12, class: "hit" }, g);
    const o = { k, at, g, pos: was?.pos ?? (intro && !still ? 1 : d.line.at), amp: was?.amp ?? (intro && !still ? 0 : d.line.loose ? 1 : 0), tone: was?.tone ?? d.line.tone };
    o.rest = el("path", { class: "rest" }, g);
    o.knot = el("path", { class: "knot" }, g);
    o.done = el("path", { class: "dn" }, g);
    o.dots = (small ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]).map((i) => el("circle", { cx: at(i)[0], cy: y, r: small ? 4 : 5.5, class: "dot" }, g));
    el("text", { x: 0, y: small ? y - 24 : y - 2, class: "nm" }, g, short(d.client || d.project, small ? 24 : 21));
    if (small) o.chip = el("text", { x: 356, y: y - 24, "text-anchor": "end", class: "st" }, g);
    else if (d.client) el("text", { x: 0, y: y + 17, class: "wk" }, g, short(d.project, 28));
    o.train = el("g", {}, g);
    const w = Math.max(small ? 62 : 84, d.total.length * (small ? 7.6 : 9.4) + 18), h = small ? 26 : 34;
    o.box = el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2, class: "tb" }, o.train);
    el("text", { y: small ? 4.5 : 5, "text-anchor": "middle", class: "tt" }, o.train, d.total);
    g.addEventListener("click", () => pick(d.id));
    trains.set(d.id, o);
  });
  if (!small) {
    const end = el("g", { id: "end", transform: `translate(1072 ${(rowY(0) + rowY(rows - 1)) / 2})` }, map);
    el("circle", { r: 34, class: "rip" }, end);
    el("circle", { r: 34, fill: "#34d399" }, end);
    el("path", { d: "M-13 0 l9 10 l17 -20", class: "tick" }, end);
    el("text", { y: 58, "text-anchor": "middle", class: "fin" }, end, "Paid in full");
  }
  if (intro && !still) [...trains.entries()].forEach(([id, o], k) => setTimeout(() => {
    const l = byId(id)?.line;
    if (l) tween(o, 450 + l.at * 190, (t) => (o.pos = lerp(1, l.at, inOut(t))), () => l.loose && tween(o, 750, (t) => (o.amp = (1 + 0.35 * Math.sin(t * Math.PI)) * out(t))));
  }, k * 110));
}
function draw(time) {
  for (const [id, o] of trains) {
    const d = byId(id);
    if (!d) continue;
    const c = COL[o.tone], p = o.pos, next = Math.min(6, p + 1), stop = !small && p >= 5 ? lerp(p, next, 0.62) : next;
    o.done.setAttribute("d", track(o.at, 1, Math.max(1.001, p)));
    o.done.setAttribute("stroke", c);
    o.rest.setAttribute("d", p < 6 ? track(o.at, stop, 6) : "");
    o.knot.setAttribute("d", p < 6 ? track(o.at, p, stop, o.amp, small ? 10 : 17, still ? 0 : time, o.k) : "");
    o.knot.setAttribute("stroke", o.amp > 0.03 ? c : "#27314d");
    o.dots.forEach((x, i) => x.setAttribute("stroke", i + 1 <= p + 0.02 ? c : "#4a5675"));
    const [x, y] = o.at(p);
    o.train.setAttribute("transform", `translate(${x} ${y})`);
    o.train.setAttribute("opacity", small ? 1 : Math.max(0, Math.min(1, (5.85 - p) * 4)));
    o.box.setAttribute("fill", c);
    if (o.chip) { o.chip.textContent = d.line.status; o.chip.setAttribute("fill", c); }
    o.g.classList.toggle("on", id === picked);
  }
}
/** Something changed: pull the tangle straight, move the train, then change the colour. */
function move(id) {
  const o = trains.get(id), l = byId(id)?.line;
  if (!o || !l) return;
  const from = o.pos, amp = o.amp, want = l.loose ? (nudged.has(id) ? 0.5 : 1) : 0;
  const settle = () => { o.tone = l.tone; tween(o, 600, (t) => (o.amp = lerp(o.amp, want, out(t)))); };
  if (Math.abs(from - l.at) < 0.01) return tween(o, 600, (t) => (o.amp = lerp(amp, want, out(t))), settle);
  tween(o, amp ? 600 : 1, (t) => (o.amp = amp * (1 - out(t))), () => {
    o.tone = l.tone;
    tween(o, 1000, (t) => (o.pos = lerp(from, l.at, inOut(t))), () => {
      settle();
      const end = $("end");
      if (l.at === 6 && end && !still) { end.classList.remove("ring"); end.getBoundingClientRect(); end.classList.add("ring"); }
    });
  });
}

// ---------- the words
const rupees = (p) => "₹" + (p / 100).toLocaleString("en-IN", { maximumFractionDigits: p % 100 ? 2 : 0 });
function count() {
  const n = deals.filter((d) => d.line.loose).length, e = $("n"), v = n ? String(n) : "No";
  if (e.textContent !== v) {
    const first = !e.textContent;
    e.textContent = v;
    if (!still && !first) e.animate([{ transform: "rotateX(90deg)", opacity: 0.2 }, { transform: "rotateX(-14deg)", opacity: 1, offset: 0.65 }, { transform: "none" }], { duration: 480, easing: "ease-out" });
  }
  $("w").textContent = n === 1 ? "loose end" : "loose ends";
  const from = shown ?? { received: 0, coming: 0, late: 0 };
  tween($("nums"), 700, (t) => {
    shown = {};
    for (const k of ["received", "coming", "late"]) { shown[k] = t === 1 ? money[k] : Math.round(lerp(from[k], money[k], out(t)) / 100) * 100; $(k).textContent = rupees(shown[k]); }
  });
  $("late").parentNode.classList.toggle("clear", !money.late);
}
function words(animate) {
  const d = byId(picked);
  if (!d) return;
  $("pan").style.setProperty("--c", COL[d.line.tone]);
  $("say").innerHTML = `<mark>${esc(d.line.say[0])}</mark>${esc(d.line.say[1])}`;
  $("why").textContent = nudged.has(d.id) && d.line.loose ? `Reminder copied. This stays a loose end until ${d.client?.split(" ")[0] || "the client"} acts.` : d.line.why;
  $("btn").innerHTML = actions(d).join("");
  $("det").innerHTML = `<h2>${esc(d.project)}</h2><p class="m">${d.client ? esc(d.client) + " · " : ""}${esc(d.total)} · sent ${when(d.sentAt)}</p>${payList(d)}${links(d)}`;
  $("rows").innerHTML = order.map(byId).filter(Boolean).map((x) => `<button type="button" class="br" data-pick="${esc(x.id)}" aria-pressed="${x.id === picked}"><i style="background:${COL[x.line.tone]}"></i><span><b>${esc(x.client || x.project)}</b><small>${x.client ? esc(x.project) : ""}</small></span><span class="nx">${esc(x.line.next)}</span><span class="pill p-${x.line.tone}">${esc(x.line.status)}</span><span class="fig">${esc(x.total)}</span></button>`).join("");
  if (animate && !still) for (const id of ["pin", "det"]) $(id).animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
}
function pick(id) {
  if (id === picked) return;
  const before = onMap().map((d) => d.id).join();
  picked = id;
  if (onMap().map((d) => d.id).join() !== before) build(false);
  const focus = document.activeElement?.dataset?.pick;
  words(true);
  if (focus) document.querySelector(`[data-pick="${CSS.escape(focus)}"]`)?.focus();
}

// ---------- loading: every 10 seconds, and the page only changes when something did
async function load() {
  if (document.hidden) return;
  const r = await api("/api/me"), note = $("note");
  if (!r) { note.textContent = "Offline. Showing the last update."; return; }
  if (!r.ok) { location.href = "/login"; return; }
  if (note.textContent.startsWith("Offline")) note.textContent = "";
  const now = JSON.stringify(r);
  if (now === last) return;
  const first = !last, before = new Map(deals.map((d) => [d.id, d.line]));
  last = now;
  deals = r.deals;
  money = r.money;
  $("who").textContent = r.email;
  $("demo").hidden = !r.demo;
  $("load").hidden = true;
  $("empty").hidden = deals.length > 0;
  $("full").hidden = $("board").hidden = !deals.length;
  if (!deals.length) return;
  const known = order.filter(byId), fresh = deals.map((d) => d.id).filter((id) => !known.includes(id));
  const changedRows = first || fresh.length || known.length !== order.length;
  order = first ? fresh : [...fresh, ...known];
  if (!byId(picked)) picked = order[0];
  if (changedRows) build(first);
  else for (const d of deals) { const b = before.get(d.id); if (b && (b.at !== d.line.at || b.loose !== d.line.loose || b.tone !== d.line.tone)) { nudged.delete(d.id); move(d.id); } }
  count();
  words(false);
}

document.addEventListener("click", (e) => { const b = e.target.closest("[data-pick]"); if (b) { pick(b.dataset.pick); if (small) $("pan").scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); } });
document.addEventListener("copied", (e) => { if (e.target.dataset.remind && picked) { nudged.add(picked); move(picked); $("why").textContent = `Reminder copied. This stays a loose end until ${byId(picked)?.client?.split(" ")[0] || "the client"} acts.`; } });
wireButtons(byId, load, (t) => ($("note").textContent = t));
addEventListener("resize", () => { if (small !== innerWidth < 760) { small = !small; if (deals.length) build(false); } });
(function loop(t) { if (!document.hidden) draw(t); requestAnimationFrame(loop); })(0);

// Proposals shared from this device before signing in join the account.
async function claimLocal() {
  let all = {};
  try { all = JSON.parse(localStorage.getItem("briefready.deals.v1") || "{}"); } catch { /* storage blocked */ }
  const mine = Object.values(all).map((d) => d && d.shared).filter((s) => s && !byId(s.id));
  let n = 0;
  for (const s of mine) if ((await api("/api/me/deals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: s.id, ownerKey: s.ownerKey }) }))?.ok) n++;
  if (n) { await load(); $("note").textContent = `Added ${n} proposal${n > 1 ? "s" : ""} made on this device.`; }
}
load().then(() => $("demo").hidden && claimLocal());
setInterval(load, 10000);
document.addEventListener("visibilitychange", load);

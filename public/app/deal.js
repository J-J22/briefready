// /dashboard/:id: one deal in full: its line, what to do now, and the story from the first message
// to the last payment. Data from /api/me/deals/:id, checked again every 10 seconds.
import { $, COL, actions, api, esc, inOut, lerp, links, out, payList, still, el, track, tween, when, wireButtons } from "./line.js";

const id = location.pathname.split("/").pop(), NAMES = ["Sent", "Opened", "Accepted", "Started", "Delivered", "Paid"];
let d = null, data = null, last = "", small = innerWidth < 760, pos = 1, amp = 0, tone = "ok", briefing, copied = false;
const o = {}, first = () => d.client?.trim().split(/\s+/)[0] || "the client";

// ---------- the line
const X = (u) => (small ? lerp(24, 336, (u - 1) / 5) : lerp(44, 1066, (u - 1) / 5));
const at = (u) => [X(u), small ? 40 : 56];
/** The date under each station, from the deal's record. */
function dates() {
  const s = d.status, paid = d.payments.map((p) => p.paidAt).filter(Boolean), due = d.payments.find((p) => p.due && !p.paidAt);
  return [d.sentAt, s.opened, s.accepted?.at, s.received, s.delivered].map(when).concat(d.line.at === 6 ? when(paid.at(-1)) : due ? `Due ${when(due.due)}` : "");
}
function build() {
  const v = $("trk"), y = at(1)[1], ds = dates();
  v.innerHTML = "";
  v.setAttribute("viewBox", small ? "0 0 360 92" : "0 0 1112 128");
  o.rest = el("path", { class: "rest" }, v); o.knot = el("path", { class: "knot" }, v); o.done = el("path", { class: "dn" }, v);
  o.dots = [1, 2, 3, 4, 5].map((i) => el("circle", { class: "dot", cx: X(i), cy: y, r: small ? 4.5 : 8 }, v));
  const r = small ? 13 : 27;
  o.rip = el("circle", { class: "rip", cx: X(6), cy: y, r }, v);
  o.end = el("circle", { cx: X(6), cy: y, r }, v);
  o.tick = el("path", { class: "tick", transform: `translate(${X(6)} ${y}) scale(${small ? 0.42 : 0.85})`, d: "M-13 0 l9 10 l17 -20" }, v);
  o.train = el("g", {}, v);
  o.dot = el("circle", { class: "tb", r: small ? 11 : 21 }, o.train);
  el("text", { class: "tt", y: small ? 4 : 6, "text-anchor": "middle" }, o.train, "₹");
  NAMES.forEach((s, i) => {
    if (small && i % 2 && i !== 5) return;
    el("text", { class: "sl", x: X(i + 1), y: small ? 72 : 104, "text-anchor": i === 5 && small ? "end" : "middle", dx: i === 5 && small ? 20 : 0 }, v, s);
    if (!(small && i === 4 && d.line.at !== 5)) el("text", { class: "sd", x: X(i + 1), y: small ? 86 : 122, "text-anchor": i === 5 && small ? "end" : "middle", dx: i === 5 && small ? 20 : 0 }, v, ds[i] || "");
  });
}
function draw(time) {
  const c = COL[tone], next = Math.min(6, pos + 1), full = pos > 5.98;
  o.done.setAttribute("d", track(at, 1, Math.max(1.001, pos)));
  o.done.setAttribute("stroke", c);
  o.rest.setAttribute("d", full ? "" : track(at, amp > 0.03 ? next : pos, 6));
  o.knot.setAttribute("d", full || amp < 0.004 ? "" : track(at, pos, next, amp, small ? 11 : 27, still ? 0 : time));
  o.knot.setAttribute("stroke", c);
  o.dots.forEach((x, i) => x.setAttribute("stroke", i + 1 <= pos + 0.02 ? c : "#4a5675"));
  o.end.setAttribute("fill", full ? "#34d399" : "#141c36");
  o.tick.setAttribute("stroke", full ? "#04271b" : "#4a5675");
  o.train.setAttribute("transform", `translate(${X(pos)} ${at(1)[1]})`);
  o.train.setAttribute("opacity", full ? 0 : 1);
  o.dot.setAttribute("fill", c);
}
function move() {
  const l = d.line, from = pos, a = amp, want = l.loose ? (copied ? 0.5 : 1) : 0;
  const settle = () => { tone = l.tone; const b = amp; tween(o, 600, (t) => (amp = lerp(b, want, out(t)))); };
  if (from === l.at) return settle();
  tween(o, a ? 600 : 1, (t) => (amp = a * (1 - out(t))), () => {
    tone = l.tone;
    tween(o, 1000, (t) => (pos = lerp(from, l.at, inOut(t))), () => {
      settle();
      if (l.at === 6 && !still) o.rip.animate([{ opacity: 0.9, transform: "scale(1)" }, { opacity: 0, transform: "scale(2.2)" }], { duration: 900, iterations: 2 });
    });
  });
}

// ---------- the words
/** The client's message with the parts the brief quoted marked (code finds them, word for word). */
function marked(text, quotes) {
  const spans = quotes.map((q) => [text.toLowerCase().indexOf(q.toLowerCase()), q.length]).filter((s) => s[0] >= 0 && s[1] > 1).sort((a, b) => a[0] - b[0]);
  let html = "", i = 0;
  for (const [s, n] of spans) if (s >= i) { html += esc(text.slice(i, s)) + `<mark>${esc(text.slice(s, s + n))}</mark>`; i = s + n; }
  return html + esc(text.slice(i));
}
const said = (label, text, quotes) => {
  const body = `<p>${marked(text, quotes)}</p>`;
  return `<div class="say"><b>${label}</b>${text.length > 420 ? `<details><summary>${esc(text.slice(0, 160).trim())}… <u>Read it all</u></summary>${body}</details>` : body}</div>`;
};
/** One thing that happened: the day, a dot for who did it, what, and where to see it. */
const step = (kind, day, text, href, label, blank = true) => `<li class="${kind}"><time>${day}</time><span>${text}</span>${href ? `<a href="${esc(href)}"${blank ? ' target="_blank" rel="noreferrer"' : ""}>${esc(label)}</a>` : ""}</li>`;
/** With saving off, the brief may still be in this browser: read it from there, send it nowhere. */
function fromThisBrowser() {
  const ls = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) || v; } catch { return v; } };
  const scopeId = Object.entries(ls("briefready.deals.v1", {})).find(([, x]) => x?.shared?.id === id)?.[0];
  const scope = ls("briefready.scopes.v1", []).find((s) => s.id === scopeId);
  if (!scope) return null;
  const check = ls("briefready.recent.v1", []).find((c) => c.id === ls("briefready.scopeChecks.v1", {})[scopeId]);
  return { request: check?.request || scope.request, replies: check?.replies || [], call: check?.origin === "call", quotes: (scope.items || []).flatMap((i) => (i.quote?.text ? [i.quote.text] : [])), lockedAt: scope.lockedAt, revisions: { used: scope.revisionsUsed, allowed: scope.revisionsAllowed }, open: `/check#open=scope:${scopeId}`, local: true };
}
function story() {
  const b = briefing, told = b?.request;
  const talk = !told ? "" : said(b.call ? `The call with ${esc(first())}` : `${esc(d.client ? first() + "’s" : "The client’s")} first message`, b.request, b.quotes)
    + b.replies.map((r, i) => said(b.replies.length > 1 ? `Reply ${i + 1}` : `${esc(d.client ? first() + "’s" : "Their")} reply`, r, b.quotes)).join("");
  $("start").innerHTML = told ? `${b.local ? '<p class="m tip">These messages are only in this browser. <a href="/dashboard#work">Save them to your account</a> to see them on any device.</p>' : ""}${talk}${talk.includes("<mark>") ? '<p class="m key"><mark>Green</mark> marks the words used in your agreement.</p>' : ""}`
    : '<p class="m tip">The first message isn’t saved in your account, so the story starts at the proposal. Turn on <a href="/dashboard#work">Save my briefs and scopes</a> to keep it here next time.</p>';
  $("log").innerHTML = (told && b.lockedAt ? step("yo", when(b.lockedAt), `You agreed the scope${b.revisions?.allowed ? `<small>${b.revisions.used} of ${b.revisions.allowed} rounds of changes used</small>` : ""}`, b.open, "Open scope", false) : "")
    + data.steps.map((x) => step({ you: "yo", client: "cl", money: "mo" }[x.kind], when(x.at), esc(x.text), x.link?.href, x.link?.label)).join("")
    + (d.line.at < 6 ? step("nxt", "Next", esc(d.line.next)) : "");
}
function words() {
  const m = data.more, yes = Boolean(d.status.accepted), open = new Set([...document.querySelectorAll("details[open][id]")].map((x) => x.id));
  document.title = `${d.client || d.project} · BriefReady`;
  $("full").style.setProperty("--c", COL[d.line.tone]);
  $("who").textContent = data.email;
  $("av").textContent = (d.client || d.project).split(/\s+/).slice(0, 2).map((w) => [...w][0]?.toUpperCase() || "").join("");
  $("nm").textContent = d.client || d.project;
  $("pj").textContent = d.client ? d.project : "";
  $("tt").textContent = d.total;
  $("st").textContent = d.line.status;
  $("say").innerHTML = `<mark>${esc(d.line.say[0])}</mark>${esc(d.line.say[1])}`;
  $("why").textContent = copied && d.line.loose ? `Reminder copied. This stays a loose end until ${first()} acts.` : d.line.why;
  $("btn").innerHTML = actions(d).join("");
  $("pay").innerHTML = payList(d);
  $("msgw").hidden = !(d.line.loose && d.nudge?.message);
  $("msg").textContent = $("cp").dataset.copy = d.nudge?.message || "";
  $("ah").textContent = yes ? "What you agreed" : "What you offered";
  const item = (x) => `<li><b>${esc(x.c)}</b>${x.q ? `<q title="The client's own words">${esc(x.q)}</q>` : ""}</li>`;
  $("agreed").innerHTML = `<div class="ag"><ul class="sc">${m.work.map(item).join("")}${m.also.map(item).join("")}</ul><dl>${m.facts.concat(m.notIncluded.length ? [["Not included", m.notIncluded.join(", ")]] : []).map((f) => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join("")}</dl></div>
<div class="ag"><details id="price"><summary>Price: ${esc(d.total)}</summary><dl>${m.price.map((f) => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join("")}</dl></details><details id="terms"><summary>All ${m.terms.length} terms, in plain words</summary><ol>${m.terms.map((t) => `<li><b>${esc(t.heading)}.</b> ${esc(t.plain)}</li>`).join("")}</ol></details></div>`;
  for (const k of open) if ($(k)) $(k).open = true;
  const made = d.payments.filter((p) => p.invoice);
  $("docs").innerHTML = links(d) + (made.length ? `<ul class="pm">${made.map((p) => `<li><div class="ph"><b>${esc(p.invoice)}</b><span class="m">${esc(p.doc)}, ${esc(p.amount)}</span><a href="/i/${esc(d.id)}/${p.n}" target="_blank" rel="noreferrer">Open or save as PDF</a></div></li>`).join("")}</ul>` : "");
  story();
}

// ---------- loading
async function load() {
  if (document.hidden) return;
  const r = await api(`/api/me/deals/${encodeURIComponent(id)}${briefing === undefined ? "?briefing=1" : ""}`), note = $("note");
  if (!r) { if (d) note.textContent = "Offline. Showing the last update."; else $("load").textContent = "You seem to be offline. Trying again soon."; return; }
  if (!r.ok) {
    if (/sign in/i.test(r.error)) { location.href = "/login"; return; }
    if (!d) $("load").textContent = r.error || "Something went wrong. Trying again soon.";
    return;
  }
  if (note.textContent.startsWith("Offline")) note.textContent = "";
  if (briefing === undefined) briefing = r.briefing ?? fromThisBrowser();
  const now = JSON.stringify([r.deal, r.steps]);
  if (now === last) return;
  const was = d?.line;
  last = now; data = r; d = r.deal;
  if (was && (was.at !== d.line.at || was.loose !== d.line.loose)) copied = false;
  words();
  build();
  if (!was) {
    $("load").hidden = true; $("full").hidden = $("board").hidden = false;
    tone = d.line.tone; pos = still ? d.line.at : 1; amp = still && d.line.loose ? 1 : 0;
    loop(0);
    if (!still) tween(o, 450 + d.line.at * 200, (t) => (pos = lerp(1, d.line.at, inOut(t))), () => d.line.loose && tween(o, 700, (t) => (amp = out(t) * (1 + 0.3 * Math.sin(Math.PI * t)))));
  } else move();
}
function loop(t) { if (!document.hidden) draw(t); requestAnimationFrame(loop); }
document.addEventListener("copied", (e) => { if (e.target.dataset.remind) { copied = true; move(); $("why").textContent = `Reminder copied. This stays a loose end until ${first()} acts.`; } });
wireButtons(() => d, load, (t) => ($("note").textContent = t));
addEventListener("resize", () => { if (d && small !== innerWidth < 760) { small = !small; build(); } });
load();
setInterval(load, 10000);
document.addEventListener("visibilitychange", load);
api("/api/me").then((r) => {
  if (!r?.ok || r.deals.length < 2) return;
  const i = r.deals.findIndex((x) => x.id === id), n = r.deals[(i + 1) % r.deals.length];
  $("nx").href = `/dashboard/${n.id}`; $("nx").textContent = `Next: ${n.client || n.project} →`; $("nx").hidden = false;
});

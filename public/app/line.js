// Drawing for the deals map and the deal page: lines, tangles, trains and small helpers.
export const COL = { late: "#ff7066", wait: "#fdb022", ok: "#34d399", none: "#8b97b3" };
export const $ = (id) => document.getElementById(id);
export const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const lerp = (a, b, t) => a + (b - a) * t;
export const out = (x) => 1 - (1 - x) ** 3;
export const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
export const when = (t) => (t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "");

export function el(tag, attrs, parent, text) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
}

/** Runs f(0…1) over ms, then `after`. A new tween on the same owner replaces the old one. */
export function tween(owner, ms, f, after) {
  const id = (owner.tw = (owner.tw || 0) + 1);
  if (still || document.hidden) { f(1); after?.(); return; }
  const start = performance.now();
  const step = (now) => {
    if (owner.tw !== id) return;
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    f(t);
    if (t < 1) requestAnimationFrame(step);
    else after?.();
  };
  step(start);
}

/** The path from station a to station b along `at(u)`; amp 0 = straight, 1 = fully tangled. */
export function track(at, a, b, amp = 0, radius = 17, time = 0, phase = 0) {
  const n = amp > 0.004 ? 170 : 90;
  let d = "";
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let [x, y] = at(lerp(a, b, t));
    if (amp > 0.004) {
      const r = radius * amp * Math.sin(Math.PI * t) ** 1.15, turn = 6 * Math.PI * t + Math.sin(time / 900 + phase) * 0.35;
      x -= r * Math.sin(turn);
      y -= r * Math.cos(turn) * (0.92 + 0.1 * Math.sin(time / 700 + phase * 2));
    }
    d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  return d;
}

export async function api(url, opts) {
  try { return await (await fetch(url, opts)).json(); } catch { return null; }
}

/** Copy, mark received, mark delivered: the buttons both pages share. `find(id)` gives the deal, `done(id)` reloads. */
export function wireButtons(find, done, say) {
  document.addEventListener("click", async (ev) => {
    const c = ev.target.closest("[data-copy]");
    if (c) {
      const label = c.textContent;
      try {
        await navigator.clipboard.writeText(c.dataset.copy);
        c.textContent = "Copied ✓";
        setTimeout(() => (c.textContent = label), 1500);
        c.dispatchEvent(new CustomEvent("copied", { bubbles: true }));
      } catch { prompt("Copy this:", c.dataset.copy); }
      return;
    }
    const b = ev.target.closest("[data-act]");
    if (!b) return;
    const d = find(b.dataset.id), act = b.dataset.act, n = Number(b.dataset.n);
    const ask = act === "delivered"
      ? "Mark the work as delivered today? The client sees this, and the payment due date counts from today."
      : "Has this money arrived in your account? This goes on the deal's record and can't be undone.";
    if (!d || !confirm(ask)) return;
    b.disabled = true;
    const r = await api(`/api/deals/${d.id}/${act}`, { method: "POST", headers: { "Content-Type": "application/json", "x-owner-key": d.key }, body: JSON.stringify(act === "received" ? { key: d.key, n } : {}) });
    b.disabled = false;
    if (r?.ok) done(d.id);
    else say(r?.error || "Couldn't save. Try again.");
  });
  $("out").addEventListener("click", async () => { await api("/api/auth/logout", { method: "POST" }); location.href = "/login"; });
}

const act = (d, a, n, t, cls = "") => `<button class="btn ${cls}" type="button" data-act="${a}" data-id="${esc(d.id)}" data-n="${n}">${t}</button>`;

/** What to do now, most useful first. */
export function actions(d) {
  const open = d.payments.find((p) => !p.paidAt), out = [];
  if (d.line.loose && d.nudge?.message) out.push(`<button class="btn" type="button" data-copy="${esc(d.nudge.message)}" data-remind="1">Copy reminder</button>`);
  if (d.stage === "paid") out.push(act(d, "received", 1, "It arrived"));
  else if (d.status.accepted && open && (d.status.delivered || !open.afterDelivery)) out.push(act(d, "received", open.n, d.line.tone === "late" ? "It's paid" : "Mark received"));
  if (d.status.accepted && !d.status.delivered && d.line.at === 4) out.push(act(d, "delivered", 0, "Mark delivered"));
  return out.map((x, i) => x.replace('class="btn', `class="btn ${i ? "gh" : "mt"}`));
}

/** The payment list, with the invoice for each part. */
export function payList(d) {
  if (!d.status.accepted) return `<p class="m">Nothing to pay until ${esc(d.client?.split(" ")[0] || "the client")} accepts${d.payments.length ? `. Then: ${d.payments.map((p) => `${esc(p.amount)} ${p.afterDelivery ? "after delivery" : "before work starts"}`).join(", ")}` : ""}.</p>`;
  return `<ul class="pm">${d.payments.map((p) => {
    const [name, ...rest] = p.title.split(", "), late = !p.paidAt && p.overdueDays > 0;
    const state = p.paidAt ? ["ok", `Received ${when(p.paidAt)}`] : late ? ["late", `${p.overdueDays} ${p.overdueDays === 1 ? "day" : "days"} late`]
      : ["none", p.due ? `Due ${when(p.due)}` : p.afterDelivery ? "After delivery" : "Before work starts"];
    const note = late && p.interest ? `About ${esc(p.interest)} interest so far (MSMED Act estimate)` : late ? esc(rest.join(", ").replace(/^./, (c) => c.toUpperCase())) : "";
    const doc = p.invoice ? `<a class="btn" href="/i/${esc(d.id)}/${p.n}" target="_blank" rel="noreferrer">Open ${esc(p.invoice)}</a>`
      : p.doc === "Receipt voucher" && !p.paidAt ? ""
      : `<a class="btn" href="/i/${esc(d.id)}/${p.n}/new#key=${esc(d.key)}" target="_blank" rel="noreferrer">Make ${esc(p.doc.toLowerCase())}</a>`;
    return `<li><div class="ph"><b>${esc(name)}</b><span class="pill p-${state[0]}">${state[1]}</span><b class="fig">${esc(p.amount)}</b></div>${note ? `<p class="m">${note}</p>` : ""}<div class="acts">${p.paidAt ? "" : act(d, "received", p.n, "Mark received")}${doc}</div></li>`;
  }).join("")}</ul>`;
}

export const links = (d) => `<div class="acts"><a class="btn" href="${esc(d.editLink)}" target="_blank" rel="noreferrer">Open proposal</a><button class="btn" type="button" data-copy="${esc(d.link)}">Copy client link</button><a class="btn" href="/v/${esc(d.id)}" target="_blank" rel="noreferrer">Verify record</a>${d.status.delivered && d.stage !== "complete" ? act(d, "delivered", 0, "Delivered again") : ""}</div>`;

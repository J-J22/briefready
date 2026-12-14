// G. Proposal presentation + website mockup.
//
// One self-contained .html file the freelancer can send with the deal link: an animated,
// slide-by-slide walk through the deal (project, scope in the client's own words, a sample
// mockup, price, key terms, Accept). Everything comes from the deal: the mockup only shows pages
// and sections that are in the agreed scope, and it is labelled as a sample look, not the design.
//
// Text from clients is untrusted: every string is HTML-escaped, there are no scripts from
// outside, no fonts or images from the network, and links are limited to the deal page URL.

import type { Deal } from "./deal";
import { dealTotals, formatDate, formatINR } from "./deal";
import { buildContract, termLines } from "./contract";
import { resolveTheme, validateTheme, type Palette, type PresetId, type Theme } from "./theme";
import { upiLink } from "./deal";
import { formatPaise, istDay, owed, payable } from "./payments";
import { LANGUAGES, type Lang } from "./explain";
import { brandHtml, logoSvg } from "./brand";

export type MockStyle = PresetId; // kept for older callers: a preset name
export type Mockup = {
  kind: "browser" | "phone" | "brand" | "none";
  title: string; // project name shown in the mockup
  pages: string[]; // tabs (website) or screens (app)
  sections: string[]; // blocks on the first page, from the scope lines
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const PAGE_WORDS = ["home", "about", "menu", "gallery", "contact", "services", "portfolio", "work", "shop", "store", "blog", "team", "pricing", "booking", "faq", "testimonials", "careers", "products"];
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** The mockup, from the agreed scope only. */
export function buildMockup(deal: Deal): Mockup {
  const text = [deal.p, ...deal.d.map((x) => `${x.c} ${x.q ?? ""}`)].join(" ").toLowerCase();
  // Pages in the order the client named them.
  const at = (w: string) => text.search(new RegExp(`\\b${w}\\b`));
  const found = PAGE_WORDS.filter((w) => at(w) >= 0).sort((x, y) => at(x) - at(y));
  // "A website for a bakery, showing the menu" → "Bakery"; otherwise the project line itself.
  const short = deal.p.match(/\b(?:for|of)\s+(?:a|an|the|my|our|his|her|their)?\s*([^,.;]{2,40})/i)?.[1]?.trim();
  const title = cap(short ?? deal.p.replace(/^(?:a|an|the)\s+/i, ""));
  const scopeLines = deal.d.map((x) => x.c).filter((c) => c !== deal.p);
  if (deal.t === "website" || deal.t === "landing") {
    const pages = (deal.t === "landing" ? [] : found.length ? (found.includes("home") ? found : ["home", ...found]).map(cap) : ["Home", "About", "Contact"]).slice(0, 6);
    return { kind: "browser", title, pages, sections: [...scopeLines, ...pages.slice(1)].slice(0, 6) };
  }
  if (deal.t === "app") return { kind: "phone", title, pages: (found.length ? found.map(cap) : ["Home", "Profile"]).slice(0, 4), sections: scopeLines.slice(0, 4) };
  if (deal.t === "branding" || deal.t === "design") return { kind: "brand", title, pages: [], sections: scopeLines.slice(0, 4) };
  return { kind: "none", title, pages: [], sections: [] };
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Older callers pass a style name and a brand colour; newer ones a whole Theme. */
function paletteOf(theme?: Theme | MockStyle, brand?: string): Palette {
  const t: Theme = typeof theme === "string" ? { preset: theme } : validateTheme(theme ?? { preset: "clean" });
  if (brand && HEX.test(brand)) t.accent = brand;
  return resolveTheme(t);
}

/** The mockup as an HTML fragment (for an iframe srcdoc on the deal page, or inside the presentation). */
export function mockupHtml(m: Mockup, theme: Theme | MockStyle = "clean", brand?: string): string {
  if (m.kind === "none") return "";
  const s = paletteOf(theme, brand);
  const r = s.radius;
  const anim = s.motion ? "opacity:0;animation:mkIn .6s ease forwards" : "";
  const block = (t: string, i: number) =>
    `<div class="mk-sec" style="animation-delay:${0.15 * i + 0.3}s"><div class="mk-img"></div><div><b>${esc(t)}</b><i></i><i class="s"></i></div></div>`;
  const css = `.mk{font-family:${s.body};color:${s.ink};background:${s.bg};border-radius:${r + 4}px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.18);width:100%;max-width:820px;margin:0 auto}
.mk h3{font-family:${s.head}}
.mk-bar{display:flex;gap:6px;align-items:center;padding:10px 14px;background:${s.soft}}.mk-bar span{width:10px;height:10px;border-radius:50%;background:#d0d4da}
.mk-url{flex:1;margin-left:10px;height:18px;border-radius:9px;background:${s.bg};opacity:.8}
.mk-nav{display:flex;flex-wrap:wrap;gap:18px;padding:14px 22px;font-size:13px;border-bottom:1px solid ${s.soft}}.mk-nav b{color:${s.accent};margin-right:auto}
.mk-hero{padding:34px 22px;background:linear-gradient(120deg,${s.accent}22,transparent)}.mk-hero h3{margin:0 0 8px;font-size:26px}.mk-hero p{margin:0;opacity:.7;font-size:13px}
.mk-btn{display:inline-block;margin-top:14px;padding:8px 16px;border-radius:${r}px;background:${s.accent};color:${s.onAccent};font-size:12px}
.mk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;padding:18px 22px 24px}
.mk-sec{background:${s.soft};border-radius:${r}px;padding:10px;font-size:12px;${anim}}
.mk-img{height:64px;border-radius:${Math.max(2, r - 3)}px;background:repeating-linear-gradient(45deg,${s.accent}33 0 8px,${s.accent}1a 8px 16px);margin-bottom:8px}
.mk-sec i{display:block;height:6px;border-radius:3px;background:${s.ink}22;margin-top:6px}.mk-sec i.s{width:60%}
.mk-phone{width:260px;margin:auto;border-radius:34px;border:10px solid #1d2330;overflow:hidden;background:${s.bg};color:${s.ink};font-family:${s.body}}
.mk-tabs{display:flex;justify-content:space-around;padding:10px;font-size:11px;background:${s.soft}}
.mk-brand{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;max-width:620px;margin:0 auto;font-family:${s.body}}
.mk-tile{border-radius:${r + 2}px;padding:22px;background:${s.soft};color:${s.ink};min-height:110px;${anim}}
.mk-logo{font-size:30px;font-weight:800;color:${s.accent};font-family:${s.head}}.mk-sw{display:flex;gap:8px}.mk-sw span{width:34px;height:34px;border-radius:${r}px}
.mk-note{text-align:center;font-size:11px;opacity:.65;margin-top:10px}
@keyframes mkIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.mk-sec,.mk-tile{animation:none;opacity:1}}`;
  const secs = (m.sections.length ? m.sections : ["Your content here"]).map(block).join("");
  let body = "";
  if (m.kind === "browser") {
    body = `<div class="mk"><div class="mk-bar"><span></span><span></span><span></span><div class="mk-url"></div></div>
<div class="mk-nav"><b>${esc(m.title)}</b>${m.pages.map((p) => `<span>${esc(p)}</span>`).join("")}</div>
<div class="mk-hero"><h3>${esc(m.title)}</h3><p>${esc(m.pages.length ? m.pages.join(" · ") : "One page")}</p><span class="mk-btn">Contact us</span></div>
<div class="mk-grid">${secs}</div></div>`;
  } else if (m.kind === "phone") {
    body = `<div class="mk-phone"><div class="mk-hero"><h3>${esc(m.title)}</h3><span class="mk-btn">Get started</span></div><div class="mk-grid">${secs}</div><div class="mk-tabs">${m.pages.map((p) => `<span>${esc(p)}</span>`).join("")}</div></div>`;
  } else {
    body = `<div class="mk-brand"><div class="mk-tile" style="animation-delay:.2s"><div class="mk-logo">${esc(m.title.split(/\s+/).slice(0, 2).join(" "))}</div><small>Logo direction</small></div>
<div class="mk-tile" style="animation-delay:.35s"><div class="mk-sw"><span style="background:${s.accent}"></span><span style="background:${s.ink}"></span><span style="background:${s.soft};border:1px solid #ccc"></span></div><small>Colours</small></div>
<div class="mk-tile" style="animation-delay:.5s"><b style="font-size:20px;font-family:${s.head}">Aa</b><br><small>Type pairing</small></div>
<div class="mk-tile" style="animation-delay:.65s">${m.sections.map((x) => esc(x)).join("<br>") || "Deliverables"}</div></div>`;
  }
  return `<style>${css}</style>${body}<p class="mk-note">Sample look to show the idea. The final design comes after the advance.</p>`;
}

/** A safe link: only http(s) URLs, otherwise no link. */
function safeLink(url?: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** "Read this in हिन्दी": the client's language first, all of them in the list. */
function languagePicker(first?: Lang | null): string {
  const all = Object.entries(LANGUAGES) as [Lang, (typeof LANGUAGES)[Lang]][];
  return `<div class="lang"><label for="lang">Explain it in</label><select id="lang"><option value="">English</option>${all.sort(([a], [b]) => Number(b === first) - Number(a === first)).map(([id, l]) => `<option value="${id}" lang="${id}">${l.own} (${l.name})</option>`).join("")}</select>${first ? `<button class="ghost" type="button" id="langgo" data-l="${first}" lang="${first}">${LANGUAGES[first].own}</button>` : ""}</div><div class="tr" id="langnote" role="status" hidden></div>`;
}

/** Hosted mode (`/p/<id>`): Accept and Pay happen on the page itself, and the freelancer sees it live. */
export type Hosted = {
  id: string; // short deal id (validated by the route)
  status: { accepted: { name: string; at: string } | null; paidByClient: string | null; received: string | null; delivered?: string | null; paid?: { n: number; at: string; via: "razorpay" | "manual" }[] };
  razorpay?: boolean; // the "Pay online" button (Razorpay test mode)
  invoices?: { n: number; number: string }[]; // issued, for the client to open
  lang?: Lang | null; // the language to offer first
  verifyUrl?: string;
  preview?: boolean; // the customiser's preview: no buttons fire, nothing is recorded
};

function acceptSlide(deal: Deal, hosted: Hosted, s: Palette): string {
  const { total, advance } = dealTotals(deal);
  const due = advance ?? total;
  const upi = upiLink(deal);
  const st = hosted.status;
  const list = owed(deal, st), next = payable(list, Boolean(st.delivered));
  // Razorpay marks the payment itself; the UPI and "I've paid" way stays for real money.
  const online = (n: number, label: string) => hosted.razorpay ? `<button class="cta" type="button" data-pay="${n}">${label}</button><p class="m">Razorpay test mode: no real money moves.</p><p class="err" role="alert"></p>` : "";
  const docs = hosted.invoices?.length ? `<p class="m">${hosted.invoices.map((i) => `<a href="/i/${hosted.id}/${i.n}" target="_blank" rel="noopener" style="color:${s.accent}">${esc(i.number)}</a>`).join(" · ")}</p>` : "";
  const pay = online(1, `Pay ${esc(formatINR(due))} online`) + (upi
    ? `<a class="cta" id="pay" href="${esc(upi)}">Pay ${esc(formatINR(due))} by UPI</a><p class="m">Opens any UPI app on your phone (to ${esc(deal.upi ?? "")}). Then tap below.</p><button class="ghost" id="paid" type="button">I've paid</button>`
    : `<p class="big">Please send ${esc(formatINR(due))}${deal.pay ? ` (${esc(deal.pay)})` : ""} to ${esc(deal.from)}.</p><button class="ghost" id="paid" type="button">I've paid</button>`);
  const verify = hosted.verifyUrl ? `<p class="m"><a href="${esc(hosted.verifyUrl)}" target="_blank" rel="noopener noreferrer" style="color:${s.accent}">Verify this agreement</a> · the record shows if anything is changed later</p>` : "";
  let inner: string;
  const by = `<p class="m">Accepted by ${esc(st.accepted?.name ?? "")} on ${esc(formatDate(st.accepted ? istDay(st.accepted.at) : ""))}.</p>`;
  if (st.accepted && list.length && list.every((o) => o.paidAt)) inner = `<p class="stamp">Paid in full ✓</p><h2>Thank you! Everything is paid.</h2>${by}`;
  else if (st.delivered && next && next.n > 1) {
    const rest = upiLink(deal, next.amountPaise / 100), amt = esc(formatPaise(next.amountPaise));
    inner = `<p class="stamp">Delivered ✓</p><h2>The work is delivered. ${amt} is left to pay.</h2><p class="lead">${next.overdueDays ? "It was due" : "Due"} on ${esc(formatDate(next.due ?? ""))}.</p>${online(next.n, `Pay ${amt} online`)}${rest ? `<a class="cta" href="${esc(rest)}">Pay ${amt} by UPI</a>` : `<p class="big">Please send ${amt}${deal.pay ? ` (${esc(deal.pay)})` : ""} to ${esc(deal.from)}.</p>`}<p class="m">Paying by UPI or bank? ${esc(deal.from)} will confirm when it arrives.</p>`;
  } else if (st.received) inner = `<p class="stamp">Accepted ✓</p><h2>All set. ${esc(deal.from)} has your advance.</h2><p class="m">Accepted by ${esc(st.accepted?.name ?? "")} on ${esc(formatDate(st.accepted ? istDay(st.accepted.at) : ""))}.</p>`;
  else if (st.paidByClient) inner = `<p class="stamp">Accepted ✓</p><h2>Thanks! ${esc(deal.from)} will confirm your payment.</h2><p class="m">Accepted by ${esc(st.accepted?.name ?? "")} on ${esc(formatDate(st.accepted ? istDay(st.accepted.at) : ""))}.</p>`;
  else if (st.accepted) inner = `<p class="stamp">Accepted ✓</p><h2>Thanks, ${esc(st.accepted.name)}. One last step.</h2>${pay}`;
  else inner = `<form id="acc" autocomplete="name"><h2>Happy with this?</h2><label class="m" for="nm">Type your full name to accept the proposal and the agreement</label><div class="row"><input id="nm" name="nm" required minlength="2" maxlength="60" placeholder="Your full name"><button class="cta" type="submit">Accept</button></div><p class="err" id="err" role="alert"></p></form><div id="after" hidden><p class="stamp">Accepted ✓</p><h2>Thanks! One last step.</h2>${pay}</div>`;
  return `<p class="k">Next step</p><p class="note" id="back" hidden></p>${inner}${docs}${verify}<p class="m made">Made with ${brandHtml(16, s.ink)}</p><p class="m" style="margin-top:4px">A quote and agreement template, not legal advice.</p>`;
}

/**
 * The presentation. As a downloaded file: no network requests at all, Accept links to the deal page.
 * Hosted (`opts.hosted`): the same page served at /p/<id>, with Accept and Pay on the page.
 */
export function buildProposalHtml(
  deal: Deal,
  opts: { dealUrl?: string; style?: MockStyle; brand?: string; theme?: Theme; hosted?: Hosted } = {},
): string {
  const t = dealTotals(deal);
  const { clauses } = buildContract(deal);
  const m = buildMockup(deal);
  const link = safeLink(opts.dealUrl);
  const theme: Theme = opts.theme ? validateTheme(opts.theme) : { preset: opts.style ?? "clean" };
  const s = paletteOf(theme, opts.brand);
  const accent = s.accent;
  const r = s.radius;
  const hosted = opts.hosted && /^[a-z2-9]{8}$/.test(opts.hosted.id) ? opts.hosted : undefined;
  const keyTerms = clauses.filter((c) => ["Delivery date", "Fee", "Payment", "Revisions", "Copyright", "Cancellation"].includes(c.heading));
  const coverBg = s.cover === "gradient" ? `background:radial-gradient(120% 90% at 100% 0%,${accent}2e,transparent 55%),radial-gradient(80% 70% at 0% 100%,${accent}1a,transparent 60%)` : s.cover === "pattern" ? `background-image:radial-gradient(${accent}38 1.2px,transparent 1.2px);background-size:18px 18px` : "";
  const ICON: Record<string, string> = {
    "Delivery date": '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    Fee: '<path d="M6 4h12M6 9h12M6 4c6 0 6 9 0 9l8 7"/>',
    Payment: '<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20M6 15h4"/>',
    Revisions: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5l2-2.5M20 20v-5h-5"/>',
    Copyright: '<circle cx="12" cy="12" r="9"/><path d="M15 9.6a4 4 0 1 0 0 4.8"/>',
    Cancellation: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  };
  const icon = (h: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[h] ?? '<circle cx="12" cy="12" r="9"/>'}</svg>`;
  // The business, not the job: "A website for a bakery" → "B" (from the mockup's title, "Bakery").
  const initials = m.title.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "P";
  const cards: { cls: string; body: string; id?: string }[] = [];
  cards.push({ cls: "cover", body: `<div class="cv" style="${coverBg}"><div class="cvt"><p class="k">Proposal for ${esc(deal.to ?? "you")}</p><h1>${esc(deal.p)}</h1><p class="lead">Prepared by ${esc(deal.from)}${deal.to ? ` for ${esc(deal.to)}` : ""}</p><div class="pills"><span class="pill strong">${esc(formatINR(t.total))}</span>${deal.adv ? `<span class="pill">${deal.adv}% to start</span>` : ""}<span class="pill">${hosted?.status.accepted ? `Accepted ${esc(formatDate(istDay(hosted.status.accepted.at)))}` : `Valid until ${esc(formatDate(deal.until))}`}</span></div></div><div class="cva" aria-hidden="true"><i class="b2"></i><i class="b1"><span>${esc(initials)}</span></i></div></div>` });
  const own = [{ c: deal.p, q: undefined as string | undefined }, ...deal.d.filter((x) => x.c !== deal.p)];
  cards.push({ cls: "split", body: `<div><p class="k">What you asked for</p><h2>In your own words</h2><p class="lead">Everything here comes from your messages. Where we quote you, it's word for word.</p>${deal.open.length ? `<p class="note">Still to confirm: ${esc(deal.open.join(", "))}</p>` : ""}</div><ul class="qs">${own.map((x, i) => `<li style="--i:${i}"><b>${esc(x.c)}</b>${x.q ? `<q>${esc(x.q)}</q>` : ""}</li>`).join("")}${deal.a.length ? `<li class="also" style="--i:${own.length}"><b>Also agreed</b>${deal.a.map((x) => `<span>${esc(x.c)}</span>${x.q ? `<q>${esc(x.q)}</q>` : ""}`).join("")}</li>` : ""}</ul>` });
  if (m.kind !== "none") cards.push({ cls: "wide", body: `<p class="k">How it could look</p><h2>A first look</h2>${mockupHtml(m, theme, opts.brand)}` });
  cards.push({ cls: "split price", body: `<div class="num"><p class="k">Price</p><p class="hero">${esc(formatINR(t.total))}</p><p class="lead">${deal.gst ? `including GST ${deal.gst.pct}%` : "all in"}</p>${t.advance ? `<p class="call"><b>${esc(formatINR(t.advance))}</b> to start (${deal.adv}%), the rest on delivery</p>` : ""}</div><div><table>${deal.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${esc(formatINR(l.amount))}</td></tr>`).join("")}${deal.gst ? `<tr><td>GST ${deal.gst.pct}%</td><td>${esc(formatINR(t.gst))}</td></tr>` : ""}<tr class="tot"><td>Total</td><td>${esc(formatINR(t.total))}</td></tr></table>${deal.ni.length ? `<p class="note">Not included: ${esc(deal.ni.join(", "))}</p>` : ""}</div>` });
  if (keyTerms.length) cards.push({ cls: "", body: `<p class="k">Key terms</p><h2>The short version</h2><ul class="tg">${keyTerms.map((c, i) => `<li style="--i:${i}"><span class="ic">${icon(c.heading)}</span><b>${esc(c.heading)}</b><span>${esc(c.plain)}</span></li>`).join("")}</ul><p class="m">${hosted ? "The full agreement is on the next page." : `The full agreement (${clauses.length} clauses) is on the deal page.`}</p>` });
  if (hosted) {
    cards.push({ cls: "wide", body: `<p class="k">The agreement</p><h2>All ${clauses.length} terms</h2>${hosted.preview ? "" : languagePicker(hosted.lang)}<p class="lead">Tap a term for the exact wording.</p><ol class="clauses">${clauses.map((c) => `<li data-c="${c.number}"><details><summary><em>${String(c.number).padStart(2, "0")}</em><div><b>${esc(c.heading)}</b><span>${esc(termLines(c.plain))}</span></div></summary><p>${esc(termLines(c.text))}</p></details></li>`).join("")}</ol><p class="m">Tap a term to read its exact wording. The exact wording governs; the short lines are a guide.</p>` });
    cards.push({ cls: "center", id: "accept", body: acceptSlide(deal, hosted, s) });
  } else {
    cards.push({ cls: "center", body: `<p class="k">Next step</p><h2>Happy with this?</h2>${link ? `<a class="cta" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open the deal page and accept</a>` : `<p class="lead">Reply to ${esc(deal.from)} to go ahead.</p>`}<p class="m made">Made with ${brandHtml(16, s.ink)}</p><p class="m" style="margin-top:4px">A quote and agreement template, not legal advice.</p>` });
  }
  const n = cards.length;
  const slides = cards.map((c, i) => `<section${c.id ? ` id="${c.id}"` : ""}><div class="card ${c.cls}">${c.body}<footer class="sf"><span>${esc(deal.from)} · Proposal</span><span class="sfb">${logoSvg(14, s.ink)} BriefReady</span><span>${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</span></footer></div></section>`);
  const anim = s.motion;
  const page = s.dark ? s.bg : s.soft;
  const card = s.dark ? s.soft : s.bg;
  const csp = hosted && !hosted.preview
    ? "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'"
    : "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";
  const live = hosted && !hosted.preview
    ? `const ID=${JSON.stringify(hosted.id)},api=(b)=>fetch("/api/deals/"+ID+"/events",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
try{if(!sessionStorage.getItem("o"+ID)){sessionStorage.setItem("o"+ID,"1");api({type:"opened"})}}catch(e){}
const F=document.getElementById("acc");if(F)F.addEventListener("submit",async e=>{e.preventDefault();const n=document.getElementById("nm").value.trim(),E=document.getElementById("err");E.textContent="";const b=F.querySelector("button");b.disabled=true;
try{const r=await api({type:"accepted",name:n});if(!r.ok){E.textContent=r.error||"Couldn't accept. Try again.";b.disabled=false;return}F.hidden=true;document.getElementById("after").hidden=false;wire()}catch(x){E.textContent="No connection. Try again.";b.disabled=false}});
function wire(){const P=document.getElementById("paid");if(P&&!P.dataset.w){P.dataset.w="1";P.addEventListener("click",async()=>{P.disabled=true;const r=await api({type:"paid"}).catch(()=>({}));P.textContent=r&&r.ok?"Thanks! Marked as paid":"Couldn't save. Try again";if(!(r&&r.ok))P.disabled=false})}
document.querySelectorAll("[data-pay]").forEach(B=>{if(B.dataset.w)return;B.dataset.w="1";B.addEventListener("click",async()=>{const t=B.textContent,E=B.nextElementSibling.nextElementSibling;E.textContent="";B.disabled=true;B.textContent="Opening the payment page…";
const r=await fetch("/api/deals/"+ID+"/pay",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({n:Number(B.dataset.pay)})}).then(x=>x.json()).catch(()=>({}));if(r.ok){location.href=r.url;return}B.disabled=false;B.textContent=t;E.textContent=r.error||"No connection. Try again."})})}wire();
const L=document.getElementById("lang"),N=document.getElementById("langnote"),G=document.getElementById("langgo");let LN=0;
async function explain(l){const me=++LN;document.querySelectorAll(".tr[data-t]").forEach(x=>x.remove());N.hidden=!l;N.removeAttribute("lang");if(G)G.hidden=!!l;if(!l)return;N.textContent="Translating and checking every line. The first time takes up to half a minute…";
const r=await fetch("/api/deals/"+ID+"/explain",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({lang:l})}).then(x=>x.json()).catch(()=>({error:"No connection. Try again."}));if(me!==LN)return;
if(!r.ok){N.textContent=r.error||"Couldn't translate this right now.";L.value="";if(G)G.hidden=false;return}N.textContent="";
const put=(box,x)=>{const b=document.createElement("b"),p=document.createElement("span");b.textContent=x.question;p.textContent=x.plain;box.lang=l;box.append(b,p)};
const top=r.lines.find(x=>x.n===0);if(top)put(N,top);const e=document.createElement("small");e.lang="en";e.textContent="Translated by AI to help you read. The English agreement is the one you accept."+(r.missing.filter(Boolean).length?" Terms "+r.missing.filter(Boolean).join(", ")+" stay in English: their translation didn't pass our check.":"");N.append(e);
r.lines.forEach(x=>{const li=document.querySelector('[data-c="'+x.n+'"]');if(!li)return;const d=document.createElement("div");d.className="tr";d.dataset.t="1";put(d,x);const en=li.querySelector("summary span"),tx=d.querySelector("span");if(en.textContent.includes("\\n"))tx.textContent=tx.textContent.replace(/([:;]) /g,"$1\\n");li.append(d)})}
if(L){L.addEventListener("change",()=>explain(L.value));if(G)G.addEventListener("click",()=>{L.value=G.dataset.l;explain(G.dataset.l)})}
const Q=new URLSearchParams(location.search),K=document.getElementById("back");if(Q.get("razorpay_payment_link_status")==="paid"&&K){const i=Number(sessionStorage.getItem("b"+ID)||0);
if(document.querySelector("[data-pay]")&&i<8){K.hidden=false;K.textContent="Payment sent. Waiting for Razorpay to confirm it…";setTimeout(()=>{sessionStorage.setItem("b"+ID,String(i+1));location.reload()},2500)}else{sessionStorage.removeItem("b"+ID);if(document.querySelector("[data-pay]")){K.hidden=false;K.textContent="Razorpay hasn't confirmed the payment yet. Please don't pay twice; check this page again in a few minutes."}}}`
    : hosted ? `document.querySelectorAll("form,button,.cta").forEach(x=>{x.addEventListener("click",e=>e.preventDefault());x.addEventListener("submit",e=>e.preventDefault())});` : "";

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="robots" content="noindex">
<title>${esc(deal.p)}: proposal</title><style>
*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;height:100%;background:${page};color:${s.ink};font-family:${s.body};line-height:1.55}
main{height:100%;overflow-y:auto;scroll-snap-type:y mandatory}
section{min-height:100%;scroll-snap-align:start;display:flex;align-items:center;justify-content:center;padding:5vh 4vw}
.card{position:relative;width:100%;max-width:1040px;background:${card};border-radius:${r + 10}px;padding:clamp(26px,5vw,56px) clamp(22px,5vw,60px) 64px;box-shadow:0 1px 2px rgb(0 0 0 / .06),0 30px 70px -30px rgb(0 0 0 / ${s.dark ? ".7" : ".28"});border:1px solid ${s.ink}12;overflow:hidden}
.card.wide{max-width:1120px}.card.center{max-width:760px;text-align:left}
.split{display:grid;grid-template-columns:minmax(220px,.85fr) 1.15fr;gap:clamp(20px,4vw,48px);align-items:start}@media(max-width:820px){.split{grid-template-columns:1fr}}
.sf .sfb{display:inline-flex;align-items:center;gap:5px;font-weight:600}@media(max-width:600px){.sf .sfb{display:none}}.made{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.sf{position:absolute;left:clamp(22px,5vw,60px);right:clamp(22px,5vw,60px);bottom:20px;display:flex;justify-content:space-between;font-size:12px;opacity:.5;letter-spacing:.04em}
.k{text-transform:uppercase;letter-spacing:.14em;font-size:12px;font-weight:600;color:${accent};margin:0 0 12px}
h1,h2{font-family:${s.head};letter-spacing:-.02em}h1{font-size:clamp(34px,6vw,68px);margin:0 0 14px;line-height:1.02}h2{font-size:clamp(26px,3.6vw,42px);margin:0 0 16px;line-height:1.1}
.lead{font-size:clamp(16px,1.8vw,19px);opacity:.78;margin:0 0 18px;line-height:1.5}.m{opacity:.65;font-size:13.5px;margin:18px 0 0}.note{font-size:14px;opacity:.75;margin:14px 0 0;padding:10px 12px;border-radius:${r}px;background:${s.ink}0a}
.cover{padding:0}.cv{display:grid;grid-template-columns:1.4fr .8fr;min-height:min(70vh,560px)}
.cvt{padding:clamp(30px,6vw,70px) clamp(24px,5vw,60px) 76px;display:flex;flex-direction:column;justify-content:center}
.cva{position:relative;display:grid;place-items:center;overflow:hidden}.cva i{position:absolute;border-radius:50%}.cva .b1{width:62%;aspect-ratio:1;background:${accent};top:16%;right:8%;display:grid;place-items:center;box-shadow:0 24px 60px -20px ${accent}}.cva .b2{width:40%;aspect-ratio:1;background:${accent};opacity:.28;bottom:10%;left:4%}
@media(max-width:820px){.cv{grid-template-columns:1fr}.cva{display:none}}
.cva span{font-family:${s.head};font-size:clamp(56px,8vw,110px);font-weight:800;line-height:1;color:${s.onAccent}}
.pills{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.pill{padding:8px 14px;border-radius:999px;background:${s.ink}0d;font-size:14px;font-weight:600}.pill.strong{background:${accent};color:${s.onAccent};font-size:16px}
ul,ol{list-style:none;padding:0;margin:0}
.lang{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:4px 0 14px;font-size:15px}.lang select{font:inherit;padding:9px 12px;border-radius:${r}px;border:1px solid ${s.ink}33;background:${card};color:${s.ink};max-width:100%}.lang .ghost{margin:0;padding:8px 14px;font-size:15px}
.tr{margin:8px 0 12px;padding:12px 14px;border-left:3px solid ${accent};background:${s.ink}08;border-radius:0 ${r}px ${r}px 0;font-size:16px;line-height:1.65}.tr b,.tr span,.tr small{display:block}.tr b{margin-bottom:4px}.tr span{white-space:pre-line}.clauses .tr{margin:0 0 20px}.tr small{margin-top:6px;font-size:13px;opacity:.8}
.qs li{padding:16px 18px;background:${s.ink}08;border:1px solid ${s.ink}12;border-radius:${r + 2}px;margin-bottom:10px}.qs b{display:block;font-size:16.5px}
.qs q{display:block;margin-top:8px;font-family:Georgia,'Iowan Old Style',serif;font-style:italic;font-size:16px;opacity:.85;padding-left:12px;border-left:3px solid ${accent}}.qs q::before{content:"\\201C"}.qs q::after{content:"\\201D"}
.qs .also span{display:block;margin-top:6px;opacity:.8;font-size:14.5px}
.num .hero{font-family:${s.head};font-size:clamp(46px,7vw,84px);font-weight:800;margin:0 0 4px;letter-spacing:-.03em;color:${accent}}
.call{display:inline-block;margin:6px 0 0;padding:10px 14px;border-radius:${r}px;background:${accent}1f;font-size:15px}.call b{color:${accent}}
table{border-collapse:collapse;font-size:17px;width:100%}td{padding:13px 4px;border-bottom:1px solid ${s.ink}14}td:last-child{text-align:right;font-variant-numeric:tabular-nums}.tot td{font-weight:800;border-top:2px solid ${s.ink};border-bottom:0}
.tg{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:6px}.tg li{padding:18px;border-radius:${r + 2}px;background:${s.ink}07;border:1px solid ${s.ink}12}
.tg b{display:block;font-size:16px;margin:10px 0 4px}.tg li>span:last-child{display:block;font-size:14.5px;opacity:.8;line-height:1.5}
.ic{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:${Math.max(8, r)}px;background:${accent}1f}.ic svg{width:20px;height:20px;fill:none;stroke:${accent};stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.clauses li{border-bottom:1px solid ${s.ink}12}.clauses summary{cursor:pointer;padding:18px 4px;list-style:none;display:flex;gap:14px;align-items:baseline}.clauses summary::-webkit-details-marker{display:none}
.clauses em{font-style:normal;font-variant-numeric:tabular-nums;font-size:13px;color:${accent};font-weight:700;min-width:22px}.clauses summary b{display:block}.clauses summary span{display:block;opacity:.78;font-size:15px;line-height:1.6;margin-top:6px;white-space:pre-line}.clauses summary div{flex:1}.clauses summary::after{content:"";width:9px;height:9px;margin:6px 6px 0 0;border-right:2px solid ${accent};border-bottom:2px solid ${accent};transform:rotate(-45deg);transition:transform .2s;flex:none}.clauses details[open] summary::after{transform:rotate(45deg)}
.clauses p{margin:0 4px 20px 40px;font-size:15px;line-height:1.65;opacity:.9;white-space:pre-line}@media(max-width:600px){.clauses summary{gap:8px}.clauses p{margin-left:34px}}
.cta{display:inline-block;padding:16px 26px;border-radius:${r}px;border:0;background:${accent};color:${s.onAccent};text-decoration:none;font-weight:700;font-size:18px;width:max-content;cursor:pointer;font-family:inherit;box-shadow:0 12px 26px -12px ${accent}}
.ghost{display:block;margin-top:12px;padding:12px 20px;border-radius:${r}px;border:1px solid ${s.ink}44;background:transparent;color:${s.ink};font:inherit;cursor:pointer;width:max-content}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}input{flex:1;min-width:220px;padding:14px 16px;border-radius:${r}px;border:1px solid ${s.ink}55;background:${card};color:${s.ink};font:inherit;font-size:17px}
input:focus,.cta:focus,.ghost:focus,summary:focus{outline:2px solid ${accent};outline-offset:2px}
.err{color:#d93a2b;min-height:1.2em;margin:8px 0 0}.stamp{display:inline-block;padding:6px 12px;border:2px solid ${accent};color:${accent};border-radius:${r}px;font-weight:800;letter-spacing:.05em;width:max-content;margin:0 0 12px;transform:rotate(-2deg)}
.big{font-size:clamp(18px,2.4vw,24px);margin:0 0 8px}
.dots{position:fixed;right:16px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:8px}.dots a{width:8px;height:8px;border-radius:50%;background:${s.ink}33}.dots a.on{background:${accent};height:20px;border-radius:4px}@media(max-width:600px){.dots{right:4px}}
${anim ? `.card{opacity:0;transform:translateY(22px) scale(.985);transition:opacity .7s cubic-bezier(.22,1,.36,1),transform .7s cubic-bezier(.22,1,.36,1)}section.seen .card{opacity:1;transform:none}
section.seen .qs li,section.seen .tg li{animation:in .55s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--i,0) * 90ms + 200ms)}` : ""}
@keyframes in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.card,.qs li,.tg li{transition:none!important;animation:none!important;opacity:1!important;transform:none!important}}
@media print{body,main{background:#fff}main{overflow:visible;height:auto}section{min-height:auto;page-break-after:always;padding:0}.card{box-shadow:none;opacity:1;transform:none}.dots,#acc,.ghost{display:none}details>p{display:block}}
</style></head><body><main>${slides.join("\n")}</main><nav class="dots" aria-label="Slides">${slides.map((_, i) => `<a href="#" data-i="${i}" aria-label="Slide ${i + 1}"></a>`).join("")}</nav>
<script>
const S=[...document.querySelectorAll("section")],D=[...document.querySelectorAll(".dots a")];
// Fade in on first sight: a long terms section on a phone never shows a fixed share of itself, and stayed blank.
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add("seen")}),{rootMargin:"0px 0px -15% 0px"});
const at=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){const i=S.indexOf(e.target);D.forEach((d,j)=>d.classList.toggle("on",j===i))}}),{rootMargin:"-50% 0px -50% 0px"});
S.forEach(s=>{io.observe(s);at.observe(s)});D.forEach(d=>d.onclick=e=>{e.preventDefault();S[+d.dataset.i].scrollIntoView({behavior:"smooth"})});
addEventListener("keydown",e=>{if(e.target&&e.target.tagName==="INPUT")return;const i=D.findIndex(d=>d.classList.contains("on"));if(["ArrowDown","PageDown"].includes(e.key)&&S[i+1]){e.preventDefault();S[i+1].scrollIntoView({behavior:"smooth"})}if(["ArrowUp","PageUp"].includes(e.key)&&S[i-1]){e.preventDefault();S[i-1].scrollIntoView({behavior:"smooth"})}});
${live}
</script></body></html>`;
}

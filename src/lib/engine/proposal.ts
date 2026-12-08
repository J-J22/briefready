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
import { buildContract } from "./contract";
import { resolveTheme, validateTheme, type Palette, type PresetId, type Theme } from "./theme";
import { upiLink } from "./deal";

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
<div class="mk-hero"><h3>${esc(m.title)}</h3><p>${esc(m.pages.length ? `${m.pages.length} pages: ${m.pages.join(", ")}` : "One page")}</p><span class="mk-btn">Contact us</span></div>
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

/** Hosted mode (`/p/<id>`): Accept and Pay happen on the page itself, and the freelancer sees it live. */
export type Hosted = {
  id: string; // short deal id (validated by the route)
  status: { accepted: { name: string; at: string } | null; paidByClient: string | null; received: string | null };
  verifyUrl?: string;
  preview?: boolean; // the customiser's preview: no buttons fire, nothing is recorded
};

function acceptSlide(deal: Deal, hosted: Hosted, s: Palette): string {
  const { total, advance } = dealTotals(deal);
  const due = advance ?? total;
  const upi = upiLink(deal);
  const st = hosted.status;
  const pay = upi
    ? `<a class="cta" id="pay" href="${esc(upi)}">Pay ${esc(formatINR(due))} by UPI</a><p class="m">Opens any UPI app on your phone (to ${esc(deal.upi ?? "")}). Then tap below.</p><button class="ghost" id="paid" type="button">I've paid</button>`
    : `<p class="big">Please send ${esc(formatINR(due))}${deal.pay ? ` (${esc(deal.pay)})` : ""} to ${esc(deal.from)}.</p><button class="ghost" id="paid" type="button">I've paid</button>`;
  const verify = hosted.verifyUrl ? `<p class="m"><a href="${esc(hosted.verifyUrl)}" target="_blank" rel="noopener noreferrer" style="color:${s.accent}">Verify this agreement</a> · the record shows if anything is changed later</p>` : "";
  let inner: string;
  if (st.received) inner = `<p class="stamp">Accepted ✓</p><h2>All set. ${esc(deal.from)} has your advance.</h2><p class="m">Accepted by ${esc(st.accepted?.name ?? "")} on ${esc(formatDate(st.accepted?.at ?? ""))}.</p>`;
  else if (st.paidByClient) inner = `<p class="stamp">Accepted ✓</p><h2>Thanks! ${esc(deal.from)} will confirm your payment.</h2><p class="m">Accepted by ${esc(st.accepted?.name ?? "")} on ${esc(formatDate(st.accepted?.at ?? ""))}.</p>`;
  else if (st.accepted) inner = `<p class="stamp">Accepted ✓</p><h2>Thanks, ${esc(st.accepted.name)}. One last step.</h2>${pay}`;
  else inner = `<form id="acc" autocomplete="name"><h2>Happy with this?</h2><label class="m" for="nm">Type your full name to accept the proposal and the agreement</label><div class="row"><input id="nm" name="nm" required minlength="2" maxlength="60" placeholder="Your full name"><button class="cta" type="submit">Accept</button></div><p class="err" id="err" role="alert"></p></form><div id="after" hidden><p class="stamp">Accepted ✓</p><h2>Thanks! One last step.</h2>${pay}</div>`;
  return `<section id="accept"><p class="k">Next step</p>${inner}${verify}<p class="m">Made with BriefReady. A quote and agreement template, not legal advice.</p></section>`;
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
  const coverBg = s.cover === "gradient" ? `background:linear-gradient(135deg,${accent}26,transparent 60%)` : s.cover === "pattern" ? `background-image:radial-gradient(${accent}33 1.2px,transparent 1.2px);background-size:18px 18px` : "";
  const slides: string[] = [];
  slides.push(`<section class="cover" style="${coverBg}"><p class="k">Proposal for ${esc(deal.to ?? "you")}</p><h1>${esc(deal.p)}</h1><p class="big">${esc(formatINR(t.total))}${deal.adv ? ` · ${deal.adv}% to start` : ""}</p><p class="m">From ${esc(deal.from)} · valid until ${esc(formatDate(deal.until))}</p></section>`);
  slides.push(`<section><p class="k">What you asked for</p><h2>In your own words</h2><ul class="scope">${[{ c: deal.p, q: undefined as string | undefined }, ...deal.d.filter((x) => x.c !== deal.p)].map((x, i) => `<li style="animation-delay:${0.12 * i}s"><b>${esc(x.c)}</b>${x.q ? `<q>${esc(x.q)}</q>` : ""}</li>`).join("")}</ul>${deal.a.length ? `<p class="m">Also agreed: ${esc(deal.a.map((x) => x.c).join("; "))}</p>` : ""}${deal.open.length ? `<p class="m">Still to confirm: ${esc(deal.open.join(", "))}</p>` : ""}</section>`);
  if (m.kind !== "none") slides.push(`<section class="wide"><p class="k">How it could look</p>${mockupHtml(m, theme, opts.brand)}</section>`);
  slides.push(`<section><p class="k">Price</p><h2>${esc(formatINR(t.total))}</h2><table>${deal.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${esc(formatINR(l.amount))}</td></tr>`).join("")}${deal.gst ? `<tr><td>GST ${deal.gst.pct}%</td><td>${esc(formatINR(t.gst))}</td></tr>` : ""}<tr class="tot"><td>Total</td><td>${esc(formatINR(t.total))}</td></tr>${t.advance ? `<tr><td>To start (${deal.adv}%)</td><td>${esc(formatINR(t.advance))}</td></tr>` : ""}</table>${deal.ni.length ? `<p class="m">Not included: ${esc(deal.ni.join(", "))}</p>` : ""}</section>`);
  if (keyTerms.length) slides.push(`<section><p class="k">Key terms</p><h2>The short version</h2><ul class="terms">${keyTerms.map((c, i) => `<li style="animation-delay:${0.12 * i}s"><b>${esc(c.heading)}</b><span>${esc(c.plain)}</span></li>`).join("")}</ul>${hosted ? `<p class="m">The full agreement is on the next page.</p>` : `<p class="m">The full agreement (${clauses.length} clauses) is on the deal page.</p>`}</section>`);
  if (hosted) {
    slides.push(`<section class="wide"><p class="k">The agreement</p><h2>All ${clauses.length} terms</h2><ol class="clauses">${clauses.map((c) => `<li><details><summary><b>${esc(c.heading)}</b><span>${esc(c.plain)}</span></summary><p>${esc(c.text)}</p></details></li>`).join("")}</ol><p class="m">Tap a term to read its exact wording. The exact wording governs; the short lines are a guide.</p></section>`);
    slides.push(acceptSlide(deal, hosted, s));
  } else {
    slides.push(`<section><p class="k">Next step</p><h2>Happy with this?</h2>${link ? `<a class="cta" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open the deal page and accept</a>` : `<p class="big">Reply to ${esc(deal.from)} to go ahead.</p>`}<p class="m">Made with BriefReady. A quote and agreement template, not legal advice.</p></section>`);
  }
  const anim = s.motion;
  const csp = hosted && !hosted.preview
    ? "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'"
    : "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";
  const live = hosted && !hosted.preview
    ? `const ID=${JSON.stringify(hosted.id)},api=(b)=>fetch("/api/deals/"+ID+"/events",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
try{if(!sessionStorage.getItem("o"+ID)){sessionStorage.setItem("o"+ID,"1");api({type:"opened"})}}catch(e){}
const F=document.getElementById("acc");if(F)F.addEventListener("submit",async e=>{e.preventDefault();const n=document.getElementById("nm").value.trim(),E=document.getElementById("err");E.textContent="";const b=F.querySelector("button");b.disabled=true;
try{const r=await api({type:"accepted",name:n});if(!r.ok){E.textContent=r.error||"Couldn't accept. Try again.";b.disabled=false;return}F.hidden=true;document.getElementById("after").hidden=false;wire()}catch(x){E.textContent="No connection. Try again.";b.disabled=false}});
function wire(){const P=document.getElementById("paid");if(P&&!P.dataset.w){P.dataset.w="1";P.addEventListener("click",async()=>{P.disabled=true;const r=await api({type:"paid"}).catch(()=>({}));P.textContent=r&&r.ok?"Thanks! Marked as paid":"Couldn't save. Try again";if(!(r&&r.ok))P.disabled=false})}}wire();`
    : hosted ? `document.querySelectorAll("form,button,#pay").forEach(x=>{x.addEventListener("click",e=>e.preventDefault());x.addEventListener("submit",e=>e.preventDefault())});` : "";

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="robots" content="noindex">
<title>${esc(deal.p)}: proposal</title><style>
*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;height:100%;background:${s.bg};color:${s.ink};font-family:${s.body}}
main{height:100%;overflow-y:auto;scroll-snap-type:y mandatory}
section{min-height:100%;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;padding:8vh 8vw;max-width:980px;margin:auto}
section.wide{max-width:1100px}section.cover{max-width:none;padding-left:max(8vw,calc((100vw - 980px)/2));padding-right:max(8vw,calc((100vw - 980px)/2))}
.k{text-transform:uppercase;letter-spacing:.12em;font-size:12px;color:${accent};margin:0 0 10px}
h1,h2{font-family:${s.head}}h1{font-size:clamp(32px,6vw,64px);margin:0 0 18px;line-height:1.05}h2{font-size:clamp(26px,4vw,42px);margin:0 0 22px}
.big{font-size:clamp(20px,3vw,30px);margin:0 0 8px}.m{opacity:.7;font-size:14px;margin-top:18px}
ul,ol{list-style:none;padding:0;margin:0}.scope li,.terms li{padding:14px 18px;border-left:4px solid ${accent};background:${s.soft};border-radius:${r}px;margin-bottom:10px}
${anim ? `.scope li,.terms li{opacity:0;animation:in .6s ease forwards}` : ""}
.scope q{display:block;margin-top:6px;font-style:italic;opacity:.8}.scope q::before{content:"Client: \\201C"}.scope q::after{content:"\\201D"}
.terms span{display:block;margin-top:4px;opacity:.8;font-size:15px}
.clauses li{border-bottom:1px solid ${s.soft}}.clauses summary{cursor:pointer;padding:12px 4px;list-style:none}.clauses summary::-webkit-details-marker{display:none}
.clauses summary span{display:block;opacity:.75;font-size:14px;margin-top:3px}.clauses p{margin:0 4px 14px;font-size:14px;line-height:1.6}
table{border-collapse:collapse;font-size:18px;min-width:min(520px,100%)}td{padding:10px 4px;border-bottom:1px solid ${s.soft}}td:last-child{text-align:right}.tot td{font-weight:700;border-top:2px solid ${s.ink}}
.cta{display:inline-block;padding:16px 26px;border-radius:${r}px;border:0;background:${accent};color:${s.onAccent};text-decoration:none;font-weight:700;font-size:18px;width:max-content;cursor:pointer;font-family:inherit}
.ghost{margin-top:12px;padding:12px 20px;border-radius:${r}px;border:1px solid ${s.ink}44;background:transparent;color:${s.ink};font:inherit;cursor:pointer;width:max-content}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}input{flex:1;min-width:220px;padding:14px 16px;border-radius:${r}px;border:1px solid ${s.ink}55;background:${s.bg};color:${s.ink};font:inherit;font-size:17px}
input:focus,.cta:focus,.ghost:focus,summary:focus{outline:2px solid ${accent};outline-offset:2px}
.err{color:#d93a2b;min-height:1.2em;margin:8px 0 0}.stamp{display:inline-block;padding:6px 12px;border:2px solid ${accent};color:${accent};border-radius:${r}px;font-weight:700;letter-spacing:.05em;width:max-content;margin:0 0 12px}
.dots{position:fixed;right:18px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:8px}.dots a{width:8px;height:8px;border-radius:50%;background:${s.ink}33}.dots a.on{background:${accent}}
${anim ? `section>*{opacity:0;transform:translateY(16px);transition:opacity .6s ease,transform .6s ease}section.seen>*{opacity:1;transform:none}` : ""}
@keyframes in{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){section>*,.scope li,.terms li{transition:none;animation:none;opacity:1;transform:none}}
@media print{main{overflow:visible;height:auto}section{min-height:auto;page-break-after:always}section>*{opacity:1;transform:none}.dots,#acc,.ghost{display:none}details>p{display:block}}
</style></head><body><main>${slides.join("\n")}</main><nav class="dots" aria-label="Slides">${slides.map((_, i) => `<a href="#" data-i="${i}" aria-label="Slide ${i + 1}"></a>`).join("")}</nav>
<script>
const S=[...document.querySelectorAll("section")],D=[...document.querySelectorAll(".dots a")];
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("seen");const i=S.indexOf(e.target);D.forEach((d,j)=>d.classList.toggle("on",j===i));}}),{threshold:.35});
S.forEach(s=>io.observe(s));D.forEach(d=>d.onclick=e=>{e.preventDefault();S[+d.dataset.i].scrollIntoView({behavior:"smooth"})});
addEventListener("keydown",e=>{if(e.target&&e.target.tagName==="INPUT")return;const i=D.findIndex(d=>d.classList.contains("on"));if(["ArrowDown","PageDown"].includes(e.key)&&S[i+1]){e.preventDefault();S[i+1].scrollIntoView({behavior:"smooth"})}if(["ArrowUp","PageUp"].includes(e.key)&&S[i-1]){e.preventDefault();S[i-1].scrollIntoView({behavior:"smooth"})}});
${live}
</script></body></html>`;
}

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

export type MockStyle = "clean" | "bold" | "warm";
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

const STYLES: Record<MockStyle, { bg: string; ink: string; accent: string; soft: string; font: string }> = {
  clean: { bg: "#ffffff", ink: "#1d2330", accent: "#0f5e63", soft: "#eef3f3", font: "Inter, system-ui, sans-serif" },
  bold: { bg: "#111318", ink: "#f5f6f8", accent: "#f0b15a", soft: "#1f232b", font: "system-ui, sans-serif" },
  warm: { bg: "#fbf6ef", ink: "#2b2118", accent: "#c4561c", soft: "#f2e6d8", font: "Georgia, serif" },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** The mockup as an HTML fragment (for an iframe srcdoc on the deal page, or inside the presentation). */
export function mockupHtml(m: Mockup, style: MockStyle = "clean", brand?: string): string {
  if (m.kind === "none") return "";
  const s = { ...STYLES[style], ...(brand && HEX.test(brand) ? { accent: brand } : {}) };
  const block = (t: string, i: number) =>
    `<div class="mk-sec" style="animation-delay:${0.15 * i + 0.3}s"><div class="mk-img"></div><div><b>${esc(t)}</b><i></i><i class="s"></i></div></div>`;
  const css = `.mk{font-family:${s.font};color:${s.ink};background:${s.bg};border-radius:14px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.18);width:100%;max-width:820px;margin:0 auto}
.mk-bar{display:flex;gap:6px;align-items:center;padding:10px 14px;background:${s.soft}}.mk-bar span{width:10px;height:10px;border-radius:50%;background:#d0d4da}
.mk-url{flex:1;margin-left:10px;height:18px;border-radius:9px;background:${s.bg};opacity:.8}
.mk-nav{display:flex;gap:18px;padding:14px 22px;font-size:13px;border-bottom:1px solid ${s.soft}}.mk-nav b{color:${s.accent};margin-right:auto}
.mk-hero{padding:34px 22px;background:linear-gradient(120deg,${s.accent}22,transparent)}.mk-hero h3{margin:0 0 8px;font-size:26px}.mk-hero p{margin:0;opacity:.7;font-size:13px}
.mk-btn{display:inline-block;margin-top:14px;padding:8px 16px;border-radius:8px;background:${s.accent};color:${s.bg};font-size:12px}
.mk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;padding:18px 22px 24px}
.mk-sec{background:${s.soft};border-radius:10px;padding:10px;font-size:12px;opacity:0;animation:mkIn .6s ease forwards}
.mk-img{height:64px;border-radius:7px;background:repeating-linear-gradient(45deg,${s.accent}33 0 8px,${s.accent}1a 8px 16px);margin-bottom:8px}
.mk-sec i{display:block;height:6px;border-radius:3px;background:${s.ink}22;margin-top:6px}.mk-sec i.s{width:60%}
.mk-phone{width:260px;margin:auto;border-radius:34px;border:10px solid #1d2330;overflow:hidden;background:${s.bg};color:${s.ink};font-family:${s.font}}
.mk-tabs{display:flex;justify-content:space-around;padding:10px;font-size:11px;background:${s.soft}}
.mk-brand{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;max-width:620px;margin:0 auto;font-family:${s.font}}
.mk-tile{border-radius:12px;padding:22px;background:${s.soft};color:${s.ink};min-height:110px;opacity:0;animation:mkIn .6s ease forwards}
.mk-logo{font-size:30px;font-weight:800;color:${s.accent}}.mk-sw{display:flex;gap:8px}.mk-sw span{width:34px;height:34px;border-radius:8px}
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
<div class="mk-tile" style="animation-delay:.5s"><b style="font-size:20px">Aa</b><br><small>Type pairing</small></div>
<div class="mk-tile" style="animation-delay:.65s">${m.sections.map((x) => esc(x)).join("<br>") || "Deliverables"}</div></div>`;
  }
  return `<style>${css}</style>${body}<p class="mk-note">Sample look to show the idea. The final design comes after the advance.</p>`;
}

/** A safe deal-page link: only http(s) URLs with a hash, otherwise no link. */
function safeLink(url?: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return (u.protocol === "https:" || u.protocol === "http:") ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * The whole presentation: one HTML file, no network requests, arrow keys / swipe / scroll to move.
 * `dealUrl` (the deal page link) powers the Accept button.
 */
export function buildProposalHtml(deal: Deal, opts: { dealUrl?: string; style?: MockStyle; brand?: string } = {}): string {
  const t = dealTotals(deal);
  const { clauses } = buildContract(deal);
  const m = buildMockup(deal);
  const link = safeLink(opts.dealUrl);
  const s = STYLES[opts.style ?? "clean"];
  const accent = opts.brand && HEX.test(opts.brand) ? opts.brand : s.accent;
  const keyTerms = clauses.filter((c) => ["Delivery date", "Fee", "Payment", "Revisions", "Copyright", "Cancellation"].includes(c.heading));
  const slides: string[] = [];
  slides.push(`<section><p class="k">Proposal for ${esc(deal.to ?? "you")}</p><h1>${esc(deal.p)}</h1><p class="big">${esc(formatINR(t.total))}${deal.adv ? ` · ${deal.adv}% to start` : ""}</p><p class="m">From ${esc(deal.from)} · valid until ${esc(formatDate(deal.until))}</p></section>`);
  slides.push(`<section><p class="k">What you asked for</p><h2>In your own words</h2><ul class="scope">${[{ c: deal.p, q: undefined as string | undefined }, ...deal.d.filter((x) => x.c !== deal.p)].map((x, i) => `<li style="animation-delay:${0.12 * i}s"><b>${esc(x.c)}</b>${x.q ? `<q>${esc(x.q)}</q>` : ""}</li>`).join("")}</ul>${deal.a.length ? `<p class="m">Also agreed: ${esc(deal.a.map((x) => x.c).join("; "))}</p>` : ""}${deal.open.length ? `<p class="m">Still to confirm: ${esc(deal.open.join(", "))}</p>` : ""}</section>`);
  if (m.kind !== "none") slides.push(`<section class="wide"><p class="k">How it could look</p>${mockupHtml(m, opts.style, opts.brand)}</section>`);
  slides.push(`<section><p class="k">Price</p><h2>${esc(formatINR(t.total))}</h2><table>${deal.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${esc(formatINR(l.amount))}</td></tr>`).join("")}${deal.gst ? `<tr><td>GST ${deal.gst.pct}%</td><td>${esc(formatINR(t.gst))}</td></tr>` : ""}<tr class="tot"><td>Total</td><td>${esc(formatINR(t.total))}</td></tr>${t.advance ? `<tr><td>To start (${deal.adv}%)</td><td>${esc(formatINR(t.advance))}</td></tr>` : ""}</table>${deal.ni.length ? `<p class="m">Not included: ${esc(deal.ni.join(", "))}</p>` : ""}</section>`);
  if (keyTerms.length) slides.push(`<section><p class="k">Key terms</p><h2>The short version</h2><ul class="terms">${keyTerms.map((c, i) => `<li style="animation-delay:${0.12 * i}s"><b>${esc(c.heading)}</b><span>${esc(c.plain)}</span></li>`).join("")}</ul><p class="m">The full agreement (${clauses.length} clauses) is on the deal page.</p></section>`);
  slides.push(`<section><p class="k">Next step</p><h2>Happy with this?</h2>${link ? `<a class="cta" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open the deal page and accept</a>` : `<p class="big">Reply to ${esc(deal.from)} to go ahead.</p>`}<p class="m">Made with BriefReady. A quote and agreement template, not legal advice.</p></section>`);

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>${esc(deal.p)}: proposal</title><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;background:${s.bg};color:${s.ink};font-family:${s.font}}
main{height:100%;overflow-y:auto;scroll-snap-type:y mandatory}
section{min-height:100%;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;padding:8vh 8vw;max-width:980px;margin:auto}
section.wide{max-width:1100px}
.k{text-transform:uppercase;letter-spacing:.12em;font-size:12px;color:${accent};margin:0 0 10px}
h1{font-size:clamp(32px,6vw,64px);margin:0 0 18px;line-height:1.05}h2{font-size:clamp(26px,4vw,42px);margin:0 0 22px}
.big{font-size:clamp(20px,3vw,30px);margin:0 0 8px}.m{opacity:.65;font-size:14px;margin-top:18px}
ul{list-style:none;padding:0;margin:0}.scope li,.terms li{padding:14px 18px;border-left:4px solid ${accent};background:${s.soft};border-radius:8px;margin-bottom:10px;opacity:0;animation:in .6s ease forwards}
.scope q{display:block;margin-top:6px;font-style:italic;opacity:.8}.scope q::before{content:"Client: \\201C"}.scope q::after{content:"\\201D"}
.terms span{display:block;margin-top:4px;opacity:.8;font-size:15px}
table{border-collapse:collapse;font-size:18px;min-width:min(520px,100%)}td{padding:10px 4px;border-bottom:1px solid ${s.soft}}td:last-child{text-align:right}.tot td{font-weight:700;border-top:2px solid ${s.ink}}
.cta{display:inline-block;padding:16px 26px;border-radius:12px;background:${accent};color:${s.bg};text-decoration:none;font-weight:700;font-size:18px;width:max-content}
.dots{position:fixed;right:18px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:8px}.dots a{width:8px;height:8px;border-radius:50%;background:${s.ink}33}.dots a.on{background:${accent}}
section>*{opacity:0;transform:translateY(16px);transition:opacity .6s ease,transform .6s ease}section.seen>*{opacity:1;transform:none}
@keyframes in{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){section>*,.scope li,.terms li{transition:none;animation:none;opacity:1;transform:none}}
@media print{main{overflow:visible;height:auto}section{min-height:auto;page-break-after:always}section>*{opacity:1;transform:none}.dots{display:none}}
</style></head><body><main>${slides.join("\n")}</main><nav class="dots">${slides.map((_, i) => `<a href="#" data-i="${i}" aria-label="Slide ${i + 1}"></a>`).join("")}</nav>
<script>
const S=[...document.querySelectorAll("section")],D=[...document.querySelectorAll(".dots a")],M=document.querySelector("main");
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("seen");const i=S.indexOf(e.target);D.forEach((d,j)=>d.classList.toggle("on",j===i));}}),{threshold:.5});
S.forEach(s=>io.observe(s));D.forEach(d=>d.onclick=e=>{e.preventDefault();S[+d.dataset.i].scrollIntoView({behavior:"smooth"})});
addEventListener("keydown",e=>{const i=D.findIndex(d=>d.classList.contains("on"));if(["ArrowDown","PageDown"," "].includes(e.key)&&S[i+1]){e.preventDefault();S[i+1].scrollIntoView({behavior:"smooth"})}if(["ArrowUp","PageUp"].includes(e.key)&&S[i-1]){e.preventDefault();S[i-1].scrollIntoView({behavior:"smooth"})}});
</script></body></html>`;
}

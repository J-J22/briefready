// Small server-rendered pages (proposal, customiser, verify, not found). Server only.
// Every value that came from a user is escaped; pages load nothing from other sites.
import { buildProposalHtml } from "@/lib/engine/proposal";
import { THEME_OPTIONS, validateTheme, type Theme } from "@/lib/engine/theme";
import { formatDate, formatINR, dealTotals, type Deal } from "@/lib/engine/deal";
import type { DealStatus } from "@/lib/api/handleDeals";
import type { DemoStep } from "@/lib/engine/demo";
import { brandHtml } from "@/lib/engine/brand";
import { istDay } from "@/lib/engine/payments";
import { clientLanguage } from "@/lib/engine/explain";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function html(body: string, status = 200, csp?: string): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      ...(csp ? { "Content-Security-Policy": csp } : {}),
    },
  });
}

/** The site's dark top bar for the sign-in, dashboard and invoice pages. `right` is trusted HTML. */
export const darkBar = (right: string, toDeals = true) => `<style>.dbar{background:#070b1a;color:#fff}.dbar>div{max-width:1180px;margin:0 auto;padding:14px 22px;display:flex;align-items:center;gap:14px}.dbar .sp{flex:1}.dbar a:not(.btn){color:#d5dcec;text-decoration:none;font-size:14px;font-weight:500}.dbar a:not(.btn):hover{color:#fff}.dbar .btn{white-space:nowrap;background:transparent;border-color:#3a4560;color:#fff}.dbar .btn:hover{background:#1a2238}@media(max-width:600px){.dbar>div{gap:8px;padding:12px 14px}.dbar .btn{padding:8px 11px}}@media print{.dbar{display:none}}</style><header class="dbar"><div><a href="/" aria-label="BriefReady home">${brandHtml(20, "#ffffff")}</a><span class="sp"></span>${toDeals ? `<a href="/dashboard">← Your deals</a>` : ""}${right}</div></header>`;

const shell = (title: string, body: string, css = "") => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>
@font-face{font-family:Manrope;src:url(/fonts/manrope.woff2) format("woff2");font-weight:200 800;font-display:swap}@font-face{font-family:Inter;src:url(/fonts/inter.woff2) format("woff2");font-weight:100 900;font-display:swap}h1,h2{font-family:Manrope,Inter,system-ui,sans-serif;letter-spacing:-.02em}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;font-family:Inter,'Segoe UI',system-ui,sans-serif;background:#faf8f4;color:#1d2330;line-height:1.55}a{color:#0f5e63}
.wrap{max-width:760px;margin:0 auto;padding:40px 22px}h1{font-size:30px;line-height:1.2;margin:0 0 10px}.m{color:#5b616b;font-size:14px}${css}</style></head><body>${body}</body></html>`;

export function notFoundPage(): Response {
  return html(shell("Link expired", `${darkBar("", false)}<main class="wrap" style="padding-top:12vh"><h1>This link has expired or doesn't exist</h1><p class="m" style="font-size:16px;margin:0 0 22px">Shared proposals are kept for 30 days. Ask the person who sent it for a new link.</p><a href="/" style="display:inline-block;padding:11px 18px;border-radius:10px;background:#101828;color:#fff;font-weight:600;font-size:15px;text-decoration:none">Go to BriefReady</a></main>`), 404, "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'");
}

/** The proposal the client opens (or the customiser's preview of it). */
export function proposalPage(id: string, data: { deal: Deal; theme: Theme; status: DealStatus; invoices?: { n: number; number: string }[] }, origin: string, preview?: Theme, razorpay = false, accept = ""): Response {
  const page = buildProposalHtml(data.deal, {
    theme: preview ?? data.theme,
    hosted: { id, status: data.status, verifyUrl: `${origin}/v/${id}`, preview: Boolean(preview), razorpay, invoices: data.invoices, lang: clientLanguage(data.deal, accept) },
  });
  const csp = preview
    ? "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'"
    : "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'";
  return html(page, 200, csp);
}

/** "?t=…" on the proposal URL = the customiser's unsaved theme (base64url JSON), validated. */
export function previewTheme(t: string | null): Theme | undefined {
  if (!t || t.length > 400 || !/^[A-Za-z0-9_-]+$/.test(t)) return undefined;
  try {
    const json = Buffer.from(t, "base64url").toString("utf8");
    return validateTheme(JSON.parse(json));
  } catch {
    return undefined;
  }
}

/**
 * The freelancer's customiser: presets + finishing touches with a live preview, Save, the link to
 * share, and live status (opened, accepted, paid) with "Mark advance received". The owner key is
 * in the address after "#", so it never reaches the server's logs; the page sends it in a header.
 */
export function customiserPage(id: string, data: { deal: Deal; theme: Theme }, origin: string): Response {
  const o = THEME_OPTIONS;
  const total = formatINR(dealTotals(data.deal).total);
  const shareUrl = `${origin}/p/${id}`;
  const css = `.app{display:grid;grid-template-columns:330px 1fr;height:100vh}@media(max-width:860px){.app{grid-template-columns:1fr;height:auto}.pv{height:80vh}}
.side{overflow:auto;padding:22px;border-right:1px solid #e4e1da;background:#fff}.pv{border:0;width:100%;height:100%;background:#fff}
h2{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#5b616b;margin:22px 0 8px}
.sw{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.sw button{border:2px solid transparent;border-radius:10px;padding:0;cursor:pointer;background:none;font:inherit;font-size:11px}
.sw button[aria-pressed=true]{border-color:#1d2330}.sw i{display:block;height:40px;border-radius:8px 8px 0 0}.sw span{display:block;padding:4px 0}
.seg{display:flex;flex-wrap:wrap;gap:6px}.seg button{padding:7px 11px;border-radius:8px;border:1px solid #d6d2c8;background:#fff;cursor:pointer;font:inherit;font-size:13px}.seg button[aria-pressed=true]{background:#1d2330;color:#fff;border-color:#1d2330}
.row{display:flex;gap:10px;align-items:center}input[type=color]{width:44px;height:34px;border:1px solid #d6d2c8;border-radius:8px;padding:2px;background:#fff}
.main{width:100%;margin-top:22px;padding:13px;border-radius:10px;border:0;background:#0f5e63;color:#fff;font:inherit;font-weight:700;cursor:pointer}
.link{display:flex;gap:6px;margin-top:10px}.link input{flex:1;min-width:0;padding:9px;border:1px solid #d6d2c8;border-radius:8px;font:inherit;font-size:13px}.link button{padding:9px 12px;border-radius:8px;border:1px solid #d6d2c8;background:#fff;cursor:pointer;font:inherit}
.st{margin-top:8px;font-size:14px;line-height:1.9}.st b{display:inline-block;min-width:16px}.ok{color:#2f6b4f}.no{color:#9aa0a8}.warn{background:#fff4e5;border:1px solid #f0c27a;border-radius:8px;padding:10px;font-size:13px}`;
  const btns = (group: string, items: { id: string; label: string }[]) => items.map((x) => `<button type="button" data-g="${group}" data-v="${esc(x.id)}">${esc(x.label)}</button>`).join("");
  const body = `<div class="app"><aside class="side">
<p style="margin:0 0 14px">${brandHtml(22, "#101828")}</p><p class="m" style="margin:0">Your proposal · ${esc(total)}</p><h1 style="font-size:22px;margin:4px 0 0">${esc(data.deal.p)}</h1>
<div id="keyerr" class="warn" hidden>This edit link is missing its private key. Open it from BriefReady again to save changes and see the live status.</div>
<h2>Start from a look</h2><div class="sw">${o.presets.map((p) => `<button type="button" data-g="preset" data-v="${p.id}"><i style="background:linear-gradient(135deg,${p.bg} 55%,${p.accent} 55%)"></i><span>${esc(p.label)}</span></button>`).join("")}</div>
<h2>Accent colour</h2><div class="row"><input type="color" id="accent" aria-label="Accent colour"><button type="button" class="seg" id="accReset" style="border:1px solid #d6d2c8;border-radius:8px;background:#fff;padding:7px 11px;cursor:pointer">Use the look's colour</button></div>
<h2>Font</h2><div class="seg">${btns("font", o.fonts)}</div>
<h2>Corners</h2><div class="seg">${btns("corners", o.corners)}</div>
<h2>Light or dark</h2><div class="seg">${btns("mode", [{ id: "", label: "As the look" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }])}</div>
<h2>Cover</h2><div class="seg">${btns("cover", o.covers)}</div>
<h2>Motion</h2><div class="seg">${btns("motion", [{ id: "on", label: "Animated" }, { id: "off", label: "Still" }])}</div>
<button type="button" class="main" id="save">Save and get the link</button><p class="m" id="saved" role="status"></p>
<h2>Share</h2><div class="link"><input id="url" readonly value="${esc(shareUrl)}" aria-label="Link to share"><button type="button" id="copy">Copy</button><button type="button" id="share">Share</button></div>
<h2>Live status</h2><div class="st" id="st"><span class="no">Waiting for the first view…</span></div><button type="button" class="link" id="recv" hidden style="margin-top:10px;padding:9px 12px;border-radius:8px;border:1px solid #2f6b4f;background:#fff;color:#2f6b4f;cursor:pointer;font:inherit">Mark advance received</button>
<p class="m" style="margin-top:24px">A quote and agreement template, not legal advice.</p>
</aside><iframe class="pv" id="pv" title="Preview of your proposal" src="/p/${id}?t="></iframe></div>
<script>
const ID=${JSON.stringify(id)},KEY=(new URLSearchParams(location.hash.slice(1))).get("key")||"";let T=${JSON.stringify(data.theme)};
const P=${JSON.stringify(Object.fromEntries(o.presets.map((p) => [p.id, p.accent])))};
const enc=t=>btoa(unescape(encodeURIComponent(JSON.stringify(t)))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");
let tm;const pv=()=>{clearTimeout(tm);tm=setTimeout(()=>{document.getElementById("pv").src="/p/"+ID+"?t="+enc(T)},180)};
function paint(){document.querySelectorAll("[data-g]").forEach(b=>{const g=b.dataset.g,v=b.dataset.v;let cur=g==="motion"?(T.motion===false?"off":"on"):(T[g]??(g==="mode"?"":undefined));b.setAttribute("aria-pressed",String(cur===v))});document.getElementById("accent").value=T.accent||P[T.preset]||"#0f5e63"}
document.querySelectorAll("[data-g]").forEach(b=>b.addEventListener("click",()=>{const g=b.dataset.g,v=b.dataset.v;if(g==="preset"){T={preset:v,motion:T.motion}}else if(g==="motion"){T.motion=v!=="off"}else if(g==="mode"&&!v){delete T.mode}else{T[g]=v}paint();pv()}));
document.getElementById("accent").addEventListener("input",e=>{T.accent=e.target.value;pv()});
document.getElementById("accReset").addEventListener("click",()=>{delete T.accent;paint();pv()});
const H={"Content-Type":"application/json","x-owner-key":KEY};
document.getElementById("save").addEventListener("click",async()=>{const s=document.getElementById("saved");s.textContent="Saving…";const r=await fetch("/api/deals/"+ID+"/theme",{method:"POST",headers:H,body:JSON.stringify({theme:T})}).then(x=>x.json()).catch(()=>({}));s.textContent=r.ok?"Saved. Your client sees this look.":(r.error||"Couldn't save. Try again.")});
document.getElementById("copy").addEventListener("click",async()=>{const u=document.getElementById("url");try{await navigator.clipboard.writeText(u.value)}catch(e){u.select()}document.getElementById("copy").textContent="Copied"});
document.getElementById("share").addEventListener("click",()=>{const u=document.getElementById("url").value;if(navigator.share)navigator.share({title:${JSON.stringify(data.deal.p)},url:u}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(u);document.getElementById("share").textContent="Copied"}});
const when=t=>t?new Date(t).toLocaleString([], {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
async function poll(){if(!KEY){document.getElementById("keyerr").hidden=false;return}if(document.hidden)return;const r=await fetch("/api/deals/"+ID+"/status",{headers:{"x-owner-key":KEY}}).then(x=>x.json()).catch(()=>null);if(!r)return;if(!r.ok){document.getElementById("keyerr").hidden=false;return}
const s=r.status,L=(ok,t)=>'<div class="'+(ok?"ok":"no")+'"><b>'+(ok?"✓":"·")+"</b> "+t+"</div>",e=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
document.getElementById("st").innerHTML=L(true,"Sent")+L(!!s.opened,s.opened?"Opened "+e(when(s.opened))+(s.opens>1?" · "+s.opens+" views":""):"Not opened yet")+L(!!s.accepted,s.accepted?"Accepted by "+e(s.accepted.name)+", "+e(when(s.accepted.at)):"Not accepted yet")+L(!!s.paidByClient,s.paidByClient?"Client says they've paid":"Advance not paid yet")+L(!!s.received,s.received?"Advance received":"Advance not received yet")+(s.delivered?L(true,"Delivered "+e(when(s.delivered))):"")+(r.lateDays>0?L(false,"Payment "+r.lateDays+(r.lateDays===1?" day":" days")+" late"):"");
document.getElementById("recv").hidden=!(s.accepted&&!s.received)}
document.getElementById("recv").addEventListener("click",async()=>{await fetch("/api/deals/"+ID+"/received",{method:"POST",headers:H,body:JSON.stringify({key:KEY})});poll()});
paint();pv();poll();setInterval(poll,5000);
</script>`;
  return html(shell(`Customise: ${data.deal.p}`, body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'unsafe-inline'; connect-src 'self'; frame-src 'self'; img-src data:; form-action 'none'; base-uri 'none'");
}

/** "Verify this agreement": is the record intact, and what happened when. */
export function verifyPage(v: { intact: boolean; project: string; parties: { from: string; to: string | null }; fingerprint: string; events: { seq: number; type: string; at: string; hash: string; name?: string; n?: number; via?: string; number?: string }[] }): Response {
  const what: Record<string, string> = { sent: "Proposal sent", opened: "Opened by the client", accepted: "Accepted", paid: "Client marked the advance as paid", received: "Freelancer confirmed the first payment", delivered: "Work marked as delivered", payment: "Payment received", invoice: "Document issued" };
  const rows = v.events.map((e) => `<li><b>${esc(what[e.type] ?? e.type)}${e.name ? ` by ${esc(e.name)}` : ""}${e.type === "payment" ? (e.via === "razorpay" ? " (confirmed by Razorpay)" : " (confirmed by the freelancer)") : ""}${e.number ? `: ${esc(e.number)}` : ""}</b><span>${esc(formatDate(istDay(e.at)))} · ${esc(new Date(new Date(e.at).getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16))} IST</span><code>${esc(e.hash.slice(0, 16))}…</code></li>`).join("");
  const css = `.badge{display:inline-block;padding:8px 14px;border-radius:8px;font-weight:700;margin:6px 0 18px}.ok{background:#e3f1ea;color:#2f6b4f}.bad{background:#fbe4e1;color:#b3261e}
ol{list-style:none;padding:0;border-left:2px solid #d6d2c8;margin:18px 0 0 6px}li{padding:0 0 22px 18px;position:relative}li::before{content:"";position:absolute;left:-7px;top:5px;width:12px;height:12px;border-radius:50%;background:#0f5e63}
li span{display:block;color:#5b616b;font-size:13px}code{font-size:12px;color:#5b616b}`;
  const body = `<div class="wrap"><p style="margin:0 0 18px">${brandHtml(24, "#101828")}</p><p class="m">Verify this agreement</p><h1>${esc(v.project)}</h1><p class="m">${esc(v.parties.from)}${v.parties.to ? ` and ${esc(v.parties.to)}` : ""}</p>
<div class="badge ${v.intact ? "ok" : "bad"}">${v.intact ? "✓ Record intact: nothing has been changed since it was written" : "✗ Changed after it was written: don't rely on this record"}</div>
<ol>${rows}</ol><p class="m">Each step carries a fingerprint (SHA-256) of itself and of the step before it, so editing any step, or the agreed terms, shows up here. Tamper-evident, not tamper-proof. Terms fingerprint: <code>${esc(v.fingerprint)}</code>.</p><p class="m">A record of acceptance made with BriefReady. Not legal advice.</p></div>`;
  return html(shell(`Verify: ${v.project}`, body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'");
}

// ---------- "Watch the whole journey" (/demo) ----------


/** Chat text → safe HTML: escape first, then *bold* and line breaks. */
const chat = (t: string) => esc(t).replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/_([^_\n]+)_/g, "<i>$1</i>").replace(/\n/g, "<br>");

function highlight(text: string, spans: { start: number; end: number; vague?: boolean }[]): string {
  const ok = spans.filter((s) => s.start >= 0 && s.end <= text.length && s.end > s.start).sort((a, b) => a.start - b.start);
  let out = "", at = 0;
  for (const s of ok) {
    if (s.start < at) continue;
    out += esc(text.slice(at, s.start)) + `<mark${s.vague ? ' class="v"' : ""}>${esc(text.slice(s.start, s.end))}</mark>`;
    at = s.end;
  }
  return out + esc(text.slice(at));
}

export function demoPage(steps: DemoStep[]): Response {
  const lines = (t: string) => chat(t).split("<br>").map((l, k) => `<span class="ln" style="--d:${Math.min(k, 14) * 70}ms">${l || "&nbsp;"}</span>`).join("");
  const chip = (kind: "ok" | "un" | "rep" | "you" | "extra", word: string) => `<span class="chip ${kind}"><i></i>${esc(word)}</span>`;
  const win = (title: string, inner: string) => `<div class="win"><div class="wbar"><span></span><span></span><span></span><b>${esc(title)}</b></div><div class="wbody">${inner}</div></div>`;
  const deal = (steps.find((x) => x.key === "deal") as Extract<DemoStep, { key: "deal" }> | undefined)?.deal;
  const panel = (s: DemoStep): string => {
    switch (s.key) {
      case "brief": {
        const spans = s.review.items.filter((i) => i.label === "confirmed" && i.quote?.source === "client").map((i) => i.quote!);
        const vague = s.review.items.filter((i) => i.label === "unclear" && i.quote?.source === "client").map((i) => ({ ...i.quote!, vague: true }));
        const ok = s.review.items.filter((i) => i.label === "confirmed").length, un = s.review.items.filter((i) => i.label === "unclear").length, miss = s.review.items.filter((i) => i.label === "missing").length;
        return win("briefready · /check", `<p class="lab">Client's message</p><p class="msg">${highlight(s.review.request, [...spans, ...vague])}</p><div class="chips">${chip("ok", `${ok} said clearly`)}${chip("un", `${un} vague`)}<span class="chip miss"><i></i>${miss} not mentioned</span></div><p class="lab">Your reply, ready to send</p><div class="reply">${lines(s.reply)}</div>`);
      }
      case "answers": {
        const settled = s.review.items.filter((i) => i.label === "confirmed").length;
        return win("client's phone · /c", `<p class="lab">The client tapped their answers</p><div class="reply blue">${lines(s.clientReply.replace(/\n\n?(Code|Acceptance code): \S+$/, ""))}</div><div class="kpi"><b>${settled}</b><span>points settled · ${s.review.questions.length ? `${s.review.questions.length} still to ask` : "nothing left to ask"}</span></div>${chip("rep", "Each answer quotes the client's reply")}`);
      }
      case "lock":
        return win("briefready · scope", `${chip("ok", "Scope locked")}<div class="reply">${lines(s.message)}</div>`);
      case "extra":
        return win("briefready · is this extra?", `<p class="lab">New ask</p><p class="msg sm">"bhai ek online ordering bhi daal do Razorpay ke saath, aur menu pe prices bhi"</p>${s.check.items.map((i) => `<div class="ver">${i.verdict === "new-work" ? chip("extra", "Extra") : i.verdict === "in-scope" ? chip("ok", "Already agreed") : chip("un", "Unclear")}<span>${esc(i.claim)}</span></div>`).join("")}<p class="lab">Polite reply with options</p><div class="reply">${lines(s.message)}</div>`);
      case "deal": {
        const t = dealTotals(s.deal);
        return win("briefready · quote", `<div class="stats"><div><b>${esc(formatINR(t.total))}</b><span>total${t.advance ? ` · ${esc(formatINR(t.advance))} to start` : ""}</span></div><div><b>${s.clauses}</b><span>numbered clauses</span></div><div><b class="${s.lawFlags ? "warn" : "good"}">${s.lawFlags}</b><span>Indian-law warnings</span></div></div><p class="small">Scope in the client's own words, price, advance, revisions, copyright, cancellation. Checked against the Contract Act, the Copyright Act and the MSMED Act before it's sent.</p><div class="chips">${chip("ok", "Contract Act")}${chip("ok", "Copyright Act")}${chip("ok", "MSMED 45-day rule")}</div>`);
      }
      case "accept":
        return win("client's phone · proposal", `<span class="stamp">Accepted ✓</span><div class="reply">${lines(s.acceptance.replace(/\n\n?(Code|Acceptance code): \S+$/, ""))}</div><span class="pay">Pay ${esc(formatINR(deal ? dealTotals(deal).advance ?? 0 : 0))} by UPI</span><p class="small">You see "opened", "accepted" and "paid" live. A Verify page shows if anything is changed later.</p>`);
    }
  };
  const names = ["Messy request", "Client answers", "Scope locked", "Is this extra?", "Quote + agreement", "Accepted + paid"];
  const pills = `<ol class="pills">${steps.map((_, k) => `<li><button type="button" data-go="${k}"><span>${k + 1}</span>${esc(names[k] ?? "")}</button></li>`).join("")}</ol>`;
  const slides = steps.map((s, k) => `<section class="step" data-i="${k}" ${k ? "hidden" : ""}><div class="copy"><p class="num">${String(k + 1).padStart(2, "0")}</p><p class="k">${esc(names[k] ?? s.title)}</p><h2>${esc(s.say)}</h2></div><div class="art">${panel(s)}</div></section>`).join("");
  const css = `:root{--night:#070b1a;--night2:#0a1126;--mint:#34d399;--haze:#a9b4c8;--snow:#f2f5fa;--ink:#101828;--body:#475467;--line:#e4e7ec;--ok:#067647;--okb:#dcfae6;--okhl:#d1fadf;--un:#b54708;--unb:#fef0c7;--unhl:#fdefd5;--rep:#1849a9;--repb:#e0edff;--you:#5925dc;--youb:#ebe9fe}
body{background:radial-gradient(1200px 600px at 80% -10%,#12305a55,transparent),radial-gradient(900px 500px at -10% 110%,#0b3b2e55,transparent),var(--night);color:var(--snow);font-family:Inter,ui-sans-serif,system-ui,sans-serif;min-height:100vh}
.top{display:flex;align-items:center;gap:18px;padding:16px 28px}.brand{margin-right:auto;display:flex;align-items:center;text-decoration:none}
.top a{color:var(--haze);text-decoration:none;font-size:14px}.top a:hover{color:#fff}
.pills{display:flex;gap:6px;list-style:none;margin:0;padding:6px 28px 0;overflow-x:auto;scrollbar-width:none}.pills button{display:flex;align-items:center;gap:8px;white-space:nowrap;border:1px solid #1d2a47;background:#0d1530;color:var(--haze);border-radius:999px;padding:7px 12px 7px 7px;font:inherit;font-size:13px;cursor:pointer}
.pills button span{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#16213f;font-size:12px}.pills button.on{color:#fff;border-color:var(--mint)}.pills button.on span{background:var(--mint);color:var(--night)}.pills button.done span{background:#14453a;color:var(--mint)}
.bar{height:2px;background:#16213f;margin:14px 28px 0;border-radius:2px;overflow:hidden}.bar i{display:block;height:2px;width:0;background:var(--mint)}
.stage{max-width:1200px;margin:0 auto;padding:28px 28px 120px}.step{display:grid;grid-template-columns:minmax(260px,.8fr) 1.4fr;gap:44px;align-items:start}@media(max-width:900px){.step{grid-template-columns:1fr;gap:20px}}
.num{font-family:Manrope,Inter,system-ui;font-size:64px;font-weight:800;line-height:1;margin:6px 0 4px;color:transparent;-webkit-text-stroke:1px #2a3a5e}.k{color:var(--mint);font-family:'Geist Mono',ui-monospace,monospace;font-size:12px;letter-spacing:.14em;text-transform:uppercase;margin:0 0 10px}
h2{font-family:Manrope,Inter,system-ui,sans-serif;font-size:clamp(24px,3vw,36px);line-height:1.15;margin:0;letter-spacing:-.02em;font-weight:800}
.win{background:#fff;color:var(--ink);border-radius:18px;box-shadow:0 50px 100px -30px rgb(0 0 0 / .75),0 0 0 1px #ffffff14;overflow:hidden}
.wbar{display:flex;align-items:center;gap:6px;padding:11px 14px;background:#f6f8fb;border-bottom:1px solid var(--line)}.wbar span{width:10px;height:10px;border-radius:50%;background:#d0d5dd}.wbar b{margin-left:10px;font-family:'Geist Mono',ui-monospace,monospace;font-size:12px;font-weight:500;color:#5b6576}
.wbody{padding:20px 22px 22px}.lab{font-family:'Geist Mono',ui-monospace,monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#5b6576;margin:4px 0 8px}
.msg{font-family:Newsreader,'Iowan Old Style',Georgia,serif;font-size:21px;line-height:1.55;margin:0 0 14px;color:var(--ink)}.msg.sm{font-size:17px}
mark{background:var(--okhl);color:var(--ok);border-bottom:2px solid #079455;padding:0 2px;border-radius:3px}mark.v{background:var(--unhl);color:var(--un);border-bottom-color:#dc6803}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 16px}.chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:600;margin:0 6px 8px 0}
.chip i{width:7px;height:7px;border-radius:50%}.chip.ok{background:var(--okb);color:var(--ok)}.chip.ok i{background:#12b76a}.chip.un{background:var(--unb);color:var(--un)}.chip.un i{background:#fdb022}
.chip.rep{background:var(--repb);color:var(--rep)}.chip.rep i{background:#2e90fa}.chip.extra{background:#fde8e4;color:#b42318}.chip.extra i{background:#f04438}.chip.miss{background:#f2f4f7;color:#5b6576;border:1px dashed #98a2b3}.chip.miss i{background:#98a2b3}
.reply{background:#f6f8fb;border:1px solid var(--line);border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.6;color:#1d2939;margin-bottom:12px}.reply.blue{background:#f5f9ff;border-color:#c9dcf7}
.ln{display:block;opacity:0;transform:translateY(4px);animation:ln .35s var(--e) forwards;animation-delay:var(--d)}@keyframes ln{to{opacity:1;transform:none}}
.ver{display:flex;align-items:center;gap:10px;margin:6px 0}.ver .chip{margin:0;min-width:120px;justify-content:center}.ver span:last-child{font-weight:600}
.kpi{display:flex;align-items:baseline;gap:10px;margin:6px 0 12px}.kpi b{font-family:Manrope,Inter,system-ui;font-size:40px;color:var(--ok)}.kpi span{color:var(--body)}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}.stats div{background:#f6f8fb;border:1px solid var(--line);border-radius:12px;padding:14px}.stats b{display:block;font-family:Manrope,Inter,system-ui;font-size:30px;font-weight:800}.stats b.good{color:var(--ok)}.stats b.warn{color:var(--un)}.stats span{color:var(--body);font-size:13px}
.small{color:var(--body);font-size:13.5px;line-height:1.55;margin:4px 0 12px}.stamp{display:inline-block;border:2px solid #079455;color:var(--ok);border-radius:8px;padding:4px 12px;font-weight:800;margin:0 0 12px;transform:rotate(-2deg)}
.pay{display:inline-block;background:var(--mint);color:var(--night);font-weight:800;padding:12px 18px;border-radius:12px;box-shadow:0 10px 24px -10px var(--mint)}
.ctl{position:fixed;left:0;right:0;bottom:0;display:flex;gap:10px;justify-content:center;align-items:center;padding:14px;background:linear-gradient(transparent,#070b1af2 35%)}
.ctl button,.ctl a{padding:11px 18px;border-radius:12px;border:1px solid #23314f;background:#0d1530;color:var(--snow);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}.ctl .pri{background:var(--mint);color:var(--night);border-color:var(--mint)}.ctl span{color:var(--haze);font-size:13px}
.step{--e:cubic-bezier(.22,1,.36,1)}.step .copy{animation:up .6s var(--e)}.step .art{animation:up .7s var(--e) .08s both}@keyframes up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
#end{display:block;text-align:center;padding-top:40px}#end h2{max-width:820px;margin:0 auto 26px;font-size:clamp(28px,4vw,48px)}#end .ctl{position:static;background:none;flex-wrap:wrap}
@media (prefers-reduced-motion:reduce){.ln,.step .copy,.step .art{animation:none;opacity:1;transform:none}.bar i{transition:none!important}}`;
  const body = `<header class="top"><a class="brand" href="/" aria-label="BriefReady home">${brandHtml(26)}</a><a href="/">Home</a><a href="/check">Try your own message</a></header>${pills}<div class="bar"><i id="bar"></i></div>
<main class="stage">${slides}<section class="step" id="end" data-i="${steps.length}" hidden><p class="k">That's the whole job</p><h2>From a messy message to an accepted, paid deal. Every point backed by the client's own words.</h2><div class="ctl"><a class="pri" href="/check">Try it with your own message</a><a href="/demo/proposal">See the proposal your client gets</a><button type="button" id="again">Watch again</button></div></section></main>
<nav class="ctl" id="nav"><button type="button" id="back">Back</button><button type="button" id="play" aria-pressed="true">Pause</button><button type="button" class="pri" id="next">Next</button><span id="pos" aria-live="polite"></span></nav>
<script>
const S=[...document.querySelectorAll(".step")],N=S.length,bar=document.getElementById("bar"),pos=document.getElementById("pos"),play=document.getElementById("play"),P=[...document.querySelectorAll("[data-go]")];
const still=matchMedia("(prefers-reduced-motion: reduce)").matches;let i=0,on=!still,t;
function show(k){i=Math.max(0,Math.min(N-1,k));S.forEach((s,j)=>s.hidden=j!==i);P.forEach((p,j)=>{p.classList.toggle("on",j===i);p.classList.toggle("done",j<i)});document.getElementById("nav").hidden=i===N-1;
pos.textContent=i<N-1?"Step "+(i+1)+" of "+(N-1):"";bar.style.transition="none";bar.style.width=(i/(N-1)*100)+"%";clearTimeout(t);
if(on&&i<N-1){requestAnimationFrame(()=>requestAnimationFrame(()=>{bar.style.transition="width 8s linear";bar.style.width=((i+1)/(N-1)*100)+"%"}));t=setTimeout(()=>show(i+1),8000)}scrollTo({top:0,behavior:still?"auto":"smooth"})}
P.forEach(p=>p.onclick=()=>show(+p.dataset.go));document.getElementById("next").onclick=()=>show(i+1);document.getElementById("back").onclick=()=>show(i-1);
document.getElementById("again").onclick=()=>{on=true;play.textContent="Pause";show(0)};
play.onclick=()=>{on=!on;play.textContent=on?"Pause":"Play";play.setAttribute("aria-pressed",String(on));show(i)};if(!on)play.textContent="Play";
addEventListener("keydown",e=>{if(e.key==="ArrowRight")show(i+1);if(e.key==="ArrowLeft")show(i-1)});show(0);
</script>`;
  return html(shell("BriefReady: the whole journey", body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'");
}

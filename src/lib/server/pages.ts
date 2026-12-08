// Small server-rendered pages (proposal, customiser, verify, not found). Server only.
// Every value that came from a user is escaped; pages load nothing from other sites.
import { buildProposalHtml } from "@/lib/engine/proposal";
import { THEME_OPTIONS, validateTheme, type Theme } from "@/lib/engine/theme";
import { formatDate, formatINR, dealTotals, type Deal } from "@/lib/engine/deal";
import type { DealStatus } from "@/lib/api/handleDeals";
import type { DemoStep } from "@/lib/engine/demo";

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

const shell = (title: string, body: string, css = "") => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;font-family:Inter,'Segoe UI',system-ui,sans-serif;background:#faf8f4;color:#1d2330}a{color:#0f5e63}
.wrap{max-width:760px;margin:0 auto;padding:40px 22px}h1{font-size:30px;margin:0 0 10px}.m{color:#5b616b;font-size:14px}${css}</style></head><body>${body}</body></html>`;

export function notFoundPage(): Response {
  return html(shell("Link expired", `<div class="wrap"><h1>This link has expired or doesn't exist</h1><p class="m">Shared proposals are kept for 30 days. Ask for a new link.</p></div>`), 404, "default-src 'none'; style-src 'unsafe-inline'");
}

/** The proposal the client opens (or the customiser's preview of it). */
export function proposalPage(id: string, data: { deal: Deal; theme: Theme; status: DealStatus }, origin: string, preview?: Theme): Response {
  const page = buildProposalHtml(data.deal, {
    theme: preview ?? data.theme,
    hosted: { id, status: data.status, verifyUrl: `${origin}/v/${id}`, preview: Boolean(preview) },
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
<p class="m" style="margin:0">Your proposal · ${esc(total)}</p><h1 style="font-size:22px;margin:4px 0 0">${esc(data.deal.p)}</h1>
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
document.getElementById("st").innerHTML=L(true,"Sent")+L(!!s.opened,s.opened?"Opened "+e(when(s.opened))+(s.opens>1?" · "+s.opens+" views":""):"Not opened yet")+L(!!s.accepted,s.accepted?"Accepted by "+e(s.accepted.name)+", "+e(when(s.accepted.at)):"Not accepted yet")+L(!!s.paidByClient,s.paidByClient?"Client says they've paid":"Advance not paid yet")+L(!!s.received,s.received?"Advance received":"Advance not received yet");
document.getElementById("recv").hidden=!(s.accepted&&!s.received)}
document.getElementById("recv").addEventListener("click",async()=>{await fetch("/api/deals/"+ID+"/received",{method:"POST",headers:H,body:JSON.stringify({key:KEY})});poll()});
paint();pv();poll();setInterval(poll,5000);
</script>`;
  return html(shell(`Customise: ${data.deal.p}`, body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-src 'self'; img-src data:; form-action 'none'; base-uri 'none'");
}

/** "Verify this agreement": is the record intact, and what happened when. */
export function verifyPage(v: { intact: boolean; project: string; parties: { from: string; to: string | null }; fingerprint: string; events: { seq: number; type: string; at: string; hash: string; name?: string }[] }): Response {
  const what: Record<string, string> = { sent: "Proposal sent", opened: "Opened by the client", accepted: "Accepted", paid: "Client marked the advance as paid", received: "Freelancer confirmed the advance" };
  const rows = v.events.map((e) => `<li><b>${esc(what[e.type] ?? e.type)}${e.name ? ` by ${esc(e.name)}` : ""}</b><span>${esc(formatDate(e.at))} · ${esc(new Date(e.at).toISOString().slice(11, 16))} UTC</span><code>${esc(e.hash.slice(0, 16))}…</code></li>`).join("");
  const css = `.badge{display:inline-block;padding:8px 14px;border-radius:8px;font-weight:700;margin:6px 0 18px}.ok{background:#e3f1ea;color:#2f6b4f}.bad{background:#fbe4e1;color:#b3261e}
ol{list-style:none;padding:0;border-left:2px solid #d6d2c8;margin:18px 0 0 6px}li{padding:0 0 18px 18px;position:relative}li::before{content:"";position:absolute;left:-7px;top:5px;width:12px;height:12px;border-radius:50%;background:#0f5e63}
li span{display:block;color:#5b616b;font-size:13px}code{font-size:12px;color:#5b616b}`;
  const body = `<div class="wrap"><p class="m">Verify this agreement</p><h1>${esc(v.project)}</h1><p class="m">${esc(v.parties.from)}${v.parties.to ? ` and ${esc(v.parties.to)}` : ""}</p>
<div class="badge ${v.intact ? "ok" : "bad"}">${v.intact ? "✓ Record intact: nothing has been changed since it was written" : "✗ Changed after it was written: don't rely on this record"}</div>
<ol>${rows}</ol><p class="m">Each step carries a fingerprint (SHA-256) of itself and of the step before it, so editing any step, or the agreed terms, shows up here. Tamper-evident, not tamper-proof. Terms fingerprint: <code>${esc(v.fingerprint)}</code>.</p><p class="m">A record of acceptance made with BriefReady. Not legal advice.</p></div>`;
  return html(shell(`Verify: ${v.project}`, body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'");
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
  const panel = (s: DemoStep): string => {
    switch (s.key) {
      case "brief": {
        const spans = s.review.items.filter((i) => i.label === "confirmed" && i.quote?.source === "client").map((i) => i.quote!);
        const vague = s.review.items.filter((i) => i.label === "unclear" && i.quote?.source === "client").map((i) => ({ ...i.quote!, vague: true }));
        return `<div class="two"><div class="card"><p class="lab">Client's message</p><p class="msg">${highlight(s.review.request, [...spans, ...vague])}</p><p class="leg"><span class="g"></span> said clearly · <span class="y"></span> vague, needs asking</p></div><div class="card"><p class="lab">Your reply, ready to send</p><p class="out">${chat(s.reply)}</p></div></div>`;
      }
      case "answers":
        return `<div class="two"><div class="card"><p class="lab">The client tapped their answers</p><p class="out">${chat(s.clientReply.replace(/\n\n?(Code|Acceptance code): \S+$/, ""))}</p></div><div class="card"><p class="lab">Your brief now</p><p class="big">${s.review.items.filter((i) => i.label === "confirmed").length} points settled</p><p class="m">${s.review.questions.length ? `${s.review.questions.length} still to ask` : "Nothing left to ask"} · every answer quotes the client's reply</p></div></div>`;
      case "lock":
        return `<div class="card"><p class="lab">One short scope both sides agree on</p><p class="out">${chat(s.message)}</p></div>`;
      case "extra":
        return `<div class="two"><div class="card"><p class="lab">New ask: "bhai ek online ordering bhi daal do Razorpay ke saath…"</p>${s.check.items.map((i) => `<p class="ver ${i.verdict}"><b>${i.verdict === "new-work" ? "Extra" : i.verdict === "in-scope" ? "Already agreed" : "Unclear"}</b> ${esc(i.claim)}</p>`).join("")}</div><div class="card"><p class="lab">Polite reply with options</p><p class="out">${chat(s.message)}</p></div></div>`;
      case "deal": {
        const t = dealTotals(s.deal);
        return `<div class="stats"><div><p class="big">${esc(formatINR(t.total))}</p><p class="m">total${t.advance ? `, ${esc(formatINR(t.advance))} to start` : ""}</p></div><div><p class="big">${s.clauses}</p><p class="m">numbered clauses</p></div><div><p class="big">${s.lawFlags}</p><p class="m">warnings under Indian law</p></div></div><p class="m c">Scope in the client's own words, price, advance, revisions, copyright, cancellation. Checked against the Contract Act, the Copyright Act and the MSMED Act before sending.</p>`;
      }
      case "accept":
        return `<div class="two"><div class="card"><p class="lab">The client accepted on the proposal page</p><p class="stamp">Accepted ✓</p><p class="out">${chat(s.acceptance.replace(/\n\n?(Code|Acceptance code): \S+$/, ""))}</p></div><div class="card"><p class="lab">Then paid the advance</p><span class="pay">Pay ${esc(formatINR(dealTotals((steps.find((x) => x.key === "deal") as Extract<DemoStep, { key: "deal" }>).deal).advance ?? 0))} by UPI</span><p class="m">Opens any UPI app. You see "accepted" and "paid" live, and a Verify page shows if anything changes later.</p></div></div>`;
    }
  };
  const slides = steps.map((s, i) => `<section class="step" data-i="${i}" ${i ? "hidden" : ""}><p class="k">${esc(s.title)}</p><h2>${esc(s.say)}</h2>${panel(s)}</section>`).join("");
  const css = `body{background:#0e1726;color:#e8eef7}.top{display:flex;align-items:center;gap:14px;padding:14px 22px;border-bottom:1px solid #1f2b42}.top a{color:#9fb3c8;text-decoration:none;font-size:14px}.top b{color:#fff;margin-right:auto}
.bar{height:3px;background:#1f2b42}.bar i{display:block;height:3px;width:0;background:#4cc3d9}
.stage{max-width:1100px;margin:0 auto;padding:34px 22px 120px}.k{color:#4cc3d9;text-transform:uppercase;letter-spacing:.12em;font-size:12px;margin:0 0 8px}h2{font-size:clamp(22px,3.2vw,34px);margin:0 0 22px;line-height:1.2;max-width:900px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:820px){.two{grid-template-columns:1fr}}
.card{background:#15213a;border:1px solid #22314f;border-radius:14px;padding:18px}.lab{color:#9fb3c8;font-size:12px;text-transform:uppercase;letter-spacing:.08em;margin:0 0 10px}
.msg{font-size:19px;line-height:1.6;margin:0}mark{background:#2f6b4f;color:#fff;border-radius:4px;padding:0 3px}mark.v{background:#8a6a1c}.leg{font-size:12px;color:#9fb3c8;margin:12px 0 0}.leg span{display:inline-block;width:10px;height:10px;border-radius:3px;vertical-align:middle}.g{background:#2f6b4f}.y{background:#8a6a1c}
.out{font-size:14.5px;line-height:1.65;margin:0;white-space:normal}.big{font-size:34px;font-weight:800;margin:0}.m{color:#9fb3c8;font-size:14px;margin:6px 0 0}.c{max-width:760px;margin-top:22px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.stats>div{background:#15213a;border:1px solid #22314f;border-radius:14px;padding:20px}
.ver{margin:8px 0;padding:10px 12px;border-radius:10px;background:#1b2a47}.ver b{display:inline-block;min-width:110px}.ver.new-work b{color:#f0b15a}.ver.in-scope b{color:#5fd39a}.ver.unclear b{color:#9fb3c8}
.stamp{display:inline-block;border:2px solid #5fd39a;color:#5fd39a;border-radius:8px;padding:4px 10px;font-weight:700;margin:0 0 10px}.pay{display:inline-block;background:#4cc3d9;color:#0e1726;font-weight:800;padding:12px 18px;border-radius:12px}
.ctl{position:fixed;left:0;right:0;bottom:0;display:flex;gap:10px;justify-content:center;align-items:center;padding:14px;background:#0e1726ee;border-top:1px solid #1f2b42}
.ctl button,.ctl a{padding:11px 16px;border-radius:10px;border:1px solid #2b3c5e;background:#15213a;color:#e8eef7;font:inherit;cursor:pointer;text-decoration:none}.ctl .pri{background:#4cc3d9;color:#0e1726;border-color:#4cc3d9;font-weight:700}
.step{animation:fade .45s ease}@keyframes fade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.step{animation:none}.bar i{transition:none!important}}
#end h2{max-width:none}`;
  const body = `<div class="top"><b>BriefReady</b><a href="/">Home</a><a href="/check">Try your own message</a></div><div class="bar"><i id="bar"></i></div>
<main class="stage">${slides}<section class="step" id="end" data-i="${steps.length}" hidden><p class="k">That's the whole job</p><h2>From a messy message to an accepted deal, with every point backed by the client's own words.</h2><div class="ctl" style="position:static;background:none;border:0;justify-content:flex-start;padding:0"><a class="pri" href="/check">Try it with your own message</a><a href="/demo/proposal">See the proposal your client gets</a><button type="button" id="again">Watch again</button></div></section></main>
<nav class="ctl"><button type="button" id="back">Back</button><button type="button" id="play" aria-pressed="true">Pause</button><button type="button" class="pri" id="next">Next</button><span class="m" id="pos" aria-live="polite"></span></nav>
<script>
const S=[...document.querySelectorAll(".step")],N=S.length,bar=document.getElementById("bar"),pos=document.getElementById("pos"),play=document.getElementById("play");
const still=matchMedia("(prefers-reduced-motion: reduce)").matches;let i=0,on=!still,t;
function show(k){i=Math.max(0,Math.min(N-1,k));S.forEach((s,j)=>s.hidden=j!==i);pos.textContent=i<N-1?"Step "+(i+1)+" of "+(N-1):"Done";bar.style.transition="none";bar.style.width=(i/(N-1)*100)+"%";clearTimeout(t);if(on&&i<N-1){requestAnimationFrame(()=>{bar.style.transition="width 7s linear";bar.style.width=((i+1)/(N-1)*100)+"%"});t=setTimeout(()=>show(i+1),7000)}scrollTo({top:0})}
document.getElementById("next").onclick=()=>show(i+1);document.getElementById("back").onclick=()=>show(i-1);document.getElementById("again").onclick=()=>{on=true;play.textContent="Pause";show(0)};
play.onclick=()=>{on=!on;play.textContent=on?"Pause":"Play";play.setAttribute("aria-pressed",String(on));show(i)};if(!on)play.textContent="Play";
addEventListener("keydown",e=>{if(e.key==="ArrowRight")show(i+1);if(e.key==="ArrowLeft")show(i-1)});show(0);
</script>`;
  return html(shell("BriefReady: the whole journey", body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
}

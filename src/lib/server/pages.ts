// Small server-rendered pages (proposal, customiser, verify, not found). Server only.
// Every value that came from a user is escaped; pages load nothing from other sites.
import { buildProposalHtml } from "@/lib/engine/proposal";
import { THEME_OPTIONS, validateTheme, type Theme } from "@/lib/engine/theme";
import { formatDate, formatINR, dealTotals, type Deal } from "@/lib/engine/deal";
import type { DealStatus } from "@/lib/api/handleDeals";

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

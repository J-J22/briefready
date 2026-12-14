// Sign-in page and the freelancer's dashboard (deal list, live status, nudges). Server only.
// Plain server-rendered pages like the proposal and Verify pages; data comes from /api/me.
import { brandHtml } from "@/lib/engine/brand";
import { darkBar, html } from "./pages";

const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; font-src 'self'; img-src data:; form-action 'self'; base-uri 'none'";

const shell = (title: string, body: string, css: string) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;font-family:Inter,'Segoe UI',system-ui,sans-serif;background:#f6f8fb;color:#101828;font-size:15px;line-height:1.5}
a{color:#1849a9}button,input{font:inherit}.m{color:#5b6576;font-size:14px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 16px;border-radius:10px;border:1px solid #d0d5dd;background:#fff;color:#101828;cursor:pointer;text-decoration:none;font-weight:600;font-size:14px}
.btn:hover{background:#f9fafb}.btn.dark{background:#101828;border-color:#101828;color:#fff}.btn.dark:hover{background:#1d2939}.btn:disabled{opacity:.5;cursor:default}
:focus-visible{outline:2px solid #2e90fa;outline-offset:2px}
@media (prefers-reduced-motion:no-preference){.fade{animation:f .25s ease-out}@keyframes f{from{opacity:0;transform:translateY(4px)}}}
${css}</style></head><body>${body}</body></html>`;

/** GET /login */
export function loginPage(error: string | null): Response {
  const css = `@font-face{font-family:Manrope;src:url(/fonts/manrope.woff2) format("woff2");font-weight:200 800;font-display:swap}@font-face{font-family:Inter;src:url(/fonts/inter.woff2) format("woff2");font-weight:100 900;font-display:swap}
body{background:#070b1a radial-gradient(90% 60% at 50% 0%,#16213f,transparent) no-repeat;min-height:100vh;padding-bottom:32px}.dbar{background:transparent}
.card{max-width:420px;margin:9vh auto 0;background:#fff;border:1px solid #e4e7ec;border-radius:16px;padding:32px;box-shadow:0 1px 2px rgb(16 24 40/.05),0 12px 32px -16px rgb(16 24 40/.18)}
h1{font-size:26px;letter-spacing:-.025em;line-height:1.2;margin:22px 0 6px;font-family:Manrope,Inter,sans-serif}label{display:block;font-weight:600;font-size:14px;margin:20px 0 6px}
input{width:100%;padding:11px 12px;border:1px solid #d0d5dd;border-radius:10px;font-size:15px}.full{width:100%;margin-top:12px}
.or{display:flex;align-items:center;gap:10px;color:#98a2b3;font-size:13px;margin:22px 0 10px}.or:before,.or:after{content:"";flex:1;height:1px;background:#e4e7ec}
.msg{border-radius:10px;padding:10px 12px;font-size:14px;margin-top:14px}.bad{background:#fef0c7;color:#b54708}.good{background:#dcfae6;color:#067647}@media(max-width:480px){.card{margin:5vh 14px 0;padding:26px 22px}}`;
  const body = `${darkBar("", false)}<main class="card fade">
<h1 style="margin-top:0">Sign in to your deals</h1><p class="m" style="margin:0">We email you a link. No password to remember.</p>
<form id="f" novalidate><label for="email">Your email</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
<button class="btn dark full" id="go" type="submit">Email me a sign-in link</button></form>
<div id="msg" role="status" aria-live="polite">${error ? `<p class="msg bad">${error}</p>` : ""}</div>
<div class="or">or</div><button class="btn full" id="demo" type="button">Try the demo account</button>
<p class="m" style="margin-top:12px">Your own copy, with made-up deals at every stage. No email needed.</p></main>
<script>
const msg=(t,ok)=>{document.getElementById("msg").innerHTML='<p class="msg '+(ok?"good":"bad")+'"></p>';document.querySelector("#msg p").textContent=t};
document.getElementById("f").addEventListener("submit",async e=>{e.preventDefault();const b=document.getElementById("go"),em=document.getElementById("email").value.trim();
if(!/^\\S+@\\S+\\.\\S+$/.test(em)){msg("Type your email address, like you@example.com.");return}
b.disabled=true;b.textContent="Sending…";const r=await fetch("/api/auth/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:em})}).then(x=>x.json()).catch(()=>({ok:false,error:"You seem to be offline. Try again."}));
b.disabled=false;b.textContent="Email me a sign-in link";r.ok?msg("Check your inbox at "+em+". The link works once, for 15 minutes.",true):msg(r.error||"Something went wrong. Try again.")});
document.getElementById("demo").addEventListener("click",async e=>{e.target.disabled=true;e.target.textContent="Opening the demo…";const r=await fetch("/api/auth/demo",{method:"POST"}).then(x=>x.json()).catch(()=>({}));if(r.ok)location.href="/dashboard";else{e.target.disabled=false;e.target.textContent="Try the demo account";msg("Couldn't open the demo. Try again.")}});
</script>`;
  return html(shell("Sign in · BriefReady", body, css), 200, CSP);
}

const APP_CSP = "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; img-src data:; form-action 'self'; base-uri 'none'";
const appPage = (title: string, script: string[], hero: string, main: string) => html(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · BriefReady</title><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/app/deals.css">${script.map((x) => `<script type="module" src="/app/${x}"></script>`).join("")}</head><body><header class="hero"><div class="in"><div class="bar"><a href="/" aria-label="BriefReady home">${brandHtml(22, "#ffffff")}</a><span class="sp"></span><span class="m" id="who"></span><a class="btn mt" href="/check">New check</a><button class="btn" id="out" type="button">Sign out</button></div>${hero}</div></header><main class="in">${main}</main></body></html>`, 200, APP_CSP);

/** GET /dashboard (the page itself; signed-out visitors are sent to /login by the route). The
 *  scripts are in public/app; the data comes from /api/me. */
export function dashboardPage(): Response {
  return appPage("Your deals", ["dashboard.js", "work.js"],
    `<p class="demo" id="demo" hidden>This is your own demo copy with made-up deals, so try any button. Sign in with your email to keep real ones.</p>
<p id="load">Loading your deals…</p><noscript><p class="demo">This page needs JavaScript.</p></noscript>
<div class="empty" id="empty" hidden><h1>No deals yet</h1><p>Check a client message, make the quote, then choose “Share proposal”. The deal shows up here and moves by itself when your client opens, accepts and pays.</p><a class="btn mt" href="/check">Check a message</a></div>
<div id="full" hidden><div class="hd"><h1><span id="n"></span> <span id="w">loose ends</span></h1><div class="nums" id="nums"><span><b class="fig" id="received"></b>received</span><span><b class="fig" id="coming"></b>still to come</span><span><b class="fig" id="late"></b>late</span></div></div>
<svg id="map" aria-hidden="true"></svg><section id="pan" aria-live="polite" aria-label="What to do now"><div id="pin"><div><h2 id="say"></h2><p id="why"></p></div><div id="btn"></div></div></section></div>`,
    `<div class="two" id="board" hidden><section class="card rows" id="rows" aria-label="All deals"></section></div><p class="m" id="note" role="status"></p>
<section id="work" hidden><h2 class="h">Briefs and scopes</h2><div class="card" style="margin:12px 0"><div class="top"><p class="t" id="worksay"></p><button class="btn" id="workbtn" type="button"></button></div><ul class="pay" id="worklist" hidden></ul><div class="acts"><button class="btn" id="workall" type="button" hidden>Delete all from my account</button></div></div><p class="m" id="worknote" role="status" style="padding-bottom:40px"></p></section>`);
}

/** GET /dashboard/:id : one deal in full. Data from /api/me/deals/:id. */
export function dealPage(): Response {
  return appPage("Deal", ["deal.js"],
    `<nav class="cr"><a href="/dashboard">← All deals</a><a id="nx" hidden></a></nav><p id="load">Loading…</p><noscript><p class="demo">This page needs JavaScript.</p></noscript>
<div id="full" hidden><div class="who"><span id="av" aria-hidden="true"></span><div><h1 id="nm"></h1><p id="pj"></p></div><div class="am"><b id="tt"></b><span id="st"></span></div></div><svg id="trk" aria-hidden="true"></svg>
<section id="pan" aria-live="polite" aria-label="What to do now"><div id="pin"><div><h2 id="say"></h2><p id="why"></p></div><div id="btn"></div></div></section></div>`,
    `<p class="m" id="note" role="status"></p><div class="gd" id="board" hidden><div><section class="card"><h2>The full story</h2><div id="start"></div><ol id="log"></ol></section></div>
<div><section class="card"><h2>Payments</h2><div id="pay"></div></section><section class="card" id="msgw" hidden><div class="ch"><h2>Reminder, ready to send</h2><button class="btn" type="button" id="cp" data-remind="1" data-copy="">Copy</button></div><p id="msg"></p></section><section class="card"><h2>Everything you sent</h2><div id="docs"></div></section></div><section class="card all"><h2 id="ah"></h2><div id="agreed"></div></section></div>`);
}

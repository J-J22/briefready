// Sign-in page and the freelancer's dashboard (deal list, live status, nudges). Server only.
// Plain server-rendered pages like the proposal and Verify pages; data comes from /api/me.
import { brandHtml } from "@/lib/engine/brand";
import { html } from "./pages";

const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; form-action 'self'; base-uri 'none'";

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
  const css = `.card{max-width:420px;margin:12vh auto 0;background:#fff;border:1px solid #e4e7ec;border-radius:16px;padding:32px;box-shadow:0 1px 2px rgb(16 24 40/.05),0 12px 32px -16px rgb(16 24 40/.18)}
h1{font-size:24px;margin:22px 0 6px;font-family:Manrope,Inter,sans-serif}label{display:block;font-weight:600;font-size:14px;margin:20px 0 6px}
input{width:100%;padding:11px 12px;border:1px solid #d0d5dd;border-radius:10px;font-size:15px}.full{width:100%;margin-top:12px}
.or{display:flex;align-items:center;gap:10px;color:#98a2b3;font-size:13px;margin:22px 0 10px}.or:before,.or:after{content:"";flex:1;height:1px;background:#e4e7ec}
.msg{border-radius:10px;padding:10px 12px;font-size:14px;margin-top:14px}.bad{background:#fef0c7;color:#b54708}.good{background:#dcfae6;color:#067647}`;
  const body = `<main class="card fade"><a href="/" aria-label="BriefReady home">${brandHtml(22, "#101828")}</a>
<h1>Sign in to your deals</h1><p class="m" style="margin:0">We email you a link. No password to remember.</p>
<form id="f" novalidate><label for="email">Your email</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
<button class="btn dark full" id="go" type="submit">Email me a sign-in link</button></form>
<div id="msg" role="status" aria-live="polite">${error ? `<p class="msg bad">${error}</p>` : ""}</div>
<div class="or">or</div><button class="btn full" id="demo" type="button">Try the demo account</button>
<p class="m" style="margin-top:12px">The demo has sample deals at every stage, shared by everyone trying it.</p></main>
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

/** GET /dashboard (the page itself; signed-out visitors are sent to /login by the route). */
export function dashboardPage(): Response {
  const css = `header{background:#fff;border-bottom:1px solid #e4e7ec}.bar{max-width:1040px;margin:0 auto;padding:14px 22px;display:flex;align-items:center;gap:14px}.bar .sp{flex:1}.bar .btn{white-space:nowrap}@media(max-width:600px){#who{display:none}.bar{gap:8px}.bar .btn{padding:8px 11px}}
.wrap{max-width:1040px;margin:0 auto;padding:28px 22px 60px}h1{font-family:Manrope,Inter,sans-serif;font-size:26px;margin:0}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:20px 0 26px}@media(max-width:700px){.stats{grid-template-columns:repeat(2,1fr)}}
.stat{background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:14px 16px}.stat b{display:block;font-size:24px;font-family:Manrope,Inter,sans-serif}.stat span{color:#5b6576;font-size:13px}
.deal{background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:18px;margin-bottom:12px;box-shadow:0 1px 2px rgb(16 24 40/.04)}
.top{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.top .t{flex:1;min-width:220px}.t h2{font-size:17px;margin:0 0 2px}
.pill{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:600;white-space:nowrap}
.s-sent{background:#eef2f6;color:#475467}.s-opened{background:#e0edff;color:#1849a9}.s-accepted{background:#ebe9fe;color:#5925dc}.s-paid{background:#fef0c7;color:#b54708}.s-received,.s-complete{background:#dcfae6;color:#067647}.s-delivered{background:#e0edff;color:#1849a9}
.pay{list-style:none;margin:12px 0 0;padding:0;border-top:1px solid #e4e7ec}.pay li{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #e4e7ec;font-size:14px}.pay .g{flex:1;min-width:200px}.pay .late{color:#b54708;font-weight:600}.pay .btn{padding:6px 11px;font-size:13px}
.steps,.lbl{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}.steps{margin:14px 0 4px}.steps i{height:6px;border-radius:3px;background:#e4e7ec}.steps i.on{background:#12b76a}
.lbl{font-size:12px;color:#5b6576}@media(max-width:600px){.lbl{font-size:11px}}
.nudge{margin-top:14px;border:1px solid #fdb022;background:#fffaeb;border-radius:12px;padding:12px 14px}.nudge p{margin:0}.nudge q{display:block;margin:8px 0;padding:8px 10px;background:#fff;border-radius:8px;border:1px solid #fde7b0;font-family:Newsreader,Georgia,serif;font-size:15px}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.acts .btn{padding:7px 12px;font-size:13px}
.empty{text-align:center;background:#fff;border:1px dashed #d0d5dd;border-radius:14px;padding:44px 20px}
.demo{background:#ebe9fe;color:#5925dc;border-radius:10px;padding:10px 14px;font-size:14px;margin-top:14px}
.h{font-family:Manrope,Inter,sans-serif;font-size:20px;margin:30px 0 0}#worklist{max-height:420px;overflow-y:auto}#worklist .g{overflow-wrap:anywhere}
.skel{height:120px;border-radius:14px;background:linear-gradient(90deg,#eef2f6,#f9fafb,#eef2f6);background-size:200% 100%;margin-bottom:12px}
@media (prefers-reduced-motion:no-preference){.skel{animation:sh 1.4s linear infinite}@keyframes sh{to{background-position:-200% 0}}}`;
  const body = `<header><div class="bar"><a href="/" aria-label="BriefReady home">${brandHtml(20, "#101828")}</a><span class="sp"></span><span class="m" id="who"></span><a class="btn dark" href="/check">New check</a><button class="btn" id="out" type="button">Sign out</button></div></header>
<main class="wrap"><h1>Your deals</h1><p class="m" style="margin:4px 0 0">Live status of every proposal you've shared. Updates on its own.</p><div id="demo"></div>
<div class="stats" id="stats" aria-live="polite"></div><div id="list"><div class="skel"></div><div class="skel"></div></div><p class="m" id="note" role="status"></p>
<section id="work" hidden><h2 class="h">Briefs and scopes</h2><div class="deal" style="margin-top:10px"><div class="top"><p class="t" id="worksay" style="margin:0"></p><button class="btn" id="workbtn" type="button"></button></div><ul class="pay" id="worklist" hidden></ul><div class="acts"><button class="btn" id="workall" type="button" hidden>Delete all from my account</button></div></div><p class="m" id="worknote" role="status"></p></section></main>
<script>
const STEPS=[["sent","Sent","○"],["opened","Opened","◐"],["accepted","Accepted","✓"],["received","Started","₹"],["delivered","Delivered","➜"],["complete","Paid in full","✓✓"]];
const IDX=Object.fromEntries(STEPS.map((s,i)=>[s[0],i]));IDX.paid=2;
const PILL={paid:["","Client says paid","₹"],received:["","Advance received","₹"]};
const e=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const when=t=>t?new Date(t).toLocaleDateString([], {day:"numeric",month:"short"}):"";
let claimed=false,DEALS=[];
async function claimLocal(){if(claimed)return;claimed=true;let all={};try{all=JSON.parse(localStorage.getItem("briefready.deals.v1")||"{}")}catch(_){}
const shared=Object.values(all).map(d=>d&&d.shared).filter(Boolean);if(!shared.length)return 0;
let n=0;for(const s of shared){const r=await fetch("/api/me/deals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:s.id,ownerKey:s.ownerKey})}).then(x=>x.json()).catch(()=>({}));if(r.ok)n++}return n}
function card(d){const i=IDX[d.stage],s=PILL[d.stage]||STEPS[i];const st=d.status;
const detail=[st.opened?"Opened "+when(st.opened)+(st.opens>1?" · "+st.opens+" views":""):"Not opened yet",st.accepted?"Accepted by "+e(st.accepted.name)+" on "+when(st.accepted.at):"",st.delivered?"Delivered "+when(st.delivered):"",st.received?"":st.paidByClient?"Client says they paid "+when(st.paidByClient):""].filter(Boolean).join(" · ");
const nudge=d.nudge?'<div class="nudge"><p><b>Needs a nudge:</b> '+e(d.nudge.title)+'</p>'+(d.nudge.message?'<q>'+e(d.nudge.message)+'</q><button class="btn" type="button" data-copy="'+e(d.nudge.message)+'">Copy message</button>':"")+'</div>':"";
const act=(a,n,t)=>'<button class="btn" type="button" data-act="'+a+'" data-id="'+e(d.id)+'" data-n="'+n+'">'+t+'</button>';
const pays=st.accepted?'<ul class="pay">'+d.payments.map(p=>'<li><span class="g"><b>'+e(p.amount)+'</b> '+e(p.title)+'<br><span class="m">'+(p.paidAt?"✓ Received "+when(p.paidAt):p.overdueDays?'<span class="late">⚠ '+p.overdueDays+(p.overdueDays===1?" day":" days")+' late</span>'+(p.interest?" · about "+e(p.interest)+" interest so far (MSMED Act estimate)":""):p.due?"Due "+when(p.due):p.afterDelivery?"Due after delivery":"Due before work starts")+'</span></span>'
+(p.paidAt?"":act("received",p.n,"Mark received"))+(p.invoice?'<a class="btn" href="/i/'+e(d.id)+'/'+p.n+'" target="_blank" rel="noreferrer">'+e(p.invoice)+'</a>':p.doc==="Receipt voucher"&&!p.paidAt?"":'<a class="btn" href="/i/'+e(d.id)+'/'+p.n+'/new#key='+e(d.key)+'" target="_blank" rel="noreferrer">Make '+e(p.doc.toLowerCase())+'</a>')+'</li>').join("")+'</ul>':"";
return '<article class="deal fade"><div class="top"><div class="t"><h2>'+e(d.project)+'</h2><div class="m">'+(d.client?e(d.client)+" · ":"")+e(d.total)+" · sent "+when(d.sentAt)+" · valid until "+when(d.validUntil)+'</div></div><span class="pill s-'+d.stage+'"><span aria-hidden="true">'+s[2]+'</span>'+s[1]+'</span></div>'
+'<div class="steps" aria-hidden="true">'+STEPS.map((_,k)=>'<i class="'+(k<=i?"on":"")+'"></i>').join("")+'</div><div class="lbl" aria-hidden="true">'+STEPS.map(x=>'<span>'+x[1]+'</span>').join("")+'</div>'
+'<p class="m" style="margin:10px 0 0">'+detail+'</p>'+nudge+pays
+'<div class="acts"><a class="btn" href="'+e(d.editLink)+'" target="_blank" rel="noreferrer">Open proposal</a><button class="btn" type="button" data-copy="'+e(d.link)+'">Copy client link</button><a class="btn" href="/v/'+e(d.id)+'" target="_blank" rel="noreferrer">Verify record</a>'+(st.accepted&&d.stage!=="complete"?act("delivered",0,st.delivered?"Delivered again":"Mark work delivered"):"")+'</div></article>'}
async function load(){if(document.hidden)return;const r=await fetch("/api/me").then(x=>x.json()).catch(()=>null);
if(!r){document.getElementById("note").textContent="Offline. Showing the last update.";return}if(!r.ok){location.href="/login";return}
document.getElementById("note").textContent="";document.getElementById("who").textContent=r.email;
document.getElementById("demo").innerHTML=r.demo?'<p class="demo">This is the shared demo account. Sign in with your own email to keep your real deals.</p>':"";
const D=r.deals;DEALS=D;const c=k=>D.filter(d=>IDX[d.stage]>=IDX[k]).length,wait=D.filter(d=>d.nudge).length;
document.getElementById("stats").innerHTML=[["Deals",D.length],["Opened",c("opened")],["Accepted",c("accepted")],["Need a nudge",wait]].map(x=>'<div class="stat"><b>'+x[1]+'</b><span>'+x[0]+'</span></div>').join("");
document.getElementById("list").innerHTML=D.length?D.map(card).join(""):'<div class="empty"><h2 style="margin:0 0 6px">No deals yet</h2><p class="m">Check a client message, make the quote, then tap “Share proposal”. It shows up here with its live status.</p><a class="btn dark" href="/check">Check a message</a></div>'}
const ASK={delivered:"Mark the work as delivered today? The client sees this, and the payment due date counts from today.",received:"Has this money arrived in your account? This goes on the deal's record and can't be undone."};
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-act]");if(!b)return;const d=DEALS.find(x=>x.id===b.dataset.id),a=b.dataset.act;if(!d||!confirm(ASK[a]))return;b.disabled=true;
const r=await fetch("/api/deals/"+d.id+"/"+a,{method:"POST",headers:{"Content-Type":"application/json","x-owner-key":d.key},body:JSON.stringify(a==="received"?{key:d.key,n:Number(b.dataset.n)}:{})}).then(x=>x.json()).catch(()=>({}));
if(r.ok)load();else{b.disabled=false;document.getElementById("note").textContent=r.error||"Couldn't save. Try again."}});
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-copy]");if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);const t=b.textContent;b.textContent="Copied";setTimeout(()=>b.textContent=t,1500)}catch(_){prompt("Copy this:",b.dataset.copy)}});
document.getElementById("out").addEventListener("click",async()=>{await fetch("/api/auth/logout",{method:"POST"}).catch(()=>{});location.href="/login"});
// Briefs and scopes: saved only if turned on for this device (key and shape shared with components/storage.ts).
const W=x=>document.getElementById(x),SK="briefready.sync.v1",ls=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(_){return d}};let WHO="",WDEMO=false;
const work=(m,b)=>fetch("/api/me/work",b?{method:m,headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}:{}).then(x=>x.json()).catch(()=>({ok:false,error:"You seem to be offline. Try again."}));
const isOn=()=>{const s=ls(SK,{});return !!s.on&&s.who===WHO};
async function loadWork(){const r=await work();if(!r.ok)return;WHO=r.who;WDEMO=r.demo;const on=isOn();W("work").hidden=false;
W("worksay").textContent=WDEMO?"Samples. With your own account you can save every brief and scope, and open them on any device.":on?"New checks and locked scopes on this device are saved to your account, with phones and emails hidden. Kept for a year after the last change.":"Your briefs and scopes are only in this browser. Save them to your account to open them on any device. We then store your clients' messages (phones and emails hidden), your scopes and your quotes until you delete them or a year after the last change.";
W("workbtn").hidden=WDEMO;W("workbtn").textContent=on?"Stop saving from this device":"Save my briefs and scopes";W("workbtn").className=on?"btn":"btn dark";
W("worklist").hidden=!r.items.length;W("workall").hidden=WDEMO||!r.items.length;
W("worklist").innerHTML=r.items.map(x=>'<li><span class="g"><b>'+(x.kind==="brief"?"Brief":"Locked scope")+'</b> · '+when(x.at)+'<br>'+e(x.title)+'</span><a class="btn" href="/check#open='+e(x.kind)+':'+e(x.id)+'">Open</a>'+(WDEMO?"":'<button class="btn" type="button" data-del="'+e(x.id)+'" data-kind="'+e(x.kind)+'">Delete</button>')+'</li>').join("")}
W("workbtn").addEventListener("click",async()=>{const b=W("workbtn"),say=W("worknote");say.textContent="";
if(isOn()){localStorage.setItem(SK,JSON.stringify({...ls(SK,{}),on:false}));say.textContent="Stopped. What's already in your account stays until you delete it.";return loadWork()}
const scopes=ls("briefready.scopes.v1",[]),deals=ls("briefready.deals.v1",{}),checks=ls("briefready.scopeChecks.v1",{});
const items=ls("briefready.recent.v1",[]).map(({at,...data})=>({kind:"brief",id:data.id,at,data})).concat(scopes.map(s=>({kind:"scope",id:s.id,at:s.lockedAt,data:{scope:s,...(deals[s.id]?{deal:deals[s.id]}:{}),...(checks[s.id]?{check:checks[s.id]}:{})}}))).filter(x=>!String(x.id).startsWith("demo-"));
b.disabled=true;b.textContent="Saving…";let bad="";for(let i=0;i<items.length&&!bad;i+=5){const r=await work("POST",{who:WHO,again:true,items:items.slice(i,i+5)});if(!r.ok)bad=r.error||"Couldn't save. Try again."}
b.disabled=false;if(!bad){try{localStorage.setItem(SK,JSON.stringify({on:true,who:WHO,marks:{}}))}catch(_){bad="This browser blocks storage, so saving can't stay on."}}
say.textContent=bad||(items.length?"Saved "+items.length+" from this device. New ones are saved as you work.":"On. New checks are saved as you work.");loadWork()});
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-del]");if(!b||!confirm("Delete this from your account? A copy may stay in the browser you made it in."))return;b.disabled=true;const r=await work("DELETE",{kind:b.dataset.kind,id:b.dataset.del});W("worknote").textContent=r.ok?"Deleted.":r.error;loadWork()});
W("workall").addEventListener("click",async()=>{if(!confirm("Delete all saved briefs and scopes from your account, and stop saving from this device? Your shared deals stay."))return;const r=await work("DELETE",{all:true});if(r.ok)localStorage.setItem(SK,JSON.stringify({...ls(SK,{}),on:false}));W("worknote").textContent=r.ok?"Deleted. Saving is off on this device.":r.error;loadWork()});
loadWork();
(async()=>{await load();const n=document.querySelector(".demo")?0:await claimLocal();if(n){document.getElementById("note").textContent="Added "+n+" proposal"+(n>1?"s":"")+" made on this device.";load()}})();
setInterval(load,10000);document.addEventListener("visibilitychange",load);
</script>`;
  return html(shell("Your deals · BriefReady", body, css), 200, CSP);
}

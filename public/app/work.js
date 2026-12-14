// The "Briefs and scopes" part of the dashboard.
import { esc as e, when } from "./line.js";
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

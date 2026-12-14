// The printable invoice / receipt voucher, and the form that makes it. Server only; every value escaped.
import { brandHtml } from "@/lib/engine/brand";
import { formatDate, type Deal } from "@/lib/engine/deal";
import { KIND_LABEL, SAC_HINT, STATES, type Invoice, type InvoiceKind } from "@/lib/engine/invoice";
import { formatPaise, type Owed } from "@/lib/engine/payments";
import { darkBar, esc, html } from "./pages";

const CSS = `*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;font-family:Inter,'Segoe UI',system-ui,sans-serif;background:#f6f8fb;color:#101828;font-size:15px;line-height:1.5}
.m{color:#5b6576;font-size:13px}.btn{display:inline-block;padding:10px 16px;border-radius:10px;border:1px solid #d0d5dd;background:#fff;color:#101828;cursor:pointer;font:inherit;font-weight:600;font-size:14px}.btn.dark{background:#101828;color:#fff}.btn:disabled{opacity:.5}:focus-visible{outline:2px solid #2e90fa;outline-offset:2px}`;
const SHEET = `.sheet{max-width:760px;margin:24px auto;background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:36px}.hd{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}.hd h1{font-size:26px;margin:0}.two{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:26px 0}
@media(max-width:560px){.two{grid-template-columns:1fr}.sheet{padding:20px}}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:13px;color:#5b6576}td,th{padding:9px 0;border-bottom:1px solid #e4e7ec}td:last-child,th:last-child{text-align:right;white-space:nowrap}.tot td{font-weight:700;font-size:17px}.paid{color:#067647;font-weight:700}.sign{margin-top:54px;text-align:right}.sign span{border-top:1px solid #101828;padding-top:6px}
.how{margin:18px 0 0;padding:12px 14px;border:1px solid #e4e7ec;border-radius:10px;font-size:14px}.how.late{border-color:#fdb022;background:#fffaeb}
@media print{body{background:#fff}.bar{display:none!important}.sheet{border:0;margin:0;max-width:none;padding:0}}`;
const page = (title: string, body: string, css: string) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${CSS}${css}</style></head><body>${body}</body></html>`;

/** The sheet. `paidOn` is looked up live, so an invoice shows as paid once the money arrives. */
function sheet(v: Invoice, paidOn: string | null): string {
  const party = (label: string, p: Invoice["from"]) => `<div><span class="m">${label}</span><br><b>${esc(p.name)}</b>${p.address ? `<br>${esc(p.address)}` : ""}${p.state ? `<br>State: ${esc(STATES[p.state])} (${esc(p.state)})` : ""}${p.gstin ? `<br>GSTIN: ${esc(p.gstin)}` : ""}</div>`;
  const row = (a: string, b: string, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${a}</td><td>${b}</td></tr>`;
  const gst = v.kind !== "invoice";
  return `<main class="sheet"><div class="hd"><div><h1>${KIND_LABEL[v.kind]}</h1><span class="m">${esc(v.project)}</span></div><div><b>No. ${esc(v.number)}</b><br>Date: ${esc(formatDate(v.date))}</div></div>
<div class="two">${party("From", v.from)}${party("To", v.to)}</div>
<table><thead><tr><th>${gst ? `Service (SAC ${esc(v.sac ?? "")})` : "Service"}</th><th>Amount</th></tr></thead><tbody>${v.lines.map((l) => row(esc(l.label), formatPaise(l.paise))).join("")}
${gst ? row("Taxable value", formatPaise(v.taxable)) + v.taxes.map((t) => row(`${t.label} at ${t.pct}%`, formatPaise(t.paise))).join("") : ""}${row(v.kind === "receipt" ? "Advance received, GST included" : "Total", formatPaise(v.total), "tot")}
${v.advance ? row("Less: advance received", `−${formatPaise(v.advance)}`) : ""}${v.kind === "receipt" ? "" : row(paidOn ? "Balance due" : "Amount due", formatPaise(paidOn ? 0 : v.due), "tot")}</tbody></table>
${paidOn || v.kind === "receipt" ? "" : howToPay(v)}
${paidOn ? `<p class="paid">✓ Received on ${esc(formatDate(paidOn))}</p>` : ""}
<p class="m">${gst ? `Place of supply: ${esc(STATES[v.to.state ?? ""] ?? "")} (${esc(v.to.state ?? "")}). Tax payable under reverse charge: No.` : "The supplier isn't registered under GST, so no GST is charged."}</p>
<p class="sign"><span>Signature of ${esc(v.from.name)}</span></p></main>`;
}

/** When and how to pay. Nothing here for money that has already arrived. */
function howToPay(v: Invoice): string {
  const late = v.payBy && v.payBy < v.date;
  const how = [v.upi && `UPI: <b>${esc(v.upi)}</b>`, v.payNote && esc(v.payNote)].filter(Boolean).join(" · ");
  const lines = [
    v.payBy && `<b>${late ? `Overdue: this was due on ${esc(formatDate(v.payBy))}` : `Pay by ${esc(formatDate(v.payBy))}`}</b>`,
    how && `How to pay: ${how}`,
    v.udyam && `Udyam registration: ${esc(v.udyam)}.${late ? " Interest on late payment may be due under the MSMED Act, 2006." : ""}`,
  ].filter(Boolean);
  return lines.length ? `<p class="how${late ? " late" : ""}">${lines.join("<br>")}</p>` : "";
}

export const invoiceHtml = (v: Invoice, paidOn: string | null) => page(`${KIND_LABEL[v.kind]} ${v.number}`, sheet(v, paidOn), SHEET);

export function invoicePage(v: Invoice, paidOn: string | null): Response {
  const bar = `<div class="bar" style="max-width:760px;margin:20px auto 0;padding:0 12px;display:flex;justify-content:space-between;align-items:center">${brandHtml(20, "#101828")}<button class="btn dark" type="button" onclick="print()">Print or save as PDF</button></div>`;
  return html(page(`${KIND_LABEL[v.kind]} ${v.number}`, bar + sheet(v, paidOn), SHEET), 200, "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'");
}

export function newInvoicePage(id: string, f: { deal: Deal; item: Owed; kind: InvoiceKind }): Response {
  const gst = f.deal.gst !== null, what = KIND_LABEL[f.kind].toLowerCase();
  const css = `.wrap{display:grid;grid-template-columns:360px 1fr;gap:20px;max-width:1180px;margin:0 auto;padding:24px 16px}@media(max-width:860px){.wrap{grid-template-columns:1fr}}h1{font-size:22px;margin:16px 0 4px}label{display:block;font-weight:600;font-size:14px;margin:14px 0 4px}label span{font-weight:400;color:#5b6576}input,select{width:100%;padding:10px;border:1px solid #d0d5dd;border-radius:9px;font:inherit;background:#fff}
iframe{width:100%;height:80vh;border:1px solid #e4e7ec;border-radius:14px;background:#fff}.acts{display:flex;gap:8px;margin-top:18px}.err{color:#b54708;min-height:22px}`;
  const field = (k: string, label: string, hint = "", value = "", max = 200) => `<label for="${k}">${label}${hint ? ` <span>${hint}</span>` : ""}</label><input id="${k}" name="${k}" maxlength="${max}" value="${esc(value)}">`;
  const body = `${darkBar("")}<div class="wrap"><form id="f"><h1>Make ${f.kind === "invoice" ? "an" : "a"} ${what}</h1><p class="m">${esc(f.deal.p)} · ${esc(formatPaise(f.item.amountPaise))}${gst ? ` · your GSTIN ${esc(f.deal.gst!.id)}` : ""}</p>
${field("fromAddress", "Your address", gst ? "" : "(optional)")}${field("to", "Client's name", "", f.deal.to ?? "", 80)}${field("toAddress", "Client's address", gst ? "(needed with a GSTIN, or from ₹50,000)" : "(optional)")}
${gst ? `<label for="toState">Client's state <span>(decides CGST + SGST or IGST)</span></label><select id="toState" name="toState"><option value="">Pick a state</option>${Object.entries(STATES).map(([c, s]) => `<option value="${c}">${esc(s)}</option>`).join("")}</select>${field("toGstin", "Client's GSTIN", "(if they have one)", "", 15)}${field("sac", "Service code (SAC)", SAC_HINT[f.deal.t] ? "(our suggestion, please check)" : "(6 digits, ask your CA if unsure)", SAC_HINT[f.deal.t], 6)}` : ""}
<div class="acts"><button class="btn" type="submit">Preview</button><button class="btn dark" type="button" id="issue" disabled>Issue ${what}</button></div><p class="err" id="err" role="alert"></p>
<p class="m">Issuing takes the next number in your series and can't be edited, so preview first. Anyone with the link can open it.${gst ? " For clients in India only. Check with your CA before filing." : ""}</p></form><iframe id="pv" title="Preview" sandbox></iframe></div>
<script>
const KEY=new URLSearchParams(location.hash.slice(1)).get("key")||"",F=document.getElementById("f"),B=document.getElementById("issue"),E=document.getElementById("err");
try{F.fromAddress.value=localStorage.getItem("briefready.address.v1")||""}catch(e){}
async function go(preview){E.textContent="";const d=Object.fromEntries(new FormData(F));const r=await fetch("/api/deals/${id}/invoice",{method:"POST",headers:{"Content-Type":"application/json","x-owner-key":KEY},body:JSON.stringify({n:${f.item.n},details:d,preview})}).then(x=>x.json()).catch(()=>({error:"No connection. Try again."}));
if(!r.ok){E.textContent=r.error||"Something went wrong. Try again.";return}try{localStorage.setItem("briefready.address.v1",d.fromAddress)}catch(e){}if(preview){document.getElementById("pv").srcdoc=r.html;B.disabled=false}else location.replace("/i/${id}/${f.item.n}")}
F.addEventListener("submit",e=>{e.preventDefault();go(true)});F.addEventListener("input",()=>{B.disabled=true});B.addEventListener("click",async()=>{B.disabled=true;await go(false);B.disabled=false});
</script>`;
  return html(page(`Make ${f.kind === "invoice" ? "an" : "a"} ${what}`, body, css), 200, "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; frame-src 'self'; form-action 'none'; base-uri 'none'");
}

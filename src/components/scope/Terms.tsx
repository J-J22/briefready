"use client";

// The agreement's terms: the choices in the quote form, the list both sides read, and the downloads.
// Every clause is fixed wording from lib/contract; nothing here writes or edits one.

import type { ReactNode } from "react";
import { AlertTriangle, ChevronDown, FileText, Info } from "lucide-react";
import { OPTIONAL_CLAUSES, buildContract, exportContract, termLines, type ExportFormat, type OptionalClause } from "@/lib/engine/contract";
import type { Deal } from "@/lib/engine/deal";
import { Segmented } from "../parts";
import type { TermsForm } from "../scopeView";
import { Field, INPUT } from "./bits";

const CLAUSE_NAMES: Record<OptionalClause, string> = {
  "DSP-ADVANCE": "Work starts once the advance arrives",
  "DSP-CANCEL": "Paid for work done if they cancel",
  "DSP-WRITTEN": "Messages count as written approval",
  "DSP-WORKFILES": "Source files not included",
  "DSP-EXPENSES": "Client pays for fonts, stock photos, travel",
  "DSP-FEEDBACK": "Feedback within 5 working days",
  "DSP-PORTFOLIO": "You can show the work in your portfolio",
};

/** Their plain lines leave out something that matters: when the advance is due, and the client's right to use the work. */
const NO_SUMMARY = ["Payment", "Copyright"];

/** The numbered terms. The exact wording is what counts; the plain line is a guide where it helps. */
export function Clauses({ deal }: { deal: Deal }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-5 p-0">
      {buildContract(deal).clauses.map((c) => (
        <li key={c.number} className="grid break-inside-avoid grid-cols-[32px_1fr] text-[15px] leading-[23px]">
          <span className="tabular-nums text-body">{c.number}.</span>
          <span className="min-w-0 break-words text-ink">
            <strong className="font-semibold">{c.heading}</strong>
            <span className="mt-1 block whitespace-pre-line">{termLines(c.text)}</span>
            {!NO_SUMMARY.includes(c.heading) && c.plain.length < c.text.length * 0.8 && <span className="mt-1.5 block whitespace-pre-line text-[14px] leading-[22px] text-body">In short: {termLines(c.plain)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

const DETAILS = "group rounded-xl border border-line2 bg-white";
const SUMMARY = "flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-[14px] font-semibold text-ink hover:bg-soft [&::-webkit-details-marker]:hidden";

function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className={DETAILS}>
      <summary className={SUMMARY}>{title} <ChevronDown className="size-4 flex-none text-mute transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
      <div className="flex flex-col gap-3 border-t border-line px-3.5 py-3.5">{children}</div>
    </details>
  );
}

/** "Add terms" in the quote form. Off by default, so nobody sends terms they haven't seen. */
export function TermsFields({ id, deal, terms, set, today }: { id: string; deal: Deal; terms: TermsForm; set: (patch: Partial<TermsForm>) => void; today: string }) {
  const { on } = terms;
  const { clauses, findings } = buildContract(deal);
  return (
    <section aria-label="Terms" className="flex flex-col gap-3 rounded-xl border border-line2 p-3.5">
      <button type="button" role="switch" aria-checked={on} onClick={() => set({ on: !on })} className="flex min-h-11 items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold leading-6 text-ink">Add terms</span>
          <span className="block text-[14px] leading-5 text-body">Payment, revisions, copyright and cancellation, accepted together with the quote.</span>
        </span>
        <span className={`inline-flex h-[26px] w-[46px] flex-none items-center rounded-full p-[3px] transition-colors ${on ? "justify-end bg-ok" : "bg-line2"}`} aria-hidden="true">
          <span className="block size-5 rounded-full bg-white shadow-xs" />
        </span>
      </button>

      {on && (
        <>
          <div className="flex items-end gap-3">
            <Field id={`terms-date-${id}`} label="Delivery date (optional)">
              <input id={`terms-date-${id}`} type="date" min={today} value={terms.date} onChange={(e) => set({ date: e.target.value })} className={INPUT} />
            </Field>
            <Field id={`terms-due-${id}`} label="Payment due (days)">
              <input id={`terms-due-${id}`} value={terms.due} onChange={(e) => set({ due: e.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" maxLength={3} className={INPUT} />
            </Field>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[14px] font-semibold leading-5 text-body">Copyright, once paid in full</span>
            <Segmented
              label="Copyright"
              full
              value={terms.ip}
              options={[{ value: "licence", label: "You keep it, client can use the work", short: "You keep it" }, { value: "assign", label: "Goes to the client" }]}
              onChange={(ip) => set({ ip: ip as TermsForm["ip"] })}
            />
          </div>
          {terms.ip === "assign" && (
            <div className="flex items-end gap-3">
              <Field id={`terms-years-${id}`} label="For how many years">
                <input id={`terms-years-${id}`} value={terms.years} onChange={(e) => set({ years: e.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" maxLength={2} className={INPUT} />
              </Field>
              <Field id={`terms-where-${id}`} label="Where">
                <input id={`terms-where-${id}`} value={terms.where} onChange={(e) => set({ where: e.target.value })} maxLength={60} placeholder="India, or worldwide" className={INPUT} />
              </Field>
            </div>
          )}

          {findings.map((f) => {
            const calm = f.severity === "info";
            return (
              <div key={f.ruleId} className={`flex gap-2.5 rounded-xl px-3.5 py-3 text-[14px] leading-5 ${calm ? "bg-soft2 text-body" : "bg-unb text-un"}`}>
                {calm ? <Info className="mt-px size-4 flex-none" aria-hidden="true" /> : <AlertTriangle className="mt-px size-4 flex-none" aria-hidden="true" />}
                {calm ? (
                  <details className="min-w-0"><summary className="cursor-pointer list-none font-semibold text-ink underline underline-offset-2 [&::-webkit-details-marker]:hidden">{f.title}</summary><span className="mt-1 block">{f.message} {f.fix}</span></details>
                ) : (
                  <span className="min-w-0"><strong className="block font-semibold">{f.severity === "red" ? "Fix before sending" : "Check this"}: {f.title}</strong>{f.message} {f.fix}</span>
                )}
              </div>
            );
          })}

          <More title="More choices">
            <fieldset className="m-0 flex flex-col border-0 p-0">
              <legend className="sr-only">Clauses to include</legend>
              {OPTIONAL_CLAUSES.map((x) => (
                <label key={x} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] leading-[22px] text-ink">
                  <input type="checkbox" checked={terms.x.includes(x)} onChange={(e) => set({ x: OPTIONAL_CLAUSES.filter((y) => (y === x ? e.target.checked : terms.x.includes(y))) })} className="size-5 flex-none accent-ink" />
                  {CLAUSE_NAMES[x]}
                </label>
              ))}
            </fieldset>
            <div className="flex">
              <Field id={`terms-udyam-${id}`} label="Udyam number (only if registered)">
                <input id={`terms-udyam-${id}`} value={terms.udyam} onChange={(e) => set({ udyam: e.target.value.toUpperCase() })} maxLength={19} autoComplete="off" placeholder="UDYAM-MH-01-1234567" className={INPUT} />
              </Field>
            </div>
            {terms.udyam.trim() && (
              <Segmented label="Enterprise size" full value={terms.size} options={[{ value: "micro", label: "Micro" }, { value: "small", label: "Small" }]} onChange={(size) => set({ size: size as TermsForm["size"] })} />
            )}
          </More>
          <More title={`Read all ${clauses.length} terms`}><Clauses deal={deal} /></More>
          <p className="m-0 text-[13.5px] leading-5 text-body">A template, not legal advice. Read it before you send it.</p>
        </>
      )}
    </section>
  );
}

/** Saves the agreement as a text file. */
export function Downloads({ deal, accepted, className }: { deal: Deal; accepted?: { name: string; at: string }; className: string }) {
  const save = (format: ExportFormat) => {
    const url = URL.createObjectURL(new Blob([exportContract(deal, format, accepted)], { type: format === "md" ? "text/markdown" : "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `agreement.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000); // slow browsers still need it
  };
  return (
    <>
      <button type="button" onClick={() => save("txt")} className={className}><FileText className="size-4" aria-hidden="true" /> Download .txt</button>
      <button type="button" onClick={() => save("md")} className={className}><FileText className="size-4" aria-hidden="true" /> Download .md</button>
    </>
  );
}

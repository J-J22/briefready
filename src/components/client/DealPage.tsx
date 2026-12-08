"use client";

// /d: the quote both sides see. What's included (with the client's own words), what isn't, the price
// the freelancer typed, and the terms. Accepting gives a reply with a code that only matches this
// exact quote. "Save as PDF" is the browser's print, with the buttons hidden.

import { useState, type ReactNode } from "react";
import { Check, FileDown, IndianRupee } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { DEAL_NOTES, buildAcceptance, dealTotals, decodeDealLink, formatDate, formatINR, upiLink, type Deal } from "@/lib/engine/deal";
import { voice } from "@/lib/engine/voice";
import { CopyButton, CopyIcon, ShareButton, useCopy } from "../parts";
import { dealExpired, scopeDate } from "../scopeView";
import { OUTLINE } from "../scope/bits";
import { Clauses, Downloads } from "../scope/Terms";
import { LinkShell } from "./Shell";

const EN = {
  quote: "Quote",
  both: "Quote and terms",
  terms: "Terms",
  termsNote: "Accepting the quote accepts these terms too.",
  by: (from: string, to?: string) => (to ? `From ${from} to ${to}` : `From ${from}`),
  get: "What you get",
  also: "Also agreed",
  not: "Not included",
  rev: "Revisions",
  ap: "Final approval",
  dl: "Deadline",
  open: "Still to confirm",
  tbc: "To be confirmed",
  price: "Price",
  subtotal: "Subtotal",
  total: "Total",
  adv: (pct: number) => (pct === 100 ? "Due upfront (100%)" : `To start (${pct}%)`),
  until: "Valid until",
  pay: "Payment",
  payNow: (sum: string) => `Pay ${sum} to start`,
  payBy: (sum: string) => `Pay ${sum} by UPI`,
  scan: "Scan with any UPI app, or use the UPI ID.",
  payCheck: (from: string) => `The money goes straight to ${from}. Check the name in your UPI app before you pay.`,
  scanShort: "Scan to pay the advance",
  copyId: "Copy UPI ID",
  accept: "Accept quote",
  acceptBoth: "Accept quote and terms",
  name: "Your name",
  confirm: "Accept",
  cancel: "Cancel",
  pdf: "Save as PDF",
  expired: (d: string) => `This quote was valid until ${d}. Ask for a new one.`,
  accepted: (n: string, d: string) => `Accepted by ${n} on ${d}`,
  then: "Send this reply back the same way you got the link. Keep the code at the end.",
  copy: "Copy my reply",
  send: "Share",
};
const HI: typeof EN = {
  ...EN,
  by: (from, to) => (to ? `${from} ki taraf se ${to} ke liye` : `${from} ki taraf se`),
  get: "Aapko kya milega",
  also: "Yeh bhi tay hua",
  not: "Isme shamil nahi",
  termsNote: "Quote accept karne par yeh terms bhi accept hote hain. Terms English mein hain.",
  open: "Abhi confirm karna hai",
  tbc: "Abhi confirm karna hai",
  adv: (pct) => (pct === 100 ? "Pehle dena hai (100%)" : `Shuru karne ke liye (${pct}%)`),
  until: "Kab tak valid",
  payNow: (sum) => `Shuru karne ke liye ${sum} bhejiye`,
  payBy: (sum) => `UPI se ${sum} bhejiye`,
  scan: "Kisi bhi UPI app se scan kijiye, ya UPI ID use kijiye.",
  payCheck: (from) => `Paise seedhe ${from} ko jaate hain. Pay karne se pehle UPI app mein naam check kar lijiye.`,
  scanShort: "Advance ke liye scan kijiye",
  copyId: "UPI ID copy karo",
  name: "Aapka naam",
  expired: (d) => `Yeh quote ${d} tak valid tha. Naya quote maang lijiye.`,
  accepted: (n, d) => `${n} ne ${d} ko accept kiya`,
  then: "Jahan se link mila, wahin yeh reply bhej dijiye. End ka code mat hatana.",
  copy: "Mera reply copy karo",
  send: "Share karo",
};

type Done = { name: string; at: string; reply: string };

export function DealPage() {
  return <LinkShell decode={decodeDealLink}>{(deal, hash) => <Quote key={hash} deal={deal} />}</LinkShell>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid break-inside-avoid gap-x-5 gap-y-1 border-t border-line px-4 py-3 sm:grid-cols-[140px_1fr] sm:px-6 print:grid-cols-[140px_1fr] print:px-0 print:py-2">
      <dt className="text-[14.5px] leading-6 text-body">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-[16px] leading-6 text-ink">{children}</dd>
    </div>
  );
}

function Proofs({ list }: { list: Deal["d"] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {list.map((x, i) => (
        <li key={i} className="flex gap-2.5">
          <Check className="mt-1 size-4 flex-none text-ok" strokeWidth={2.5} aria-hidden="true" />
          <span className="min-w-0 break-words">
            {voice(x.c, "freelancer")}
            {x.q && <span className="block font-serif text-[16px] italic leading-[23px]"><span className="hx hx-c">“{x.q}”</span></span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Money({ label, amount, strong = false }: { label: string; amount: number; strong?: boolean }) {
  return (
    <tr className={strong ? "border-t border-line2 text-[18px] font-semibold text-ink" : "text-[16px] font-normal text-ink"}>
      <th scope="row" className="break-words py-1.5 pr-4 text-left [font-weight:inherit]">{label}</th>
      <td className="whitespace-nowrap py-1.5 text-right align-top tabular-nums">{formatINR(amount)}</td>
    </tr>
  );
}

/** After accepting: pay the advance straight to the freelancer. Phones open a UPI app, bigger screens
 *  show a QR code. Nothing goes through BriefReady, so it can't know whether it was paid. */
const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });
function PayAdvance({ deal, t, done }: { deal: Deal; t: typeof EN; done: Done }) {
  const { advance } = dealTotals(deal);
  // "@" may stay as it is in a link, and some UPI apps only read it that way.
  const link = upiLink(deal)?.replace("%40", "@");
  const { copied, copy } = useCopy();
  if (!link || !advance || !deal.upi) return null;
  return (
    <section ref={intoView} aria-labelledby="pay" className="flex items-center gap-6 border-t border-line bg-soft px-4 py-5 sm:px-6 print:hidden">
      <div className="min-w-0 flex-1">
        <p className="m-0 flex items-center gap-2 text-[15px] font-semibold leading-6 text-ok">
          <Check className="size-[18px] flex-none" strokeWidth={2.5} aria-hidden="true" /> {t.accepted(done.name, scopeDate(done.at))}
        </p>
        <h2 id="pay" className="m-0 mt-1 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink">{t.payNow(formatINR(advance))}</h2>
        <p className="m-0 mt-1 text-[15px] leading-[22px] text-body max-sm:hidden">{t.scan}</p>
        <a href={link} className={`${PRIMARY} mt-3 w-full no-underline sm:hidden`}><IndianRupee className="size-[18px]" aria-hidden="true" /> {t.payBy(formatINR(advance))}</a>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="min-w-0 break-all text-[16px] font-semibold leading-6 text-ink">{deal.upi}</span>
          <button type="button" onClick={() => void copy(deal.upi!)} className={`${OUTLINE} bg-white`}><CopyIcon copied={copied} /> {t.copyId}<span aria-live="polite" className="sr-only">{copied ? "Copied" : ""}</span></button>
        </div>
        <p className="m-0 mt-3 text-[14px] leading-5 text-body">{t.payCheck(deal.from)}</p>
      </div>
      <figure className="m-0 flex flex-none flex-col items-center gap-2 max-sm:hidden">
        <QRCodeSVG value={link} size={168} marginSize={2} title={t.payBy(formatINR(advance))} className="rounded-xl border border-line" />
        <figcaption className="text-[14px] font-semibold leading-5 text-ink">{t.scanShort}</figcaption>
      </figure>
    </section>
  );
}

function Quote({ deal }: { deal: Deal }) {
  const t = deal.tone === "hinglish" ? HI : EN;
  const notes = DEAL_NOTES[deal.tone];
  const sum = dealTotals(deal);
  const [done, setDone] = useState<Done | null>(null);
  const tbc = <span className="rounded-md border border-dashed border-miss px-1.5 py-0.5 text-[14px] text-body">{t.tbc}</span>;

  return (
    <>
      <main className="mx-auto max-w-[720px] px-4 pb-8 pt-6 print:max-w-none print:p-0">
        <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
          <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 pb-4 pt-5 sm:px-6 print:px-0 print:pt-0">
            <div className="min-w-0">
              <p className="m-0 text-[14.5px] leading-5 text-body">{deal.c ? t.both : t.quote} · {formatDate(deal.at)}</p>
              <h1 className="m-0 mt-1 break-words text-[26px] font-semibold leading-8 tracking-[-0.02em] text-ink">{deal.p}</h1>
              <p className="m-0 mt-1 break-words text-[16px] leading-6 text-body">{t.by(deal.from, deal.to)}</p>
            </div>
            <p className="m-0 font-display text-[30px] font-semibold leading-9 tracking-[-0.02em] tabular-nums text-ink">{formatINR(sum.total)}</p>
          </header>
          {done && <PayAdvance deal={deal} t={t} done={done} />}
          <dl className="m-0">
            <Row label={t.get}>{deal.d.length ? <Proofs list={deal.d} /> : tbc}</Row>
            {deal.a.length > 0 && <Row label={t.also}><Proofs list={deal.a} /></Row>}
            {deal.ni.length > 0 && <Row label={t.not}>{deal.ni.join(", ")}</Row>}
            <Row label={t.rev}>{deal.rev ?? tbc}</Row>
            <Row label={t.ap}>{deal.ap ? voice(deal.ap, "freelancer") : tbc}</Row>
            <Row label={t.dl}>{deal.dl ?? tbc}</Row>
            {deal.open.length > 0 && <Row label={t.open}>{deal.open.join(", ")}</Row>}
            <Row label={t.price}>
              <table className="w-full border-collapse">
                <tbody>
                  {deal.lines.map((l, i) => <Money key={i} label={l.label} amount={l.amount} />)}
                  {deal.gst && <Money label={t.subtotal} amount={sum.subtotal} />}
                  {deal.gst && <Money label={`GST ${deal.gst.pct}% (GSTIN ${deal.gst.id})`} amount={sum.gst} />}
                  <Money label={t.total} amount={sum.total} strong />
                  {deal.adv !== null && sum.advance !== null && <Money label={t.adv(deal.adv)} amount={sum.advance} />}
                </tbody>
              </table>
            </Row>
            {(deal.pay || deal.upi) && <Row label={t.pay}>{[deal.upi && `UPI: ${deal.upi}`, deal.pay].filter(Boolean).join(", or ")}</Row>}
            <Row label={t.until}>{formatDate(deal.until)}</Row>
          </dl>
          {deal.c && (
            <section aria-labelledby="terms" className="border-t border-line px-4 py-5 sm:px-6 print:px-0">
              <h2 id="terms" className="m-0 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink">{t.terms}</h2>
              <p className="m-0 mb-4 mt-0.5 text-[14.5px] leading-[22px] text-body">{t.termsNote}</p>
              <Clauses deal={deal} />
              <div className="mt-5 flex flex-wrap gap-2 print:hidden"><Downloads deal={deal} accepted={done ?? undefined} className={OUTLINE} /></div>
            </section>
          )}
          <footer className="border-t border-line px-4 py-4 sm:px-6 print:px-0">
            <p className="m-0 text-[15px] leading-[22px] text-ink">{notes.change}</p>
            <p className="m-0 mt-2 text-[13.5px] leading-5 text-body">{notes.disclaimer}</p>
            {done && (
              <p className="m-0 mt-3 flex items-center gap-2 text-[16px] font-semibold text-ok">
                <Check className="size-[18px] flex-none" strokeWidth={2.5} aria-hidden="true" /> {t.accepted(done.name, scopeDate(done.at))}
              </p>
            )}
          </footer>
        </article>
      </main>
      <div className="sticky bottom-0 border-t border-line bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-16px_rgba(16,24,40,.25)] print:hidden">
        <div className="mx-auto max-w-[688px]">
          <Actions deal={deal} t={t} done={done} setDone={setDone} />
        </div>
      </div>
    </>
  );
}

const PRIMARY = "inline-flex h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-ink px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2939] disabled:opacity-40";
const SECOND = "inline-flex h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-line2 px-4 text-[15px] font-semibold text-ink hover:bg-soft";

function Actions({ deal, t, done, setDone }: { deal: Deal; t: typeof EN; done: Done | null; setDone: (d: Done) => void }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(deal.to ?? "");
  const pdf = (
    <button type="button" onClick={() => window.print()} aria-label={t.pdf} className={SECOND}>
      <FileDown className="size-4" aria-hidden="true" /> <span className="sm:hidden">PDF</span><span className="max-sm:hidden">{t.pdf}</span>
    </button>
  );

  if (done) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <p className="m-0 text-[14px] leading-5 text-ink" aria-live="polite">{t.then}</p>
          {/* no room for a third button on a phone */}
          <button type="button" onClick={() => window.print()} className="-my-2 h-11 flex-none whitespace-nowrap text-[14px] font-semibold text-ink underline underline-offset-2 sm:hidden">{t.pdf}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={done.reply} label={t.copy} size="lg" className="flex-1" />
          <ShareButton text={done.reply} label={t.send} className="flex-1" />
          <span className="contents max-sm:hidden">{pdf}</span>
        </div>
      </div>
    );
  }
  if (dealExpired(deal)) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 min-w-0 flex-1 text-[15px] font-medium leading-[22px] text-un">{t.expired(formatDate(deal.until))}</p>
        {pdf}
      </div>
    );
  }
  if (naming) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const now = new Date();
          setDone({ name: name.trim(), at: now.toISOString(), reply: buildAcceptance(deal, name, now) });
        }}
        className="flex flex-col gap-1.5"
      >
        <label htmlFor="accept-name" className="text-[14px] font-semibold leading-5 text-body">{t.name}</label>
        <div className="flex gap-2">
          <input
            id="accept-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="name"
            className="h-[52px] min-w-0 flex-1 rounded-[10px] border border-line2 px-3 text-[16px] text-ink outline-none focus:border-ink"
          />
          <button type="submit" disabled={!name.trim()} className={PRIMARY}>{t.confirm}</button>
          <button type="button" onClick={() => setNaming(false)} className="h-[52px] rounded-lg px-2 text-[14px] font-medium text-body hover:text-ink">{t.cancel}</button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => setNaming(true)} className={`${PRIMARY} flex-1`}>
        <Check className="size-[18px]" aria-hidden="true" /> {deal.c ? t.acceptBoth : t.accept}
      </button>
      {pdf}
    </div>
  );
}

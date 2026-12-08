"use client";

// The quote, on the freelancer's side: type the price and terms (the AI never fills these in), send
// the link, then paste the client's acceptance to check it's for this exact quote.

import { useState } from "react";
import { BadgeCheck, Eye, Link2, Pencil, Plus, X } from "lucide-react";
import { buildDeal, buildDealMessage, checkAcceptance, dealTotals, decodeDealLink, encodeDealLink, formatDate, formatINR } from "@/lib/engine/deal";
import type { LockedScope } from "@/lib/types";
import { CopyIcon, Segmented, useCopy } from "../parts";
import { dealsStore, prefsStore, scopesStore, type SavedDeal } from "../storage";
import { NO_TERMS, overBudget, quoteProblem, scopeDate, toTerms, type QuoteForm } from "../scopeView";
import { Bubble, Field, INPUT, OUTLINE, SendRow, ToneSwitch } from "./bits";
import { ShareProposal } from "./ShareProposal";
import { Downloads, TermsFields } from "./Terms";

const MAX_LINES = 8;
const ADVANCE = [{ value: "0", label: "None" }, { value: "30", label: "30%" }, { value: "50", label: "50%" }, { value: "100", label: "100%" }];
const linkFor = (d: SavedDeal["deal"]) => encodeDealLink(d, `${window.location.origin}/d`);

/** "Accepted by Rohit on 8 Dec 2026". */
export function AcceptedBadge({ saved }: { saved?: SavedDeal }) {
  if (!saved?.accepted) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold leading-[22px] text-ok">
      <BadgeCheck className="size-[18px] flex-none" aria-hidden="true" />
      <span className="min-w-0 break-words">Accepted by {saved.accepted.name} on {scopeDate(saved.accepted.at)}</span>
    </span>
  );
}

export function QuotePage({ id }: { id: string }) {
  const locked = scopesStore.use().find((l) => l.id === id);
  const saved = dealsStore.use()[id];
  const [editing, setEditing] = useState(false);
  if (!locked) return <p className="m-0 px-[18px] py-6 text-[15px] text-body">This scope was removed.</p>;
  return saved && !editing
    ? <Sent id={id} saved={saved} edit={() => setEditing(true)} />
    : <Form locked={locked} saved={saved} done={() => setEditing(false)} />;
}

// ---------------------------------------------------------------- price and terms

function Form({ locked, saved, done }: { locked: LockedScope; saved?: SavedDeal; done: () => void }) {
  const prefs = prefsStore.use();
  const [f, setF] = useState<QuoteForm>(() => saved?.form ?? {
    lines: [{ label: locked.card.project.slice(0, 60), amount: "" }], advance: "50", days: "7", to: "", pay: "", gstin: "",
  });
  const [tooLong, setTooLong] = useState(false);
  const set = (patch: Partial<QuoteForm>) => {
    setTooLong(false);
    setF((x) => ({ ...x, ...patch }));
  };
  const line = (i: number, patch: Partial<QuoteForm["lines"][number]>) => set({ lines: f.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) });
  const from = prefs.from ?? "";
  const upi = prefs.upi ?? "";
  const problem = quoteProblem(f, from, upi);
  const deal = buildDeal(locked, toTerms(f, from, upi), { tone: prefs.tone });
  const sum = dealTotals(deal);
  const open = locked.card.open.length;
  const over = overBudget(sum.total, locked.card.budget);
  const [added, setAdded] = useState(false); // a line just added takes the cursor

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (problem) return;
        if (!decodeDealLink(linkFor(deal))) {
          setTooLong(true);
          return;
        }
        dealsStore.set((all) => ({ ...all, [locked.id]: { deal, form: f } }));
        done();
      }}
      className="flex flex-col gap-4 px-[18px] pb-5 pt-4"
    >
      <p className="m-0 text-[15px] leading-[22px] text-body">
        Add your price. The client gets one page with the agreed scope, the price and an Accept button.
      </p>
      {saved?.accepted && (
        <p className="m-0 rounded-xl bg-unb px-3.5 py-3 text-[14px] leading-5 text-un">
          {saved.accepted.name} accepted the current quote. If you change it, they need to accept again.
        </p>
      )}
      {saved?.shared && (
        <p className="m-0 rounded-xl bg-unb px-3.5 py-3 text-[14px] leading-5 text-un">
          The proposal you shared won’t change, and the client can still accept it. After editing, share a new one and tell them to use that.
        </p>
      )}
      {open > 0 && (
        <p className="m-0 rounded-xl bg-unb px-3.5 py-3 text-[14px] leading-5 text-un">
          {open} point{open === 1 ? " is" : "s are"} still to confirm. The quote will list {open === 1 ? "it" : "them"}.
        </p>
      )}

      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-1 flex w-full items-baseline justify-between gap-3 p-0 text-[14px] font-semibold leading-5 text-body">
          <span>Price</span>
          {locked.card.budget && <span className="font-normal">Client’s budget: {locked.card.budget}</span>}
        </legend>
        {f.lines.map((l, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              aria-label={`Line ${i + 1}: what it’s for`}
              autoFocus={added && i === f.lines.length - 1}
              value={l.label}
              onChange={(e) => line(i, { label: e.target.value })}
              maxLength={60}
              placeholder="What it’s for"
              className={`${INPUT} flex-1`}
            />
            <span className="relative w-[118px] flex-none">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-body" aria-hidden="true">₹</span>
              <input
                aria-label={`Line ${i + 1}: amount in rupees`}
                value={l.amount}
                onChange={(e) => line(i, { amount: e.target.value.replace(/[^\d,]/g, "") })}
                inputMode="numeric"
                maxLength={11}
                placeholder="0"
                className={`${INPUT} pl-7 text-right tabular-nums`}
              />
            </span>
            {f.lines.length > 1 && (
              <button
                type="button"
                aria-label={`Remove line ${i + 1}`}
                onClick={() => set({ lines: f.lines.filter((_, k) => k !== i) })}
                className="grid size-9 flex-none place-items-center rounded-lg text-body hover:bg-soft2 hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        {f.lines.length < MAX_LINES && (
          <button
            type="button"
            onClick={() => {
              setAdded(true);
              set({ lines: [...f.lines, { label: "", amount: "" }] });
            }}
            className="inline-flex h-10 items-center gap-1.5 self-start rounded-lg px-1 text-[14px] font-semibold text-ink hover:underline"
          >
            <Plus className="size-4" aria-hidden="true" /> Add a line
          </button>
        )}
      </fieldset>

      <div className="flex flex-col gap-1">
        <span className="text-[14px] font-semibold leading-5 text-body">Advance</span>
        <Segmented label="Advance" full value={f.advance} options={ADVANCE} onChange={(advance) => set({ advance })} />
      </div>
      <div className="flex items-end gap-3">
        <Field id={`quote-from-${locked.id}`} label="Your name">
          <input
            id={`quote-from-${locked.id}`}
            value={from}
            onChange={(e) => prefsStore.set((p) => ({ ...p, from: e.target.value }))}
            maxLength={40}
            autoComplete="name"
            className={INPUT}
          />
        </Field>
        <Field id={`quote-to-${locked.id}`} label="Client’s name (optional)">
          <input id={`quote-to-${locked.id}`} value={f.to} onChange={(e) => set({ to: e.target.value })} maxLength={40} autoComplete="off" className={INPUT} />
        </Field>
      </div>
      <div className="flex items-end gap-3">
        <Field id={`quote-upi-${locked.id}`} label="Your UPI ID (optional)">
          <input id={`quote-upi-${locked.id}`} value={upi} onChange={(e) => prefsStore.set((p) => ({ ...p, upi: e.target.value.trim() }))} maxLength={97} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="name@bank" className={INPUT} />
        </Field>
        <Field id={`quote-pay-${locked.id}`} label="Other ways to pay (optional)">
          <input id={`quote-pay-${locked.id}`} value={f.pay} onChange={(e) => set({ pay: e.target.value })} maxLength={80} placeholder="Bank transfer" className={INPUT} />
        </Field>
      </div>
      {upi && f.advance !== "0" && <p className="-mt-2 m-0 text-[14px] leading-5 text-body">After accepting, the client can pay the advance straight to this ID. Check the spelling.</p>}
      <div className="flex items-end gap-3">
        <Field id={`quote-days-${locked.id}`} label="Valid for (days)">
          <input id={`quote-days-${locked.id}`} value={f.days} onChange={(e) => set({ days: e.target.value.replace(/\D/g, "") })} inputMode="numeric" maxLength={3} className={INPUT} />
        </Field>
        <Field id={`quote-gstin-${locked.id}`} label="GSTIN (if registered, adds 18%)">
          <input id={`quote-gstin-${locked.id}`} value={f.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} maxLength={15} autoComplete="off" className={INPUT} />
        </Field>
      </div>
      <TermsFields id={locked.id} deal={deal} terms={f.terms ?? NO_TERMS} set={(patch) => set({ terms: { ...(f.terms ?? NO_TERMS), ...patch } })} today={deal.at} />
      <ToneSwitch />

      <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-3 text-[15px] text-body" aria-live="polite">
        <span>
          <strong className="text-[20px] font-semibold tabular-nums text-ink">{formatINR(sum.total)}</strong> total{sum.gst > 0 && `, with ${formatINR(sum.gst)} GST`}
        </span>
        {sum.advance !== null && sum.total > 0 && <span>{formatINR(sum.advance)} to start</span>}
      </p>
      {over > 0 && <p className="m-0 rounded-xl bg-unb px-3.5 py-3 text-[14px] leading-5 text-un">{formatINR(over)} over the client’s budget ({locked.card.budget}).</p>}
      {(problem || tooLong) && (
        <p role={tooLong ? "alert" : undefined} className={`m-0 text-[14px] leading-5 ${tooLong ? "text-un" : "text-body"}`}>
          {tooLong ? "This quote is too long for a link. Use fewer or shorter price lines." : problem}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={!!problem} className="h-[52px] flex-1 rounded-[10px] bg-ink text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2939] disabled:opacity-40">
          {saved ? "Update quote" : "Make the quote"}
        </button>
        {saved && (
          <button type="button" onClick={done} className="h-[52px] rounded-lg px-4 text-[14px] font-medium text-body hover:bg-soft2 hover:text-ink">Cancel</button>
        )}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- send it, then check the acceptance

/** After they accept: thanks, and what's due before work starts. */
function startText({ deal, accepted }: SavedDeal): string {
  const { advance } = dealTotals(deal);
  const name = accepted?.name ?? "";
  const sum = advance ? formatINR(advance) : "";
  const ways = [deal.upi && `UPI: ${deal.upi}`, deal.pay].filter(Boolean).join(", or ");
  const how = ways ? ` (${ways})` : "";
  if (deal.tone === "formal") return `Thank you, ${name}. Your acceptance is recorded.${sum ? ` The first payment of ${sum}${how} is due before I start.` : " I will start on the work."}`;
  if (deal.tone === "hinglish") return `Thank you ${name}! Aapka acceptance mil gaya.${sum ? ` Shuru karne se pehle ${sum} bhej dijiye${how}.` : " Ab kaam shuru."}`;
  return `Thanks ${name}! Got your acceptance.${sum ? ` Please send ${sum}${how} and I'll get started.` : " I'll get started."}`;
}

function Sent({ id, saved, edit }: { id: string; saved: SavedDeal; edit: () => void }) {
  const { deal } = saved;
  const { copied, copy } = useCopy();
  const url = linkFor(deal);
  const text = buildDealMessage(deal, url);
  const thanks = startText(saved);
  // The link is long: show the message without it, send it with it.
  const preview = text.replace(url, `${window.location.host}/d#…`);
  return (
    <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-[24px] font-semibold leading-8 tracking-[-0.01em] tabular-nums text-ink">{formatINR(dealTotals(deal).total)}</p>
          <p className="m-0 text-[14.5px] leading-[22px] text-body">{deal.to ? `For ${deal.to}. ` : ""}Valid until {formatDate(deal.until)}</p>
          <AcceptedBadge saved={saved} />
        </div>
        <button type="button" onClick={edit} className={OUTLINE}><Pencil className="size-4" aria-hidden="true" /> Edit</button>
      </div>
      <Bubble text={saved.accepted ? thanks : preview} />
      <SendRow text={saved.accepted ? thanks : text} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => copy(url)} className={OUTLINE}>
          {copied ? <CopyIcon copied /> : <Link2 className="size-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy link only"}</span>
        </button>
        <a href={url} target="_blank" rel="noreferrer" className={OUTLINE}><Eye className="size-4" aria-hidden="true" /> See client page</a>
        {deal.c && <Downloads deal={deal} accepted={saved.accepted} className={OUTLINE} />}
      </div>
      <ShareProposal id={id} saved={saved} />
      {!saved.accepted && <Acceptance id={id} saved={saved} />}
      <p className="m-0 text-[14px] leading-5 text-body">
        With the normal link, the quote travels inside the link, not through our servers. It’s a quote and a record of acceptance, not legal advice.
      </p>
    </div>
  );
}

function Acceptance({ id, saved }: { id: string; saved: SavedDeal }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const r = checkAcceptance(saved.deal, text);
        if (r.ok) {
          dealsStore.set((all) => ({ ...all, [id]: { ...saved, accepted: { name: r.name, at: r.at } } }));
          return;
        }
        setError(r.reason === "no-code"
          ? "No acceptance code found. Paste the client’s whole reply, with the code at the end."
          : "This acceptance is for a different version of the quote (the link may have been changed). Send the quote again.");
      }}
      className="flex flex-col gap-2 rounded-xl border border-line p-4"
    >
      <label htmlFor={`acceptance-${id}`} className="text-[16px] font-semibold leading-6 text-ink">Client accepted?</label>
      <textarea
        id={`acceptance-${id}`}
        rows={2}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
        maxLength={4000}
        placeholder="Paste their whole reply here"
        className="w-full resize-none rounded-[10px] border border-line2 bg-white px-3 py-2.5 text-[15px] leading-[22px] text-ink outline-none transition-colors placeholder:text-mute focus:border-ink"
      />
      {error && <p role="alert" className="m-0 text-[14px] leading-5 text-un">{error}</p>}
      <button type="submit" disabled={!text.trim()} className={`${OUTLINE} self-end disabled:opacity-40`}>Check acceptance</button>
    </form>
  );
}

"use client";

// "Is this extra?": a new ask from the client, checked against the locked scope. The rules answer
// at once in the browser, then Claude's reading replaces it. Both quotes are shown for every part:
// what they ask now and what was agreed.

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, HelpCircle, Loader2, PlusCircle } from "lucide-react";
import type { ChangeCheck, ChangeItem, ChangeVerdict, LockedScope } from "@/lib/types";
import { buildChangeMessage, checkChange } from "@/lib/engine/change";
import { maskPersonalInfo } from "@/lib/privacy/mask";
import type { AiState } from "../check/CheckProvider";
import { prefsStore, scopesStore } from "../storage";
import { changeHeadline, daysNumber, priceText } from "../scopeView";
import { MAX_CHARS } from "../view";
import { AiPill } from "../widget/pages";
import { Bubble, Field, INPUT, SendRow, ToneSwitch } from "./bits";

const VERDICT: Record<ChangeVerdict, { word: string; chip: string; Icon: typeof HelpCircle }> = {
  "in-scope": { word: "In scope", chip: "bg-okb text-ok", Icon: CheckCircle2 },
  "new-work": { word: "New work", chip: "bg-ink text-white", Icon: PlusCircle },
  unclear: { word: "Unclear", chip: "bg-unb text-un", Icon: HelpCircle },
};

type Result = { check: ChangeCheck; ai: AiState };

async function askServer(locked: LockedScope, ask: string, signal: AbortSignal): Promise<Result | null> {
  try {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "change", ask,
        locked: { request: locked.request, card: { project: locked.card.project, projectType: locked.card.projectType }, items: locked.items },
      }),
      signal,
    });
    const json = await res.json();
    return json.ok && json.check ? { check: json.check, ai: json.ai } : null;
  } catch {
    return null;
  }
}

function Part({ item }: { item: ChangeItem }) {
  const v = VERDICT[item.verdict];
  const agreed = item.agreed;
  const quoted = agreed?.quote && agreed.quote.source !== "user" ? agreed.quote.text : null;
  return (
    <motion.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col gap-2 border-t border-line px-4 py-3 first:border-t-0"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h5 className="m-0 break-words text-[16px] font-semibold leading-[22px] text-ink first-letter:uppercase">{item.claim}</h5>
          <p className="m-0 text-[14px] leading-5 text-body first-letter:uppercase">{item.why}</p>
        </div>
        <span className={`inline-flex h-[26px] flex-none items-center gap-[5px] rounded-md pl-1.5 pr-2 text-[13px] font-medium ${v.chip}`}>
          <v.Icon className="size-3.5" aria-hidden="true" /> {v.word}
        </span>
      </div>
      <dl className="m-0 grid grid-cols-[74px_1fr] gap-x-2 gap-y-1 text-[14px] leading-[22px]">
        <dt className="text-body">They ask</dt>
        <dd className="m-0 break-words font-serif text-[16px] italic text-ink"><span className="hx hx-r">“{item.ask.text}”</span></dd>
        <dt className="text-body">Agreed</dt>
        <dd className="m-0 break-words text-ink">
          {quoted ? <span className="font-serif text-[16px] italic"><span className="hx hx-c">“{quoted}”</span></span>
            : agreed ? agreed.claim
            : <span className="text-body">Nothing about this</span>}
        </dd>
      </dl>
    </motion.li>
  );
}

export function ChangePage({ id }: { id: string }) {
  const locked = scopesStore.use().find((l) => l.id === id);
  const { tone } = prefsStore.use();
  const [ask, setAsk] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [price, setPrice] = useState("");
  const [days, setDays] = useState("");
  const pending = useRef<AbortController | null>(null);

  // Next hides /check instead of unmounting it, so a check cut off by leaving settles on the rules.
  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
    setResult((r) => (r?.ai === "reading" ? { ...r, ai: "failed" } : r));
  }, []);

  if (!locked) return <p className="m-0 px-[18px] py-6 text-[15px] text-body">This scope was removed.</p>;

  const run = async () => {
    const text = maskPersonalInfo(ask).text.trim();
    if (!text || result?.ai === "reading") return;
    pending.current?.abort();
    const mine = new AbortController();
    pending.current = mine;
    const rules = checkChange(locked, text);
    setResult({ check: rules, ai: "reading" });
    const res = await askServer(locked, text, mine.signal);
    if (pending.current !== mine) return; // a newer ask, or the text changed
    setResult(res ?? { check: rules, ai: "failed" });
  };

  const edit = (value: string) => {
    // The old answer would no longer match the words on screen.
    pending.current?.abort();
    pending.current = null;
    setAsk(value);
    setResult(null);
  };

  const check = result?.check;
  const reading = result?.ai === "reading";
  const extra = check?.items.some((i) => i.verdict === "new-work");
  const text = check ? buildChangeMessage(check, locked, { tone, price: priceText(price), days: daysNumber(days) }) : "";

  return (
    <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
      <p className="m-0 text-[15px] leading-[22px] text-body">
        Paste the client’s new ask. It’s checked against: <strong className="font-semibold text-ink">{locked.card.project}</strong>
      </p>
      <form onSubmit={(e) => { e.preventDefault(); void run(); }} className="flex flex-col gap-2">
        <label className="sr-only" htmlFor="new-ask">The client’s new ask</label>
        <textarea
          id="new-ask"
          value={ask}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            // Enter checks; Shift+Enter adds a line (as in the hero box).
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void run();
            }
          }}
          rows={3}
          maxLength={MAX_CHARS}
          placeholder="e.g. can you also add a blog and online booking?"
          className="w-full resize-none rounded-xl border border-line2 bg-white px-3.5 py-3 font-serif text-[17px] leading-[26px] outline-none transition-colors focus:border-ink"
        />
        <div className="flex items-center justify-between gap-2">
          {result ? <AiPill ai={result.ai} /> : <span />}
          <button
            type="submit"
            disabled={!ask.trim() || reading}
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white transition-opacity disabled:opacity-40"
          >
            {reading && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            Is this extra?
          </button>
        </div>
      </form>

      {check && (
        <>
          <h4 className="m-0 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink" aria-live="polite">{changeHeadline(check)}</h4>
          {check.items.length > 0 && (
            <ul className="m-0 list-none overflow-hidden rounded-xl border border-line2 p-0">
              {check.items.map((i) => <Part key={`${i.ask.start}:${i.claim}`} item={i} />)}
            </ul>
          )}
          {extra && (
            <div className="flex gap-3">
              <Field id="extra-price" label="Price">
                <input id="extra-price" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={30} placeholder="₹5,000" className={INPUT} />
              </Field>
              <Field id="extra-days" label="Extra days">
                <input id="extra-days" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={3} placeholder="3" className={INPUT} />
              </Field>
            </div>
          )}
          <ToneSwitch />
          <Bubble text={text} />
          <SendRow text={text} label="Copy reply" />
        </>
      )}
    </div>
  );
}

"use client";

// /c: what the client sees when the freelancer sends the questions as a link. Everything comes from
// the part after the # (never sent to a server). The client taps answers and sends back a message
// that ends with a short code, which fills the freelancer's brief.

import { useState, useSyncExternalStore } from "react";
import { MotionConfig } from "motion/react";
import { Check, ExternalLink } from "lucide-react";
import type { SlotId } from "@/lib/types";
import { buildClientReply, clientNotIncluded, clientQuestions, decodeConfirmLink, type ClientAnswers, type ClientQuestion, type ConfirmPayload } from "@/lib/engine/link";
import { CopyButton, Logo, Wordmark } from "../parts";
import { neutralOption, vagueIn } from "../scopeView";

const EN = {
  title: (from?: string) => (from ? `${from} wants to check the details with you` : "Please check your project details"),
  intro: "Takes about a minute. No login, and nothing you enter here is stored.",
  heard: "What I understood",
  nothing: "Nothing specific yet. The questions below will help.",
  not: "Not included unless you ask:",
  other: "Or type your own answer",
  why: "Why:",
  vague: (w: string) => `“${w}” can mean different things. Can you be more exact?`,
  off: "Is anything above wrong, or missing?",
  offHint: "e.g. the budget is 25k, not 20k",
  count: (n: number, t: number) => (t ? `${n} of ${t} answered` : "Ready to send"),
  copy: "Copy my reply",
  send: "Send on WhatsApp",
  then: "Send it back in the chat where you got this link. Keep the code at the end.",
};
const HI: typeof EN = {
  title: (from) => (from ? `${from} aapse details confirm karna chahte hain` : "Apne project ki details check kar lijiye"),
  intro: "Bas ek minute lagega. Login nahi chahiye, aur yahan likha kuch bhi store nahi hota.",
  heard: "Maine yeh samjha",
  nothing: "Abhi kuch pakka nahi hai. Neeche ke sawaal madad karenge.",
  not: "Included nahi, jab tak aap na bolo:",
  other: "Ya apna answer likhiye",
  why: "Kyun:",
  vague: (w) => `“${w}” ka matlab alag-alag ho sakta hai. Thoda exact bata sakte hain?`,
  off: "Upar kuch galat hai, ya kuch reh gaya?",
  offHint: "e.g. budget 25k hai, 20k nahi",
  count: (n, t) => (t ? `${t} mein se ${n} answer` : "Bhejne ke liye ready"),
  copy: "Mera reply copy karo",
  send: "WhatsApp par bhejo",
  then: "Jis chat mein link mila, wahin reply bhej dijiye. End ka code mat hatana.",
};

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
/** The part after #. Null on the server, which never sees it. */
const useHash = () => useSyncExternalStore<string | null>(subscribe, () => window.location.hash, () => null);

export function ClientPage() {
  const hash = useHash();
  const payload = hash === null ? null : decodeConfirmLink(hash);
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-page">
        <header className="flex items-center gap-2.5 bg-night px-4 py-3 sm:px-6">
          <Logo size={28} />
          <Wordmark size={18} />
        </header>
        {hash === null ? null : payload ? (
          <Confirm key={hash} p={payload} />
        ) : (
          <main className="mx-auto max-w-[640px] px-4 py-12">
            <h1 className="m-0 text-[24px] font-semibold tracking-[-0.01em] text-ink">This link is broken or incomplete</h1>
            <p className="mt-2 text-[16px] leading-6 text-body">Part of it may have been cut off. Ask the person who sent it to send the full link again.</p>
          </main>
        )}
      </div>
    </MotionConfig>
  );
}

function Confirm({ p }: { p: ConfirmPayload }) {
  const t = p.tone === "hinglish" ? HI : EN;
  const questions = clientQuestions(p);
  const [answers, setAnswers] = useState<ClientAnswers>({});
  const [note, setNote] = useState("");
  const done = questions.filter((q) => answers[q.slot]?.trim()).length;
  const reply = buildClientReply(p, answers, note);
  const ready = done > 0 || !!note.trim() || questions.length === 0;
  const set = (slot: SlotId, v: string) => setAnswers((a) => ({ ...a, [slot]: v }));

  return (
    <>
      <main className="mx-auto flex max-w-[640px] flex-col gap-4 px-4 pb-8 pt-6">
        <div>
          <h1 className="m-0 break-words text-[26px] font-semibold leading-8 tracking-[-0.02em] text-ink">{t.title(p.from)}</h1>
          <p className="m-0 mt-1.5 text-[16px] leading-6 text-body">{t.intro}</p>
        </div>

        <section className="rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5">
          <h2 className="m-0 text-[17px] font-semibold text-ink">{t.heard}</h2>
          {p.heard.length ? (
            <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
              {p.heard.map((h, i) => (
                <li key={i} className="flex gap-2.5 text-[16px] leading-6 text-ink">
                  <Check className="mt-1 size-4 flex-none text-ok" strokeWidth={2.5} aria-hidden="true" />
                  <span className="min-w-0 break-words">{h}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 mt-1 text-[15px] text-body">{t.nothing}</p>
          )}
          <p className="m-0 mt-3 border-t border-line pt-3 text-[14.5px] leading-[22px] text-body">{t.not} {clientNotIncluded(p)}</p>
        </section>

        {questions.map((q, i) => (
          <QuestionCard key={q.slot} q={q} n={i + 1} value={answers[q.slot] ?? ""} set={(v) => set(q.slot, v)} t={t} />
        ))}

        <section className="rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5">
          <label htmlFor="client-note" className="text-[17px] font-semibold leading-6 text-ink">{t.off}</label>
          <textarea
            id="client-note"
            rows={2}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.offHint}
            className="mt-2 block w-full resize-none rounded-[10px] border border-line2 px-3 py-2.5 text-[16px] leading-6 text-ink outline-none placeholder:text-mute focus:border-ink"
          />
        </section>
      </main>

      <div className="sticky bottom-0 border-t border-line bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-16px_rgba(16,24,40,.25)]">
        <div className="mx-auto flex max-w-[608px] flex-col gap-2">
          <p className="m-0 text-[13.5px] leading-5 text-body" aria-live="polite">
            <strong className="font-semibold text-ink">{t.count(done, questions.length)}.</strong> {ready && t.then}
          </p>
          {ready && (
            <div className="flex gap-2 max-[380px]:flex-col">
              <CopyButton text={reply} label={t.copy} size="lg" className="flex-none min-[381px]:flex-1" />
              <a
                href={`https://wa.me/?text=${encodeURIComponent(reply)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-[52px] flex-none items-center min-[381px]:flex-1 justify-center gap-2 whitespace-nowrap rounded-[10px] border border-line2 px-3 text-[15px] font-semibold text-ink hover:bg-soft"
              >
                <ExternalLink className="size-4" aria-hidden="true" /> {t.send}
              </a>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function QuestionCard({ q, n, value, set, t }: { q: ClientQuestion; n: number; value: string; set: (v: string) => void; t: typeof EN }) {
  const options = q.options.map(neutralOption);
  const typed = options.includes(value) ? "" : value;
  const vague = typed ? vagueIn(typed) : "";
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5" aria-labelledby={`q-${q.slot}`}>
      <h2 id={`q-${q.slot}`} className="m-0 text-[17px] font-semibold leading-6 text-ink">{n}. {q.text}</h2>
      <p className="m-0 mt-1 text-[14px] leading-5 text-body">{t.why} {q.reason}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o;
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() => set(on ? "" : o)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-left text-[15px] font-medium leading-5 transition-colors ${on ? "border-ink bg-ink text-white" : "border-line2 bg-white text-ink hover:bg-soft"}`}
            >
              {on && <Check className="size-4 flex-none" strokeWidth={2.5} aria-hidden="true" />}
              {o}
            </button>
          );
        })}
      </div>
      <input
        aria-label={`${q.name}: ${t.other}`}
        value={typed}
        onChange={(e) => set(e.target.value)}
        maxLength={200}
        placeholder={t.other}
        className="mt-2 h-11 w-full rounded-[10px] border border-line2 px-3 text-[16px] text-ink outline-none placeholder:text-mute focus:border-ink"
      />
      {vague && <p className="m-0 mt-1.5 text-[14px] leading-5 text-un" aria-live="polite">{t.vague(vague)}</p>}
    </section>
  );
}

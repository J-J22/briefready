"use client";

// The scope card (what both sides agree to), and the locked scope it becomes after the client's OK.

import { useState, type ReactNode } from "react";
import { FileQuestion, LockKeyhole, Plus, ReceiptIndianRupee, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { LockedScope, Review, ScopeCard } from "@/lib/types";
import { buildRevisionMessage, buildScopeCard, buildScopeMessage, countRevision, lockScope } from "@/lib/engine/scope";
import { dealsStore, notIncludedStore, prefsStore, scopeChecksStore, scopesStore, syncStore } from "../storage";
import { priceText, roundsText, saveScope, scopeChanged, scopeDate } from "../scopeView";
import { Bubble, Field, INPUT, OUTLINE, SendRow, ToneSwitch } from "./bits";
import { AcceptedBadge } from "./QuotePage";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 border-t border-line px-4 py-2.5 sm:grid-cols-[116px_1fr]">
      <dt className="text-[14px] leading-[22px] text-body">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-[15px] leading-[22px] text-ink">{children}</dd>
    </div>
  );
}

const Tbc = () => <span className="rounded-md border border-dashed border-miss px-1.5 py-0.5 text-[13px] text-body">To be confirmed</span>;

/** Agreed lines, each with the client's words or "set by you". */
function Claims({ list }: { list: ScopeCard["deliverables"] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {list.map((d, i) => (
        <li key={i}>
          {d.claim}
          {d.by === "user" ? (
            <span className="ml-1.5 text-[13px] text-you">set by you</span>
          ) : d.quote ? (
            <span className="block font-serif text-[15px] italic leading-[21px] text-body">“{d.quote.text}”</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function CardView({ card }: { card: ScopeCard }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line2 bg-white">
      <h4 className="m-0 px-4 py-3 text-[18px] font-semibold leading-6 tracking-[-0.01em] text-ink">{card.project}</h4>
      <dl className="m-0">
        <Row label="Deliverables">
          {card.deliverables.length ? <Claims list={card.deliverables} /> : <Tbc />}
        </Row>
        {card.alsoAgreed.length > 0 && <Row label="Also agreed"><Claims list={card.alsoAgreed} /></Row>}
        <Row label="Not included">{card.notIncluded.join(", ")}</Row>
        <Row label="Revisions">{card.revisions ?? <Tbc />}</Row>
        <Row label="Final approval">{card.approver ?? <Tbc />}</Row>
        <Row label="Deadline">{card.deadline ?? <Tbc />}</Row>
        <Row label="Budget">{card.budget ?? <Tbc />}</Row>
      </dl>
    </div>
  );
}

// ---------------------------------------------------------------- before the OK

export function ScopePage({ review, locked, checkId, openLocked }: { review: Review; locked?: LockedScope; checkId?: string; openLocked: (id: string) => void }) {
  const custom = notIncludedStore.use()[review.projectType];
  const own = custom ? { ...review, notIncluded: custom } : review;
  const { tone } = prefsStore.use();
  const card = buildScopeCard(own);
  const text = buildScopeMessage(card, { tone });
  const first = card.open.filter((o) => o.priority === "P1");

  const lock = () => {
    const before = scopesStore.get();
    const next = saveScope(before, lockScope(own), locked);
    if (checkId) scopeChecksStore.set((m) => ({ ...m, [next[0].id]: checkId }));
    scopesStore.set(next);
    toast("Scope locked", {
      description: "Saved on this device. Check new asks against it any time.",
      action: { label: "Undo", onClick: () => scopesStore.set(before) },
    });
    openLocked(next[0].id);
  };

  return (
    <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
      <p className="m-0 text-[15px] leading-[22px] text-body">Send this before you start. Once the client replies OK, lock it.</p>
      {first.length > 0 && (
        <p className="m-0 rounded-xl bg-unb px-3.5 py-3 text-[14px] leading-5 text-un">
          <strong className="font-semibold">Settle first:</strong> {first.map((o) => o.name).join(", ")}
        </p>
      )}
      <CardView card={card} />
      <ToneSwitch />
      <Bubble text={text} />
      <SendRow text={text} />
      {locked && !scopeChanged(locked, own) ? (
        <button type="button" onClick={() => openLocked(locked.id)} className={OUTLINE}>
          <LockKeyhole className="size-4 text-ok" aria-hidden="true" /> Locked on {scopeDate(locked.lockedAt)}. Open it
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          {card.open.length > 0 && (
            <p className="m-0 text-[14px] leading-5 text-un">
              {card.open.length} point{card.open.length === 1 ? "" : "s"} still to confirm. You can lock now; {card.open.length === 1 ? "it stays" : "they stay"} marked “to be confirmed”.
            </p>
          )}
          <button type="button" onClick={lock} className={OUTLINE}>
            {locked ? <RefreshCw className="size-4" aria-hidden="true" /> : <LockKeyhole className="size-4" aria-hidden="true" />}
            {locked ? "Client said OK: replace the locked scope" : "Client said OK: lock scope"}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- after the OK

const MAIN = "inline-flex h-[52px] items-center justify-center gap-2 rounded-[10px] bg-ink text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2939]";

/** On /check, "Is this extra?" sits in the page's headline, so openChange is left out there. */
export function LockedPage({ id, openChange, openQuote, back }: { id: string; openChange?: () => void; openQuote: () => void; back: () => void }) {
  const saved = dealsStore.use()[id];
  const locked = scopesStore.use().find((l) => l.id === id);
  const saving = syncStore.use().on;
  if (!locked) return <p className="m-0 px-[18px] py-6 text-[15px] text-body">This scope was removed.</p>;
  const remove = () => {
    const before = scopesStore.get();
    scopesStore.set(before.filter((l) => l.id !== id));
    toast("Locked scope removed", { action: { label: "Undo", onClick: () => scopesStore.set(before) } });
    back();
  };
  return (
    <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
      <p className="m-0 flex items-center gap-2 text-[15px] leading-[22px] text-body">
        <LockKeyhole className="size-4 flex-none text-ok" aria-hidden="true" />
        <span><strong className="font-semibold text-ok">Scope locked</strong> on {scopeDate(locked.lockedAt)}. {saving ? "Saved here and in your account." : "Saved on this device only."}</span>
      </p>
      {openChange && (
        <button type="button" onClick={openChange} className={MAIN}>
          <FileQuestion className="size-[18px]" aria-hidden="true" /> Client asked for more: is it extra?
        </button>
      )}
      <button type="button" onClick={openQuote} className={openChange ? OUTLINE : MAIN}>
        <ReceiptIndianRupee className="size-4" aria-hidden="true" /> {saved ? "Open the quote" : "Make a quote"}
      </button>
      <AcceptedBadge saved={saved} />
      <Rounds locked={locked} />
      <CardView card={locked.card} />
      <button type="button" onClick={remove} className="inline-flex h-10 items-center gap-2 self-start rounded-lg px-2 text-[14px] font-medium text-body hover:bg-soft2 hover:text-ink">
        <Trash2 className="size-4" aria-hidden="true" /> Remove this scope
      </button>
    </div>
  );
}

function Rounds({ locked }: { locked: LockedScope }) {
  const { tone } = prefsStore.use();
  const [price, setPrice] = useState("");
  const over = locked.revisionsAllowed !== null && locked.revisionsUsed > locked.revisionsAllowed;
  const save = (next: LockedScope) => scopesStore.set((list) => list.map((l) => (l.id === next.id ? next : l)));
  const text = buildRevisionMessage(locked, { tone, extraPrice: priceText(price) });
  return (
    <section aria-label="Revision rounds" className="flex flex-col gap-3 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h4 className="m-0 whitespace-nowrap text-[16px] font-semibold leading-6 text-ink">Revision rounds</h4>
          <p className={`m-0 text-[14.5px] leading-[22px] ${over ? "font-medium text-un" : "text-body"}`} aria-live="polite">{roundsText(locked)}</p>
        </div>
        {locked.revisionsUsed > 0 && (
          <button
            type="button"
            aria-label="Undo the last round"
            onClick={() => save({ ...locked, revisionsUsed: locked.revisionsUsed - 1 })}
            className="h-10 rounded-lg px-3 text-[14px] font-medium text-body hover:bg-soft2 hover:text-ink"
          >
            Undo
          </button>
        )}
        <button type="button" onClick={() => save(countRevision(locked))} className={OUTLINE}>
          <Plus className="size-4" aria-hidden="true" /> Count a round
        </button>
      </div>
      {locked.revisionsUsed > 0 && (
        <>
          {over && (
            <Field id="round-price" label="Price for the extra round (optional)">
              <input id="round-price" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={30} placeholder="₹2,000" className={INPUT} />
            </Field>
          )}
          <ToneSwitch />
          <Bubble text={text} />
          <SendRow text={text} />
        </>
      )}
    </section>
  );
}

"use client";

// "Send as link": the client taps answers on a page instead of typing them. Everything the page
// needs sits after the # in the link, which browsers never send to a server.

import { Eye, Link2 } from "lucide-react";
import type { Review } from "@/lib/types";
import { buildConfirmPayload, clientNotIncluded, encodeConfirmLink } from "@/lib/engine/link";
import { CopyIcon, useCopy } from "../parts";
import { notIncludedStore, prefsStore } from "../storage";
import { linkMessage } from "../scopeView";
import { Bubble, Field, INPUT, OUTLINE, SendRow, ToneSwitch } from "./bits";

export function LinkPage({ review, openReply }: { review: Review; openReply: () => void }) {
  const prefs = prefsStore.use();
  const custom = notIncludedStore.use()[review.projectType];
  const { copied, copy } = useCopy();
  const opts = { tone: prefs.tone, style: prefs.style, from: prefs.from };
  const payload = buildConfirmPayload(review, opts);
  const n = payload.q.length;
  const url = encodeConfirmLink(review, { ...opts, base: `${window.location.origin}/c` });
  const text = linkMessage(url, n, prefs.tone);
  return (
    <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
      <p className="m-0 text-[15px] leading-[22px] text-body">
        The client sees what you understood and {n ? `taps answers to ${n} question${n === 1 ? "" : "s"}` : "confirms it"}. No login. The brief travels inside the link, not through our servers.
      </p>
      <Field id="link-from" label="Your name, shown to the client (optional)">
        <input
          id="link-from"
          value={prefs.from ?? ""}
          onChange={(e) => prefsStore.set((p) => ({ ...p, from: e.target.value }))}
          maxLength={40}
          autoComplete="name"
          className={INPUT}
        />
      </Field>
      <ToneSwitch />
      <Bubble text={text} />
      <SendRow text={text} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => copy(url)} className={OUTLINE}>
          {copied ? <CopyIcon copied /> : <Link2 className="size-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy link only"}</span>
        </button>
        <a href={url} target="_blank" rel="noreferrer" className={OUTLINE}>
          <Eye className="size-4" aria-hidden="true" /> See client page
        </a>
      </div>
      {custom && (
        <p className="m-0 rounded-xl bg-unb px-3.5 py-3 text-[14px] leading-5 text-un">
          The client page shows the standard “Not included” list ({clientNotIncluded(payload)}), not your own version.
        </p>
      )}
      <p className="m-0 text-[14px] leading-5 text-body">
        Their reply ends with a short code.{" "}
        <button type="button" onClick={openReply} className="font-semibold text-ink underline underline-offset-2">Paste the whole reply here</button>{" "}
        and the answers fill in.
      </p>
    </div>
  );
}

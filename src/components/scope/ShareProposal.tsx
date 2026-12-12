"use client";

// "Share proposal" (board Q47): saves the quote on our server and opens its customiser (looks, link,
// live status) in a new tab. Optional: the normal quote link stores nothing. The private key that
// opens the customiser stays on this device, next to the quote.

import { useEffect, useState } from "react";
import { ExternalLink, LoaderCircle, Presentation } from "lucide-react";
import type { DealStatus } from "@/lib/api/handleDeals";
import { dealFingerprint } from "@/lib/engine/deal";
import { dealsStore, withProposalStatus, type SavedDeal } from "../storage";
import { OUTLINE } from "./bits";

const FAILED = "Couldn’t share the proposal. Try again, or send the normal link.";
const editUrl = (s: NonNullable<SavedDeal["shared"]>) => `/p/${s.id}/edit#key=${s.ownerKey}`;

/** Proposals need the database; without it the button stays hidden. */
function useEnabled(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/deals").then((r) => r.json()).then((r) => live && setOn(r.enabled === true)).catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return on;
}

/** The client accepts on the proposal page itself: bring that back here, now and whenever the
 *  freelancer returns to this tab. */
function useProposalStatus(id: string, saved: SavedDeal) {
  const proposal = saved.shared?.id;
  const ownerKey = saved.shared?.ownerKey;
  const waiting = !saved.accepted;
  useEffect(() => {
    if (!proposal || !ownerKey || !waiting) return;
    const check = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/deals/${proposal}/status`, { headers: { "x-owner-key": ownerKey } });
        if (!r.ok && r.status !== 404) return;
        const status = r.ok ? ((await r.json()) as { status: DealStatus }).status : null;
        dealsStore.set((all) => withProposalStatus(all, id, proposal, status));
      } catch {
        /* offline: the next visit tries again */
      }
    };
    void check();
    const timer = setInterval(check, 15_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [id, proposal, ownerKey, waiting]);
}

export function ShareProposal({ id, saved }: { id: string; saved: SavedDeal }) {
  const enabled = useEnabled();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useProposalStatus(id, saved);

  const share = async () => {
    setBusy(true);
    setError("");
    // Opened during the tap: browsers block a tab that opens after waiting for the server.
    const tab = window.open("", "_blank");
    try {
      const r = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deal: saved.deal, theme: { preset: "clean" } }),
      });
      const body = (await r.json()) as { ok: boolean; id: string; ownerKey: string; error?: string };
      if (!body.ok) {
        tab?.close();
        setError(body.error ?? FAILED);
        return;
      }
      const shared = { id: body.id, ownerKey: body.ownerKey };
      // Only if the quote wasn't edited meanwhile: the page must match the quote it sits next to.
      dealsStore.set((all) => (all[id] && dealFingerprint(all[id].deal) === dealFingerprint(saved.deal) ? { ...all, [id]: { ...all[id], shared } } : all));
      if (tab) {
        tab.opener = null;
        tab.location.replace(new URL(editUrl(shared), window.location.origin).href);
      }
    } catch {
      tab?.close();
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  };

  if (saved.shared) {
    return (
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <a href={editUrl(saved.shared)} target="_blank" rel="noreferrer" className={OUTLINE}>
          <ExternalLink className="size-4" aria-hidden="true" /> Open your proposal
        </a>
        <p className="m-0 text-[14px] leading-5 text-body">
          Pick a look, copy the link for your client, and see when they open, accept or pay. Saved on our server until 30 days after the last activity, or 400 days if you’re signed in.
        </p>
      </div>
    );
  }
  // Already accepted through the normal link: a proposal would only ask them to accept again.
  if (!enabled || saved.accepted) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      <button type="button" onClick={share} disabled={busy} className={`${OUTLINE} disabled:opacity-40`}>
        {busy ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Presentation className="size-4" aria-hidden="true" />}
        <span aria-live="polite">{busy ? "Making the page…" : "Share proposal"}</span>
      </button>
      {error && <p role="alert" className="m-0 text-[14px] leading-5 text-un">{error}</p>}
      <p className="m-0 text-[14px] leading-5 text-body">
        A designed page where the client can accept and pay. It saves this quote, with the names and client words in it, on our server until 30 days after the last activity, or 400 days if you’re signed in.
      </p>
    </div>
  );
}

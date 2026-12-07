"use client";

// Carries a check from the landing page to /check, and keeps /check's current check across a
// reload, in this tab only (sessionStorage: gone when the tab closes, never sent anywhere).
// Like Recent, only masked text is kept: phones and emails are already replaced.
// An example travels as its number instead (/check?sample=1), so the link can be shared.

import type { ProjectType } from "@/lib/types";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { maskPersonalInfo } from "@/lib/privacy/mask";
import type { Choices } from "../view";

export type Current = {
  id?: string; // the Recent entry it came from, so it keeps updating that entry
  text?: string; // masked; absent for an example
  sample: number | null;
  projectType?: ProjectType;
  choices?: Choices;
};

const KEY = "briefready.current.v1";

const validSample = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < SAVED_SAMPLES.length;

/** What /check should open with: ?sample=N first, then this tab's last check, else nothing. */
export function readCurrent(): Current | null {
  if (typeof window === "undefined") return null;
  const param = new URLSearchParams(window.location.search).get("sample");
  if (param !== null && /^\d+$/.test(param) && validSample(Number(param))) return { sample: Number(param) };
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Current;
    if (c.sample !== null && !validSample(c.sample)) return null;
    if (c.sample === null && typeof c.text !== "string") return null;
    return c;
  } catch {
    return null; // storage blocked or bad JSON: start empty
  }
}

export function writeCurrent(c: Current): void {
  const safe: Current = c.sample === null ? { ...c, text: maskPersonalInfo(c.text ?? "").text } : { ...c, text: undefined };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(safe));
  } catch {
    /* blocked: /check opens empty, nothing breaks */
  }
}

/** The /check address for a check: examples get a shareable ?sample=N. */
export function checkHref(c: Current): string {
  return c.sample !== null && !c.choices && !c.projectType ? `/check?sample=${c.sample}` : "/check";
}

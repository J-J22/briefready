// Simple rate limits for the endpoints that cost money (Claude, Groq). Server only.
// Per visitor per minute, and a whole-server cap per day. Uses the same store as short links
// (Upstash when connected; memory otherwise, which still limits each server copy).
import type { Store } from "./store";

export async function hit(store: Store, key: string, max: number, ttlSeconds: number): Promise<boolean> {
  try {
    return (await store.incr(key, ttlSeconds)) > max;
  } catch {
    return false; // the store being down must never block a check
  }
}

/** The visitor's address as Vercel passes it (first in x-forwarded-for). */
export function visitor(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

export const LIMITS = {
  reviewPerMinute: 20, // per visitor; over it, the check still runs, rules only
  aiPerDay: 3000, // whole server; over it, rules only
  transcribePerMinute: 20, // per visitor: a long call is sent in pieces of about 2 minutes
  speakersPerMinute: 5, // per visitor
  explainPerMinute: 4, // per visitor; only new translations count, saved ones are free
  explainPerDay: 300, // whole server
  demoPerMinute: 5, // per visitor: each one gets a fresh set of sample deals
  workPerMinute: 60, // per account: saved briefs and scopes
  transcribePerDay: 800, // whole server
};

export const minute = () => new Date().toISOString().slice(0, 16);
export const today = () => new Date().toISOString().slice(0, 10);

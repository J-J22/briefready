"use client";

import { History, Sparkles, Trash2, Zap } from "lucide-react";
import type { Review } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Logo } from "./bits";
import { MAX_RECENT, recentStore, type RecentCheck } from "./storage";

export function Header({ review, onOpenRecent }: { review: Review | null; onOpenRecent: (c: RecentCheck) => void }) {
  return (
    <header className="sticky top-0 z-40 bg-page/85 backdrop-blur-md border-b border-line">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-3">
        <span className="flex items-center gap-2 font-semibold text-[15px] tracking-tight text-ink">
          <Logo />
          BriefReady
        </span>
        {review && <ModeBadge mode={review.mode} />}
        <span className="flex-1" />
        <RecentMenu onOpen={onOpenRecent} />
      </div>
    </header>
  );
}

function ModeBadge({ mode }: { mode: Review["mode"] }) {
  const claude = mode === "claude";
  return (
    <span
      aria-live="polite"
      className={`hidden sm:inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
        claude ? "bg-aib text-ai" : "bg-soft text-mute border border-line"
      }`}
    >
      {claude ? <Sparkles className="size-3.5" aria-hidden="true" /> : <Zap className="size-3.5" aria-hidden="true" />}
      {claude ? "Checked with Claude" : "Quick check · rules only"}
    </span>
  );
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function RecentMenu({ onOpen }: { onOpen: (c: RecentCheck) => void }) {
  const recent = recentStore.use();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-mute hover:text-ink">
          <History className="size-4" aria-hidden="true" />
          Recent
          {recent.length > 0 && <span className="text-faint tabular-nums">{recent.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-3.5 pt-3 pb-2">
          <p className="text-sm font-semibold">Recent checks</p>
          <p className="text-xs text-mute">Saved on this device only, with phones and emails hidden.</p>
        </div>
        {recent.length === 0 ? (
          <p className="px-3.5 pb-3.5 text-[13px] text-mute">Your last {MAX_RECENT} checks will appear here.</p>
        ) : (
          <>
            <ul className="max-h-72 overflow-auto px-1.5">
              {recent.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(c)}
                    className="w-full text-left px-2 py-2 rounded-lg hover:bg-soft transition-colors"
                  >
                    <span className="block text-[13px] font-serif line-clamp-2">{c.request}</span>
                    <span className="block text-[11.5px] text-faint mt-0.5">{ago(c.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-line p-1.5">
              <Button variant="ghost" size="sm" className="w-full justify-start gap-1.5 text-mute" onClick={() => recentStore.set([])}>
                <Trash2 className="size-3.5" aria-hidden="true" /> Clear all
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

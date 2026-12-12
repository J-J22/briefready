"use client";

// Locked scopes, reachable without the original check: new asks arrive days later.

import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { scopesStore, syncStore } from "../storage";
import { roundsText, scopeDate } from "../scopeView";

export function ScopesMenu({ onOpen }: { onOpen: (id: string) => void }) {
  const list = scopesStore.use();
  const saving = syncStore.use().on;
  const [open, setOpen] = useState(false);
  if (list.length === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[14px] font-medium text-haze2 transition-colors hover:bg-white/10 hover:text-white max-sm:h-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:whitespace-nowrap max-sm:px-1.5 max-sm:text-[12px] max-sm:leading-4"
        >
          <LockKeyhole className="size-4" aria-hidden="true" />
          <span>Locked<span className="max-sm:sr-only"> scopes</span> <span className="font-mono text-[12px] text-haze max-sm:sr-only sm:ml-1">{list.length}</span></span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <p className="px-2 pb-1.5 pt-1 text-[12.5px] text-mute">Agreed with clients. {saving ? "Also saved to your account." : "Saved on this device only."}</p>
        <ul className="m-0 flex max-h-[320px] list-none flex-col overflow-y-auto p-0">
          {list.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpen(l.id);
                }}
                className="w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-soft2"
              >
                <span className="line-clamp-2 text-[15px] font-medium leading-5 text-ink">{l.card.project}</span>
                <span className="text-[12.5px] text-mute">{scopeDate(l.lockedAt)} · {roundsText(l)}</span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

"use client";

// Recent: the last few checks, kept on this device (and in the account if saving is on). On /check a pick loads it in place; on
// the landing page `onOpen` carries it over to /check.

import { History, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCheck } from "../check/CheckProvider";
import { recentStore, syncStore, type RecentCheck } from "../storage";

export function RecentMenu({ dark = false, onOpen }: { dark?: boolean; onOpen?: (r: RecentCheck) => void }) {
  const c = useCheck();
  const list = recentStore.use();
  const saving = syncStore.use().on;
  if (list.length === 0) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[14px] font-medium transition-colors ${
            dark ? "text-haze2 hover:bg-white/10 hover:text-white" : "text-body hover:bg-soft2 hover:text-ink"
          } ${onOpen ? "" : "max-sm:h-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:whitespace-nowrap max-sm:px-1.5 max-sm:text-[12px] max-sm:leading-4"}`}
        >
          <History className="size-4" aria-hidden="true" />
          <span><span className={onOpen ? "max-sm:sr-only" : ""}>Recent</span> <span className={`font-mono text-[12px] sm:ml-1 ${onOpen ? "" : "max-sm:sr-only"} ${dark ? "text-haze" : "text-mute"}`}>{list.length}</span></span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <p className="px-2 pb-1.5 pt-1 text-[12.5px] text-mute">{saving ? "Also saved to your account, with phones and emails hidden. “Clear all” clears this device only." : "Saved on this device only, with phones and emails hidden."}</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {list.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => (onOpen ? onOpen(r) : c.openRecent(r))}
                className="w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-soft2"
              >
                <span className="line-clamp-2 font-serif text-[15px] leading-5 text-ink">{r.request}</span>
                <span className="font-mono text-[11.5px] text-mute">
                  {new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => recentStore.set([])}
          className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-medium text-body hover:bg-soft2 hover:text-ink"
        >
          <Trash2 className="size-3.5" aria-hidden="true" /> Clear all
        </button>
      </PopoverContent>
    </Popover>
  );
}

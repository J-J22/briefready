"use client";

// The full window: the whole tool, opened from the live widget. Edit the message, see every point
// next to the client's words, ask, send, paste the reply. Phones get it as a full-height sheet.

import { Dialog } from "radix-ui";
import { AnimatePresence, motion } from "motion/react";
import { History, Trash2, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCheck } from "../check/CheckProvider";
import { Logo } from "../parts";
import { recentStore } from "../storage";
import { Board } from "./Board";

export function RecentMenu({ dark = false }: { dark?: boolean }) {
  const c = useCheck();
  const list = recentStore.use();
  if (list.length === 0) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[14px] font-medium transition-colors ${
            dark ? "text-haze2 hover:bg-white/10 hover:text-white" : "text-body hover:bg-soft2 hover:text-ink"
          }`}
        >
          <History className="size-4" aria-hidden="true" />
          <span className="max-sm:sr-only">Recent</span>
          <span className={`font-mono text-[12px] ${dark ? "text-haze" : "text-mute"}`}>{list.length}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <p className="px-2 pb-1.5 pt-1 text-[12.5px] text-mute">Saved on this device only, with phones and emails hidden.</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {list.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => c.openRecent(r)}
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

export function FullBrief({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-night/70 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                className="fixed inset-x-0 bottom-0 top-3 z-50 flex flex-col overflow-hidden rounded-t-3xl bg-page shadow-float outline-none sm:inset-6 sm:rounded-3xl"
                initial={{ opacity: 0, y: 40, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 40, scale: 0.98 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <header className="flex items-center gap-3 border-b border-white/10 bg-night px-4 py-3 sm:px-6">
                  <Logo size={30} />
                  <Dialog.Title className="m-0 text-[17px] font-semibold text-white">Full brief</Dialog.Title>
                  <span className="flex-1" />
                  <RecentMenu dark />
                  <Dialog.Close asChild>
                    <button type="button" aria-label="Close the full brief" className="grid size-10 place-items-center rounded-[10px] text-haze2 transition-colors hover:bg-white/10 hover:text-white">
                      <X className="size-5" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </header>

                <Board />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

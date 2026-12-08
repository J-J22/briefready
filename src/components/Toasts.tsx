"use client";

// Where toasts sit: over the dark side panel on computers, over the header on phones. Never on the
// headline or the button you're about to press.

import { useSyncExternalStore } from "react";
import { Toaster } from "./ui/sonner";

const WIDE = "(min-width: 1024px)";
const subscribe = (l: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};

export function Toasts() {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);
  return <Toaster position={wide ? "bottom-left" : "top-center"} theme="light" offset={wide ? 24 : 8} mobileOffset={{ top: 8 }} />;
}

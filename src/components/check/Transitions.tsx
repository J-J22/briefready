"use client";

// The two animated pieces of the hand-off (see HandoffProvider.tsx).

import { ViewTransition, type ReactNode } from "react";

/** The message box: the same element on both pages. */
export function SharedBox({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="message-box" share={{ "from-box": "msg-box", default: "none" }} default="none">
      {children}
    </ViewTransition>
  );
}

/** A whole page: fades out as the other fades in. */
export function FadePage({ children }: { children: ReactNode }) {
  return <ViewTransition enter="page-in" exit="page-out" default="none">{children}</ViewTransition>;
}

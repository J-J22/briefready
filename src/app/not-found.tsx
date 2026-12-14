import type { Metadata } from "next";
import { Logo, Wordmark } from "@/components/parts";

export const metadata: Metadata = { title: "Page not found · BriefReady" };

const BTN = "inline-flex min-h-11 items-center rounded-xl px-5 text-[15px] font-semibold no-underline";

export default function NotFound() {
  return (
    <main className="on-dark flex min-h-dvh flex-col items-center justify-center gap-4 bg-night px-6 text-center text-white">
      <span className="mb-4 flex items-center gap-2.5"><Logo size={32} /><Wordmark size={20} /></span>
      <h1 className="m-0 text-[32px] font-semibold leading-tight tracking-[-0.02em]">This page doesn&apos;t exist</h1>
      <p className="m-0 max-w-[36ch] text-[16px] leading-6 text-haze2">The link may be mistyped, or the page has moved.</p>
      <p className="m-0 mt-3 flex flex-wrap justify-center gap-3">
        <a href="/check" className={`${BTN} bg-mint text-night`}>Check a message</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, like the other exits */}
        <a href="/" className={`${BTN} border border-white/20 text-white`}>Home</a>
      </p>
    </main>
  );
}

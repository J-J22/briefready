"use client";

// What happens after the brief: deals, payments, calls and languages, each with a way to try it.

import { ArrowRight, IndianRupee, Languages, LayoutDashboard, Phone } from "lucide-react";
import { CheckLink } from "../check/HandoffProvider";
import { Reveal } from "../parts";
import { Heading, Section } from "./Story";

const CARDS = [
  { Icon: LayoutDashboard, title: "Every deal in one place", text: "See who opened your proposal, who accepted and who still has to pay. The reminder is already written.", to: "deals" },
  { Icon: IndianRupee, title: "Payments and invoices", text: "Share a Razorpay link, get marked paid on its own and make the invoice. Late payments show the interest owed. (Test mode for now.)", to: "deals" },
  { Icon: Phone, title: "Call recordings, up to an hour", text: "Upload the call. It’s written out, labelled you or client, and turned into a brief.", to: "check" },
  { Icon: Languages, title: "Ten Indian languages", text: "Paste a message in Hindi, Tamil, Bengali and more. Your client can read the agreement explained in their language.", to: "check" },
] as const;

const LINK = "mt-auto inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ok no-underline hover:underline";

export function Beyond() {
  return (
    <Section id="after" tone="page" field={2}>
      <Heading eyebrow="New: after the brief" title="From the first message to the last payment." />
      <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map(({ Icon, title, text, to }) => (
          <li key={title} className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-sm">
            <span className="mb-4 grid size-11 place-items-center rounded-xl bg-night text-mint"><Icon className="size-5" aria-hidden="true" /></span>
            <h3 className="m-0 text-[18px] font-semibold leading-6 tracking-[-0.01em] text-ink">{title}</h3>
            <p className="mb-3 mt-2 text-[15px] leading-6 text-body">{text}</p>
            {/* the account pages are server pages, not Next pages: plain links */}
            {to === "deals"
              ? <a href="/login" className={LINK}>Open the demo account <ArrowRight className="size-4" aria-hidden="true" /></a>
              : <CheckLink className={LINK}>Try it on a message <ArrowRight className="size-4" aria-hidden="true" /></CheckLink>}
          </li>
        ))}
      </ul>
      <Reveal className="mt-8 flex flex-col items-center gap-3 text-center">
        <a href="/login" className="inline-flex h-12 items-center gap-2 rounded-xl bg-night px-6 text-[16px] font-semibold text-white no-underline transition-colors hover:bg-[#1d2939]">Try the demo account <ArrowRight className="size-[18px]" aria-hidden="true" /></a>
        <p className="m-0 text-[14px] text-body">Your own copy with made-up deals. No email needed.</p>
      </Reveal>
    </Section>
  );
}

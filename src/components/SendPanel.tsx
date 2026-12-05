import type { Review } from "@/lib/types";
import { PLAIN_PRIORITY } from "@/lib/engine/slots";
import { buildReadback } from "@/lib/engine/readback";
import { CopyButton } from "./CopyButton";

const H = "mb-1.5 text-[11px] tracking-widest uppercase text-mute font-semibold";
const BTN = "rounded-[18px] px-3.5 py-1.5 text-[13px] font-bold cursor-pointer transition-transform duration-150 hover:-translate-y-px active:translate-y-0";

// Step 2 uses one wording; the tone (English / WhatsApp / Hinglish) and open/default switches come in step 5.
const TONE = "whatsapp" as const;
const STYLE = "withDefault" as const;

/** The questions to send and the WhatsApp-ready readback. */
export function SendPanel({ review }: { review: Review | null }) {
  const readback = review ? buildReadback(review, { tone: TONE, style: STYLE, format: "whatsapp" }) : "";

  return (
    <section className="bg-white border border-line rounded-[10px] p-3.5 grid gap-3.5 md:grid-cols-2" aria-label="Send to the client">
      <div>
        <h2 className={H}>Questions to send</h2>
        {!review ? (
          <p className="text-[13px] text-mute">Questions appear here, most important first.</p>
        ) : review.questions.length === 0 ? (
          <p className="text-[13px] text-mute">Nothing left to ask. Send the readback for a YES.</p>
        ) : (
          <ol>
            {review.questions.map((q, k) => (
              <li key={q.slot} className={`flex gap-2 items-start py-2 px-1 border-b border-line text-sm ${q.included ? "" : "text-mute"}`}>
                <span className="font-bold tabular-nums">{k + 1}.</span>
                <div className="flex-1">
                  {q.text[TONE][STYLE]}
                  <div className="text-[11.5px] text-mute mt-0.5">
                    {PLAIN_PRIORITY[q.priority]}
                    {q.aboutQuote && <> · you said &ldquo;{q.aboutQuote}&rdquo;</>}
                    {!q.included && " · not in the message"}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div>
        <h2 className={H}>WhatsApp preview</h2>
        <div className="bg-wa border border-wal rounded-[10px] px-3.5 py-3 text-[13.5px] whitespace-pre-wrap min-h-[120px]">
          {readback || <span className="text-mute">Your reply to the client appears here, ready to paste.</span>}
        </div>
        {review && (
          <div className="flex flex-wrap gap-2 items-center mt-2.5">
            <CopyButton text={readback} label="Copy for WhatsApp" className={`${BTN} bg-acc text-white`} />
            <a
              href={`https://wa.me/?text=${encodeURIComponent(readback)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${BTN} bg-amb text-ink no-underline`}
            >
              Open in WhatsApp
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

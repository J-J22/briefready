import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { MAX_CHARS, SAMPLE_LABELS } from "./view";

/** The paste box. Checks as you type (no button), with sample requests for a first try. */
export function PasteBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const over = value.length > MAX_CHARS;

  return (
    <div className="p-3.5 bg-white border-b border-line">
      <label htmlFor="request" className="sr-only">Client message</label>
      <textarea
        id="request"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste a client message here (WhatsApp, email, DM). It checks automatically."
        rows={3}
        aria-describedby="request-count"
        className="w-full min-h-[62px] border-[1.5px] border-line rounded-[10px] px-3 py-2.5 font-serif text-[15px] resize-y outline-none transition-colors duration-200 focus:border-acc"
      />
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <span className="text-[13px] text-mute">Try a sample:</span>
        {SAVED_SAMPLES.map((s, i) => (
          <button
            key={s.request}
            type="button"
            onClick={() => onChange(s.request)}
            className="border border-line bg-white rounded-2xl px-3 py-1 text-[13px] cursor-pointer transition duration-150 hover:border-acc hover:text-acc hover:-translate-y-px"
          >
            {SAMPLE_LABELS[i]}
          </button>
        ))}
        <span className="flex-1" />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-[13px] text-mute underline underline-offset-2 cursor-pointer hover:text-ink"
          >
            Clear
          </button>
        )}
        <span id="request-count" className={`text-xs tabular-nums ${over ? "text-un font-semibold" : "text-mute"}`}>
          {value.length.toLocaleString("en")} / {MAX_CHARS.toLocaleString("en")}
          {over && " · too long for the AI check, please shorten it"}
        </span>
      </div>
    </div>
  );
}

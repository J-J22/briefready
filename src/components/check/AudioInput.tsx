"use client";

// Voice note or call recording → text, read and corrected by the person, then checked like any
// message. Shown only when the server has a transcription key (see app/check/page.tsx).

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, FileAudio, Loader2, Mic, Square, X } from "lucide-react";
import { MAX_CALL_CHARS } from "@/lib/api/handleTranscribe";
import { AudioError, transcribeFile, type Progress } from "@/lib/audio/longCall";
import { isLabelled, swapSpeakers } from "@/lib/engine/call";
import { LANGUAGES, SPEECH_LANGUAGES, type SpeechLang } from "@/lib/engine/languages";
import { SAVED_CALL_SAMPLE } from "@/lib/ai/samples";
import { Segmented } from "../parts";
import { MAX_CHARS } from "../view";
import { OUTLINE } from "../scope/bits";

const MAX_RECORD_SECONDS = 60 * 60;

type Kind = "note" | "call";
type Step =
  | { name: "pick"; error?: string }
  | { name: "recording"; seconds: number }
  | { name: "busy"; progress: Progress }
  | { name: "edit"; text: string; kind: Kind; missing?: string[] };

type Recording = { recorder: MediaRecorder; keep: boolean };

/** Ends a recording and turns the microphone off. keep = send it for transcription. */
function finish(r: Recording | null, keep: boolean) {
  if (!r) return;
  r.keep = keep;
  if (r.recorder.state !== "inactive") r.recorder.stop();
  r.recorder.stream.getTracks().forEach((t) => t.stop());
}

function progressText(p: Progress): string {
  if (p.stage === "reading") return "Reading the recording…";
  if (p.stage === "speakers") return "Working out who said what…";
  return p.total > 1 ? `Transcribing part ${p.done + 1} of ${p.total}…` : "Transcribing…";
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function AudioInput({ onText, onClose }: { onText: (text: string, kind: Kind) => void; onClose: () => void }) {
  const [step, setStep] = useState<Step>({ name: "pick" });
  const [over, setOver] = useState(false);
  const [lang, setLang] = useState<SpeechLang | "">(""); // "" = English or Hinglish
  const file = useRef<HTMLInputElement>(null);
  const recording = useRef<Recording | null>(null);
  const upload = useRef<AbortController | null>(null);
  const alive = useRef(true);

  // Leaving the page must never leave the microphone on (Next hides /check instead of unmounting it).
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      finish(recording.current, false);
      upload.current?.abort();
      setStep((s) => (s.name === "edit" ? s : { name: "pick" }));
    };
  }, []);

  const isRecording = step.name === "recording";
  useEffect(() => {
    if (!isRecording) return;
    const started = Date.now();
    const t = setInterval(() => {
      const seconds = Math.floor((Date.now() - started) / 1000);
      if (seconds >= MAX_RECORD_SECONDS) finish(recording.current, true);
      else setStep((s) => (s.name === "recording" ? { ...s, seconds } : s));
    }, 500);
    return () => clearInterval(t);
  }, [isRecording]);

  const send = async (f: File) => {
    setStep({ name: "busy", progress: { stage: "reading" } });
    const ctl = new AbortController();
    upload.current = ctl;
    try {
      const r = await transcribeFile(f, { lang: lang || undefined, signal: ctl.signal, onProgress: (progress) => !ctl.signal.aborted && setStep({ name: "busy", progress }) });
      if (ctl.signal.aborted) return;
      // Two people heard, or too long for a voice note: a call. One person talking is the safe
      // guess otherwise: only a call may say "what we agreed". It can be switched.
      setStep({ name: "edit", text: r.text, kind: r.labelled || r.text.length > MAX_CHARS ? "call" : "note", missing: r.missing });
    } catch (e) {
      if (!ctl.signal.aborted) setStep({ name: "pick", error: e instanceof AudioError ? e.message : "Couldn’t turn this audio into text. Try again, or paste the message as text." });
    }
  };

  const record = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (alive.current) setStep({ name: "pick", error: "The microphone is blocked or missing. Allow it in your browser, or upload a file." });
      return;
    }
    if (!alive.current) {
      stream.getTracks().forEach((t) => t.stop()); // left while the browser was asking
      return;
    }
    try {
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 }); // an hour ≈ 14 MB
      const mine: Recording = { recorder, keep: true };
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (!mine.keep) return;
        const type = recorder.mimeType.split(";")[0] || "audio/webm";
        void send(new File(chunks, `recording.${type.includes("mp4") ? "m4a" : "webm"}`, { type }));
      };
      recorder.start();
      recording.current = mine;
      setStep({ name: "recording", seconds: 0 });
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setStep({ name: "pick", error: "This browser can’t record audio. Upload a file instead." });
    }
  };

  const discard = () => {
    finish(recording.current, false);
    setStep({ name: "pick" });
  };

  const max = step.name === "edit" && step.kind === "note" ? MAX_CHARS : MAX_CALL_CHARS;
  const tooLong = step.name === "edit" && step.text.length > max;

  return (
    <section
      aria-label="Voice note or call"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(step.name === "pick");
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f && step.name === "pick") void send(f);
      }}
      className={`mb-2 flex flex-col gap-3 rounded-xl border p-3.5 transition-colors ${over ? "border-ink bg-soft2" : "border-line2 bg-soft"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="m-0 text-[16px] font-semibold text-ink">{step.name === "edit" ? "Read it through and fix any mistakes" : "Voice note or call"}</h4>
        <button type="button" onClick={onClose} aria-label="Close audio" className="grid size-9 flex-none place-items-center rounded-lg text-body hover:bg-soft2 hover:text-ink">
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      </div>

      {step.name === "pick" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="speech-lang" className="text-[14px] font-medium text-ink">Language spoken</label>
            <select id="speech-lang" value={lang} onChange={(e) => setLang(e.target.value as SpeechLang | "")} className="h-11 min-w-0 rounded-[10px] border border-line2 bg-white px-3 text-[14px] text-ink">
              <option value="">English or Hinglish</option>
              {SPEECH_LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGES[l].own} ({LANGUAGES[l].name})</option>)}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={file}
              type="file"
              accept="audio/*,video/mp4,video/webm,.opus,.ogg,.m4a,.mp3,.wav,.webm,.flac"
              className="hidden"
              aria-label="Audio file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void send(f);
              }}
            />
            <button type="button" onClick={() => file.current?.click()} className={`${OUTLINE} bg-white`}>
              <FileAudio className="size-4" aria-hidden="true" /> Upload a file
            </button>
            <button type="button" onClick={record} className={`${OUTLINE} bg-white`}>
              <Mic className="size-4" aria-hidden="true" /> Record
            </button>
            <span className="text-[14px] text-body">Up to an hour. Long calls are sent in parts.</span>
            <button
              type="button"
              onClick={() => setStep({ name: "edit", text: SAVED_CALL_SAMPLE.request, kind: "call" })}
              className="h-11 px-1 text-[14px] font-semibold text-ink underline underline-offset-2"
            >
              Or try a sample call
            </button>
          </div>
          {step.error && <p role="alert" className="m-0 text-[14px] font-medium leading-5 text-un">{step.error}</p>}
          <p className="m-0 text-[13.5px] leading-5 text-body">
            Only upload calls the other person knows were recorded. Audio is sent to Groq for transcription and not stored by us.
            Phone numbers spoken in it can’t be hidden before that.
          </p>
        </>
      )}

      {step.name === "recording" && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="size-2.5 rounded-full bg-[#d92d20] motion-safe:animate-pulse" aria-hidden="true" />
          <span className="text-[15px] text-ink">Recording <span className="font-mono tabular-nums">{clock(step.seconds)}</span></span>
          <span className="flex-1" />
          <button type="button" onClick={discard} className="h-11 rounded-lg px-3 text-[14px] font-medium text-body hover:bg-soft2 hover:text-ink">Discard</button>
          <button type="button" onClick={() => finish(recording.current, true)} className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white">
            <Square className="size-3.5 fill-current" aria-hidden="true" /> Stop and transcribe
          </button>
        </div>
      )}

      {step.name === "busy" && (
        <div className="flex flex-col gap-2 py-2">
          <div className="flex items-center gap-2">
            <p className="m-0 flex flex-1 items-center gap-2 text-[15px] text-body" aria-live="polite">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> {progressText(step.progress)}
            </p>
            <button type="button" onClick={() => { upload.current?.abort(); setStep({ name: "pick" }); }} className="h-11 rounded-lg px-3 text-[14px] font-medium text-body hover:bg-soft2 hover:text-ink">Cancel</button>
          </div>
          {step.progress.stage === "transcribing" && step.progress.total > 1 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-soft2" aria-hidden="true">
              <div className="h-full rounded-full bg-okbar transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${((step.progress.done + 0.5) / step.progress.total) * 100}%` }} />
            </div>
          )}
        </div>
      )}

      {step.name === "edit" && (
        <>
          {step.missing && step.missing.length > 0 && (
            <p role="alert" className="m-0 text-[14px] font-medium leading-5 text-un">Couldn’t transcribe {step.missing.join(", ")}. Add anything important from there yourself, or upload again.</p>
          )}
          {isLabelled(step.text) && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="m-0 min-w-[220px] flex-1 text-[14px] leading-5 text-body">Who said what was worked out automatically. What only the freelancer said counts once the client agrees, so check the names.</p>
              <button type="button" onClick={() => setStep({ ...step, text: swapSpeakers(step.text) })} className={`${OUTLINE} bg-white`}>
                <ArrowLeftRight className="size-4" aria-hidden="true" /> Swap speakers
              </button>
            </div>
          )}
          <label htmlFor="transcript" className="sr-only">Transcript</label>
          <textarea
            id="transcript"
            autoFocus
            rows={6}
            value={step.text}
            onChange={(e) => setStep({ ...step, text: e.target.value })}
            className="w-full resize-y rounded-xl border border-line2 bg-white px-3.5 py-3 font-serif text-[17px] leading-[27px] text-ink outline-none focus:border-ink"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="What is this?"
              value={step.kind}
              options={[{ value: "note", label: "Voice note" }, { value: "call", label: "Call" }]}
              onChange={(kind) => setStep({ ...step, kind })}
            />
            <span className={`font-mono text-[13px] ${tooLong ? "text-un" : "text-mute"}`}>{step.text.length.toLocaleString("en-IN")} / {max.toLocaleString("en-IN")}</span>
            <span className="flex-1" />
            <button
              type="button"
              disabled={!step.text.trim() || tooLong}
              onClick={() => onText(step.text, step.kind)}
              className="h-11 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white disabled:opacity-40"
            >
              Check this {step.kind === "call" ? "call" : "voice note"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

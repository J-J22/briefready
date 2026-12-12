// Cutting a long recording into pieces small enough to upload. Pure number work, no browser APIs.
// Cuts land on the quietest moment near the end of each piece, so words aren't split in two.

export const RATE = 16_000; // what Whisper uses inside; 16-bit mono = 32 KB a second
export const PIECE_SECONDS = 115; // ≈ 3.7 MB as WAV, under the 4 MB upload cap
const LOOK_BACK = 25; // look for the quiet moment in the last 25 seconds of a piece
const WINDOW = 0.3; // a 0.3 s pause

function loudness(s: Float32Array, from: number, to: number): number {
  let sum = 0;
  for (let i = from; i < to; i++) sum += s[i] * s[i];
  return Math.sqrt(sum / Math.max(1, to - from));
}

export type Piece = { from: number; to: number }; // sample positions, `to` exclusive

export function cutPieces(samples: Float32Array, rate = RATE, max = PIECE_SECONDS): Piece[] {
  const out: Piece[] = [];
  const full = Math.floor(max * rate), win = Math.floor(WINDOW * rate), step = Math.floor(win / 3);
  const look = Math.floor(Math.min(LOOK_BACK, max / 2) * rate);
  let from = 0;
  while (samples.length - from > full) {
    let best = from + full, low = Infinity;
    for (let i = from + full - look; i + win <= from + full; i += step) {
      const l = loudness(samples, i, i + win);
      if (l < low) [low, best] = [l, i + (win >> 1)];
    }
    out.push({ from, to: best });
    from = best;
  }
  if (samples.length > from) out.push({ from, to: samples.length });
  return out;
}

/** Nothing but silence: not worth sending (and Whisper makes words up on silence). */
export function isSilent(samples: Float32Array, p: Piece, rate = RATE): boolean {
  const win = Math.floor(WINDOW * rate);
  for (let i = p.from; i < p.to; i += win) if (loudness(samples, i, Math.min(p.to, i + win)) > 0.004) return false;
  return true;
}

/** 16-bit mono WAV. */
export function encodeWav(samples: Float32Array, rate = RATE): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return buf;
}

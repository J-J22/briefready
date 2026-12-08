// The BriefReady mark (same drawing as the app's Logo in components/parts.tsx and src/app/icon.svg),
// as plain SVG text for the server-rendered and downloadable pages. `ink` is the bubble colour.
export function logoSvg(size = 28, ink = "#FFFFFF"): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 512 512" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;display:block"><path d="M461 268V117a57 57 0 0 0-57-57H108a57 57 0 0 0-57 57v210a57 57 0 0 0 57 57h13v67l80-67h29" stroke="${ink}" stroke-width="42" stroke-linecap="butt"/><path d="M156 176h200M156 268h127" stroke="${ink}" stroke-width="40"/><path d="M285 400l48 42 124-124" stroke="#34D399" stroke-width="50"/></svg>`;
}

/** Mark + "BriefReady", for headers and "Made with" lines. */
export function brandHtml(size = 24, ink = "#FFFFFF"): string {
  return `<span style="display:inline-flex;align-items:center;gap:${Math.round(size / 3)}px;font-family:Manrope,Inter,system-ui,sans-serif;font-weight:700;letter-spacing:-.02em;font-size:${Math.round(size * 0.78)}px;color:${ink}">${logoSvg(size, ink)}BriefReady</span>`;
}

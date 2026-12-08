// Proposal themes: ready-made looks the freelancer starts from, then finishes with a few touches
// (accent colour, font, corners, light/dark, cover, motion), like a website builder's presets.
// Pure CSS values with system fonts only: no downloads, so the page opens instantly on a phone.
// Every value from outside goes through validateTheme before it reaches a style sheet.

export const PRESETS = {
  clean: { label: "Clean", bg: "#ffffff", ink: "#1d2330", soft: "#eef3f3", accent: "#0f5e63", font: "sans", corners: "soft", cover: "gradient" },
  bold: { label: "Bold", bg: "#111318", ink: "#f5f6f8", soft: "#1f232b", accent: "#f0b15a", font: "display", corners: "soft", cover: "pattern" },
  warm: { label: "Warm", bg: "#fbf6ef", ink: "#2b2118", soft: "#f2e6d8", accent: "#c4561c", font: "serif", corners: "round", cover: "gradient" },
  midnight: { label: "Midnight", bg: "#0e1726", ink: "#e8eef7", soft: "#18243a", accent: "#4cc3d9", font: "sans", corners: "round", cover: "gradient" },
  forest: { label: "Forest", bg: "#f4f7f2", ink: "#1e2a1f", soft: "#e2ebdf", accent: "#2f6b4f", font: "rounded", corners: "round", cover: "pattern" },
  mono: { label: "Mono", bg: "#fafafa", ink: "#111111", soft: "#ececec", accent: "#111111", font: "mono", corners: "sharp", cover: "plain" },
  sunset: { label: "Sunset", bg: "#fff7f2", ink: "#2a1a14", soft: "#ffe6d9", accent: "#e4572e", font: "display", corners: "round", cover: "gradient" },
  paper: { label: "Paper", bg: "#faf6ee", ink: "#1c1b2e", soft: "#f3ede0", accent: "#2b2d6e", font: "serif", corners: "sharp", cover: "plain" },
} as const;

export const FONTS = {
  sans: { label: "Modern sans", body: "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif", head: "Inter, 'Segoe UI', system-ui, sans-serif" },
  serif: { label: "Classic serif", body: "Georgia, 'Iowan Old Style', 'Times New Roman', serif", head: "Georgia, 'Iowan Old Style', serif" },
  rounded: { label: "Friendly rounded", body: "ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif", head: "ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif" },
  display: { label: "Bold display", body: "system-ui, -apple-system, 'Segoe UI', sans-serif", head: "'Arial Black', 'Helvetica Neue', Impact, system-ui, sans-serif" },
  mono: { label: "Typewriter", body: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace", head: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
} as const;

export const CORNERS = { sharp: { label: "Sharp", r: 2 }, soft: { label: "Soft", r: 10 }, round: { label: "Round", r: 18 } } as const;
export const COVERS = { gradient: "Colour wash", pattern: "Pattern", plain: "Plain" } as const;

export type PresetId = keyof typeof PRESETS;
export type FontId = keyof typeof FONTS;
export type CornerId = keyof typeof CORNERS;
export type CoverId = keyof typeof COVERS;

/** What the freelancer picks. Only `preset` is needed; the rest are finishing touches. */
export type Theme = {
  preset: PresetId;
  accent?: string; // #rrggbb
  font?: FontId;
  corners?: CornerId;
  mode?: "light" | "dark";
  cover?: CoverId;
  motion?: boolean; // false = no animations at all
};

export const DEFAULT_THEME: Theme = { preset: "clean" };

/** Everything a picker needs: presets with swatches, fonts, corners, covers. */
export const THEME_OPTIONS = {
  presets: (Object.keys(PRESETS) as PresetId[]).map((id) => ({ id, label: PRESETS[id].label, bg: PRESETS[id].bg, accent: PRESETS[id].accent, ink: PRESETS[id].ink })),
  fonts: (Object.keys(FONTS) as FontId[]).map((id) => ({ id, label: FONTS[id].label })),
  corners: (Object.keys(CORNERS) as CornerId[]).map((id) => ({ id, label: CORNERS[id].label })),
  covers: (Object.keys(COVERS) as CoverId[]).map((id) => ({ id, label: COVERS[id] })),
};

const HEX = /^#[0-9a-f]{6}$/i;
const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

/** Keeps only valid choices; anything else falls back to the preset. Never throws. */
export function validateTheme(raw: unknown): Theme {
  const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const t: Theme = { preset: has(PRESETS, x.preset) ? x.preset : "clean" };
  if (typeof x.accent === "string" && HEX.test(x.accent)) t.accent = x.accent.toLowerCase();
  if (has(FONTS, x.font)) t.font = x.font;
  if (has(CORNERS, x.corners)) t.corners = x.corners;
  if (x.mode === "light" || x.mode === "dark") t.mode = x.mode;
  if (has(COVERS, x.cover)) t.cover = x.cover;
  if (typeof x.motion === "boolean") t.motion = x.motion;
  return t;
}

/** Relative luminance (WCAG), for picking readable text on a colour. */
function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

export type Palette = { bg: string; ink: string; soft: string; accent: string; onAccent: string; body: string; head: string; radius: number; cover: CoverId; motion: boolean; dark: boolean };

/** The final colours and fonts. Keeps text readable whatever accent was picked. */
export function resolveTheme(theme: Theme = DEFAULT_THEME): Palette {
  const t = validateTheme(theme);
  const p = PRESETS[t.preset];
  let bg: string = p.bg, ink: string = p.ink, soft: string = p.soft;
  const presetDark = lum(p.bg) < 0.2;
  if (t.mode === "dark" && !presetDark) { bg = "#111318"; ink = "#f2f4f7"; soft = "#1f232b"; }
  if (t.mode === "light" && presetDark) { bg = "#ffffff"; ink = "#1d2330"; soft = "#eef1f4"; }
  let accent: string = t.accent ?? p.accent;
  // An accent that disappears on the background (e.g. black on dark) falls back to the text colour's opposite.
  if (contrast(accent, bg) < 2.2) accent = lum(bg) < 0.2 ? "#f0b15a" : "#0f5e63";
  const font = FONTS[t.font ?? p.font];
  return {
    bg, ink, soft, accent,
    onAccent: contrast("#ffffff", accent) >= contrast("#111111", accent) ? "#ffffff" : "#111111",
    body: font.body, head: font.head,
    radius: CORNERS[t.corners ?? p.corners].r,
    cover: t.cover ?? p.cover,
    motion: t.motion !== false,
    dark: lum(bg) < 0.2,
  };
}

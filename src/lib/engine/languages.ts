// The Indian languages we can explain an agreement in, and (all but Odia, which Whisper doesn't
// know) transcribe from speech.

export const LANGUAGES = {
  hi: { name: "Hindi", own: "हिन्दी", script: /[ऀ-ॿ]/g },
  bn: { name: "Bengali", own: "বাংলা", script: /[ঀ-৿]/g },
  mr: { name: "Marathi", own: "मराठी", script: /[ऀ-ॿ]/g },
  te: { name: "Telugu", own: "తెలుగు", script: /[ఀ-౿]/g },
  ta: { name: "Tamil", own: "தமிழ்", script: /[஀-௿]/g },
  gu: { name: "Gujarati", own: "ગુજરાતી", script: /[઀-૿]/g },
  kn: { name: "Kannada", own: "ಕನ್ನಡ", script: /[ಀ-೿]/g },
  ml: { name: "Malayalam", own: "മലയാളം", script: /[ഀ-ൿ]/g },
  pa: { name: "Punjabi", own: "ਪੰਜਾਬੀ", script: /[਀-੿]/g },
  or: { name: "Odia", own: "ଓଡ଼ିଆ", script: /[଀-୿]/g },
} as const;
export type Lang = keyof typeof LANGUAGES;
export const isLang = (x: unknown): x is Lang => typeof x === "string" && Object.hasOwn(LANGUAGES, x);

export type SpeechLang = Exclude<Lang, "or">;
export const isSpeechLang = (x: unknown): x is SpeechLang => isLang(x) && x !== "or";
export const SPEECH_LANGUAGES = (Object.keys(LANGUAGES) as Lang[]).filter(isSpeechLang);

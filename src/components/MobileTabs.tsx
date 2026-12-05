export type Tab = "said" | "brief" | "send";

const TABS: { id: Tab; label: string }[] = [
  { id: "said", label: "Client said" },
  { id: "brief", label: "Brief" },
  { id: "send", label: "Send" },
];

/** On phones the three parts are tabs; hidden from md up, where everything shows side by side. */
export function MobileTabs({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="flex md:hidden bg-white border-b border-line" aria-label="Show part of the result">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={tab === t.id}
          onClick={() => onChange(t.id)}
          className={`flex-1 p-2.5 text-[13px] font-bold border-b-2 cursor-pointer ${
            tab === t.id ? "text-acc border-acc" : "text-mute border-transparent"
          }`}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

import { HEARD_FROM, HEARD_OTHER_MAX, HEARD_QUESTION, type HeardFrom } from "@/lib/heard-from";

/** "Waar ken je CeritaProject van?": six buttons, one choice (update-116). */
export function HeardFromPicker({
  value,
  onChange,
  other,
  onOther,
}: {
  value: HeardFrom | null;
  onChange: (v: HeardFrom) => void;
  other: string;
  onOther: (v: string) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-semibold">{HEARD_QUESTION}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {HEARD_FROM.map((h) => (
          <button
            key={h.id}
            type="button"
            aria-pressed={value === h.id}
            onClick={() => onChange(h.id)}
            className={`rounded-2xl p-3 text-left text-sm font-semibold ${value === h.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            <span className="mr-1.5">{h.emoji}</span>
            {h.label}
          </button>
        ))}
      </div>
      {value === "anders" && (
        <label className="block space-y-1 pt-1">
          <span className="text-sm font-semibold">Waar dan? ✨</span>
          <input
            value={other}
            maxLength={HEARD_OTHER_MAX}
            autoFocus
            onChange={(e) => onOther(e.target.value)}
            placeholder="Bijvoorbeeld via school, een vriend of WhatsApp"
            className="w-full rounded-2xl border border-border bg-background px-3 py-2.5 text-sm"
          />
        </label>
      )}
    </fieldset>
  );
}

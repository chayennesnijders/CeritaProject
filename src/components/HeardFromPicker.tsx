import { HEARD_FROM, HEARD_QUESTION, type HeardFrom } from "@/lib/heard-from";

/** "Waar ken je CeritaProject van?": six buttons, one choice (update-116). */
export function HeardFromPicker({
  value,
  onChange,
}: {
  value: HeardFrom | null;
  onChange: (v: HeardFrom) => void;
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
    </fieldset>
  );
}

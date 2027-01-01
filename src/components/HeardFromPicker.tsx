import { useState } from "react";
import {
  asksDetail,
  HEARD_DETAIL,
  HEARD_FROM,
  heardNewsOutlets,
  HEARD_OTHER_MAX,
  HEARD_QUESTION,
  type HeardFrom,
} from "@/lib/heard-from";

/** "Waar ken je CeritaProject van?": seven buttons, one choice (update-116, update-136). */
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
  const outlets = heardNewsOutlets();
  // "Krant, radio of tv" → pick the outlet, or "Anders" and type which one.
  const [newsOther, setNewsOther] = useState(
    () => value === "nieuws" && !!other && !outlets.includes(other),
  );
  const showInput = value === "anders" || (value === "nieuws" && newsOther);
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-semibold">{HEARD_QUESTION}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {HEARD_FROM.map((h) => (
          <button
            key={h.id}
            type="button"
            aria-pressed={value === h.id}
            onClick={() => {
              if (h.id !== value) {
                onOther("");
                setNewsOther(false);
              }
              onChange(h.id);
            }}
            className={`rounded-2xl p-3 text-left text-sm font-semibold ${value === h.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            <span className="mr-1.5">{h.emoji}</span>
            {h.label}
          </button>
        ))}
      </div>
      {value === "nieuws" && (
        <div className="space-y-1 pt-1">
          <p className="text-sm font-semibold">Welke? 📰</p>
          <div className="flex flex-wrap gap-2">
            {outlets.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={!newsOther && other === o}
                onClick={() => {
                  setNewsOther(false);
                  onOther(o);
                }}
                className={`rounded-full px-3 py-2 text-sm font-semibold ${!newsOther && other === o ? "bg-primary text-primary-foreground" : "bg-muted"}`}
              >
                {o}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={newsOther}
              onClick={() => {
                setNewsOther(true);
                onOther("");
              }}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${newsOther ? "bg-primary text-primary-foreground" : "bg-muted"}`}
            >
              ✨ Anders
            </button>
          </div>
        </div>
      )}
      {asksDetail(value) && showInput && (
        <label className="block space-y-1 pt-1">
          <span className="text-sm font-semibold">{HEARD_DETAIL[value].question}</span>
          <input
            key={value}
            value={other}
            maxLength={HEARD_OTHER_MAX}
            autoFocus
            onChange={(e) => onOther(e.target.value)}
            placeholder={HEARD_DETAIL[value].placeholder}
            className="w-full rounded-2xl border border-border bg-background px-3 py-2.5 text-sm"
          />
        </label>
      )}
    </fieldset>
  );
}

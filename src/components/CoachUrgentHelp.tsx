import {
  COACH_ROLE,
  COACH_EXPECTATION,
  COACH_URGENT_INTRO,
  COACH_URGENT_LINES,
} from "@/lib/coach-help";

/** Next to every coach: when to expect an answer and the help that is always there. */
export function CoachUrgentHelp({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-2 rounded-2xl bg-secondary p-3 text-xs text-secondary-foreground">
      <p className="font-semibold">💛 {COACH_ROLE}</p>
      <p>⏳ {COACH_EXPECTATION}</p>
      <p className="font-semibold">{COACH_URGENT_INTRO}</p>
      <ul className={compact ? "flex flex-wrap gap-2" : "space-y-1"}>
        {COACH_URGENT_LINES.map((l) => (
          <li key={l.name}>
            <a
              href={`tel:${l.phone.replace(/-/g, "")}`}
              className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 font-semibold text-card-foreground"
            >
              📞 {l.name === "112" ? "112 bij direct gevaar" : `${l.name} ${l.phone}`}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

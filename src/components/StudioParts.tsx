import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { amountLabel } from "@/lib/partner";
import {
  categoryLabel,
  matchExplain,
  MATCH_LEVEL,
  MATCH_STATUS,
  payTypeLabel,
  REPORT_REASONS,
  statusOf,
  whereLabel,
  type MatchListing,
  type MatchTalent,
} from "@/lib/studio";

export const field = "mt-1 w-full rounded-2xl border border-input bg-background px-3 py-2 text-sm";
export const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-input"}`;

export const errText = (e: { message?: string } | null) => e?.message || "Dat lukte niet. Probeer het opnieuw.";

/** Where a profile or opdracht stands, with CeritaStudio's message when there is one. */
export function StatusBanner({ status, note }: { status: string; note?: string | null }) {
  const st = statusOf(status);
  return (
    <div className="rounded-2xl bg-muted p-3 text-sm">
      <p className="font-semibold">
        {st.emoji} {st.label}
      </p>
      <p className="text-xs text-muted-foreground">{st.hint}</p>
      {note && ["info", "afgekeurd", "geblokkeerd", "gesloten"].includes(status) && (
        <p className="mt-2 rounded-xl bg-background p-2 text-xs">
          💬 <b>Bericht van CeritaStudio:</b> {note}
        </p>
      )}
    </div>
  );
}

/** A tab row that wraps on a phone. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  locked,
}: {
  tabs: [T, string][];
  value: T;
  onChange: (t: T) => void;
  locked?: (t: T) => boolean;
}) {
  return (
    <div role="tablist" aria-label="CeritaStudio" className="grid grid-cols-3 gap-1 rounded-3xl bg-muted p-1 text-xs font-semibold">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`rounded-full px-1 py-2 ${value === id ? "bg-primary text-primary-foreground" : ""} ${locked?.(id) ? "opacity-50" : ""}`}
        >
          {label}
          {locked?.(id) ? " 🔒" : ""}
        </button>
      ))}
    </div>
  );
}

export function Locked({ text }: { text: string }) {
  return (
    <div className="rounded-3xl bg-card p-5 text-center shadow-soft">
      <p className="text-3xl">🔒</p>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

/** Report something to CeritaStudio. Always reaches the team. */
export function ReportButton({ type, id }: { type: "listing" | "org" | "talent" | "match"; id: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs text-muted-foreground underline">
        🚩 Melden
      </button>
    );
  return (
    <div className="space-y-2 rounded-2xl bg-muted p-3 text-xs">
      <p className="font-semibold">🚩 Wat is er aan de hand?</p>
      <div className="flex flex-wrap gap-1">
        {REPORT_REASONS.map((r) => (
          <button key={r.id} type="button" onClick={() => setReason(r.id)} className={chip(reason === r.id)}>
            {r.label}
          </button>
        ))}
      </div>
      <textarea
        rows={2}
        maxLength={1000}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder="Vertel kort wat er gebeurde (mag leeg)"
        className={field}
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          className="rounded-full"
          disabled={!reason}
          onClick={async () => {
            const { error } = await supabase.rpc("studio_report", { _type: type, _target: id, _reason: reason, _details: details });
            if (error) return toast.error(errText(error));
            toast.success("Dank je! CeritaStudio kijkt ernaar.");
            setOpen(false);
          }}
        >
          Versturen
        </Button>
        <Button size="sm" variant="outline" className="rounded-full" onClick={() => setOpen(false)}>
          Annuleren
        </Button>
      </div>
    </div>
  );
}

export type ListingSummary = {
  category: string;
  where_mode: string;
  city: string;
  province: string | null;
  starts_on: string | null;
  ends_on: string | null;
  spots: number;
  min_age?: number;
  max_age?: number;
  pay_type: string;
  pay_amount: number | null;
  pay_note: string;
};
const dateLabel = (d: string) => new Date(d).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });

/** The facts of an opdracht in short lines. */
export function ListingFacts({ l }: { l: ListingSummary }) {
  return (
    <ul className="space-y-0.5 text-xs">
      <li>{categoryLabel(l.category)}</li>
      <li>
        {whereLabel(l.where_mode)}
        {l.where_mode !== "online" && l.city ? ` · ${l.city}${l.province ? `, ${l.province}` : ""}` : ""}
      </li>
      <li>
        {payTypeLabel(l.pay_type)}
        {l.pay_amount != null && l.pay_type !== "product" ? ` · ${amountLabel(l.pay_amount)}` : ""}
        {l.pay_note ? ` · ${l.pay_note}` : ""}
      </li>
      {(l.starts_on || l.ends_on) && (
        <li>
          📅 {l.starts_on ? dateLabel(l.starts_on) : "?"} – {l.ends_on ? dateLabel(l.ends_on) : "?"}
        </li>
      )}
      <li>
        👥 {l.spots} {l.spots === 1 ? "plek" : "plekken"}
        {l.min_age != null && l.max_age != null ? ` · 🎂 ${l.min_age}–${l.max_age} jaar` : ""}
      </li>
    </ul>
  );
}

/** Cerita Match: why someone fits, from what they filled in. It never decides. */
export function MatchBox({ listing, talent }: { listing: MatchListing; talent: MatchTalent }) {
  const m = matchExplain(listing, talent);
  const lv = MATCH_LEVEL[m.level];
  return (
    <div className="rounded-2xl bg-secondary/60 p-3 text-xs">
      <p className="font-semibold">
        {lv.emoji} {lv.label}
      </p>
      <ul className="mt-1 space-y-0.5">
        {m.reasons.map((r) => (
          <li key={r}>✔️ {r}</li>
        ))}
        {m.unsure.map((r) => (
          <li key={r} className="text-muted-foreground">
            ❔ {r}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] text-muted-foreground">
        Cerita Match legt uit op basis van wat de jongere zelf invulde. Jij beslist.
      </p>
    </div>
  );
}

export type MatchRow = {
  id: string;
  status: string;
  listing_title: string;
  category: string;
  created_at: string;
  other_name: string;
  other_email: string | null;
  other_phone: string | null;
  agreed_amount: number | null;
  admin_note: string | null;
};

/** My matches, for both sides. Contact only after CeritaStudio confirmed it. */
export function MatchList({ rows, side }: { rows: MatchRow[]; side: "org" | "talent" }) {
  if (rows.length === 0)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        {side === "org"
          ? "Nog geen matches. Kies iemand bij je opdrachten, dan verschijnt de match hier."
          : "Nog geen matches. Als een organisatie jou kiest, zie je het hier."}
      </p>
    );
  return (
    <div className="space-y-2">
      {rows.map((m) => {
        const st = MATCH_STATUS[m.status as keyof typeof MATCH_STATUS] ?? MATCH_STATUS.voorgesteld;
        return (
          <article key={m.id} className="space-y-1 rounded-3xl bg-card p-4 text-sm shadow-soft">
            <p className="font-semibold">{m.listing_title}</p>
            <p className="text-xs text-muted-foreground">
              {categoryLabel(m.category)} · {side === "org" ? "jongere" : "organisatie"}: {m.other_name}
            </p>
            <p className="text-xs font-semibold">
              {st.emoji} {st.label}
            </p>
            {m.agreed_amount != null && <p className="text-xs">💶 Afgesproken: {amountLabel(m.agreed_amount)}</p>}
            {m.other_email ? (
              <p className="rounded-2xl bg-secondary p-2 text-xs text-secondary-foreground">
                ✉️ <a className="underline" href={`mailto:${m.other_email}`}>{m.other_email}</a>
                {m.other_phone ? (
                  <>
                    {" · "}📞 <a className="underline" href={`tel:${m.other_phone}`}>{m.other_phone}</a>
                  </>
                ) : null}
              </p>
            ) : m.status === "voorgesteld" ? (
              <p className="text-xs text-muted-foreground">
                CeritaStudio bevestigt de match. Daarna zien jullie elkaars contactgegevens.
              </p>
            ) : null}
            {m.admin_note && <p className="text-xs text-muted-foreground">💬 {m.admin_note}</p>}
            {side === "talent" && (
              <p className="text-[11px] text-muted-foreground">
                Spreek alleen af op een werkplek of openbare plek. Voelt iets niet goed? Meld het.
              </p>
            )}
            <ReportButton type="match" id={m.id} />
          </article>
        );
      })}
    </div>
  );
}

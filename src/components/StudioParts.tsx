import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { amountLabel } from "@/lib/partner";
import {
  agreementProblem,
  categoryLabel,
  matchExplain,
  MATCH_LEVEL,
  MATCH_STATUS,
  PAY_TYPES,
  PAY_WHEN,
  payTypeLabel,
  payWhenLabel,
  REPORT_REASONS,
  statusOf,
  whereLabel,
  type MatchListing,
  type MatchTalent,
} from "@/lib/studio";

export const field = "mt-1 w-full rounded-2xl border border-input bg-background px-3 py-2 text-sm";
export const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-input"}`;

export const errText = (e: { message?: string } | null) =>
  e?.message || "Dat lukte niet. Probeer het opnieuw.";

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
    <div
      role="tablist"
      aria-label="CeritaStudio"
      className="grid grid-cols-3 gap-1 rounded-3xl bg-muted p-1 text-xs font-semibold"
    >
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
export function ReportButton({
  type,
  id,
}: {
  type: "listing" | "org" | "talent" | "match";
  id: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-muted-foreground underline"
      >
        🚩 Melden
      </button>
    );
  return (
    <div className="space-y-2 rounded-2xl bg-muted p-3 text-xs">
      <p className="font-semibold">🚩 Wat is er aan de hand?</p>
      <div className="flex flex-wrap gap-1">
        {REPORT_REASONS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setReason(r.id)}
            className={chip(reason === r.id)}
          >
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
            const { error } = await supabase.rpc("studio_report", {
              _type: type,
              _target: id,
              _reason: reason,
              _details: details,
            });
            if (error) {
              toast.error(errText(error));
              return;
            }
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
  pay_hours?: number | null;
  pay_when?: string;
  cancel_terms?: string;
};
const dateLabel = (d: string) =>
  new Date(d).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });

/** The facts of an opdracht in short lines. */
export function ListingFacts({ l }: { l: ListingSummary }) {
  return (
    <ul className="space-y-0.5 text-xs">
      <li>{categoryLabel(l.category)}</li>
      <li>
        {whereLabel(l.where_mode)}
        {l.where_mode !== "online" && l.city
          ? ` · ${l.city}${l.province ? `, ${l.province}` : ""}`
          : ""}
      </li>
      <li>
        {payTypeLabel(l.pay_type)}
        {l.pay_amount != null && !["product", "overleg"].includes(l.pay_type)
          ? ` · ${amountLabel(l.pay_amount)}${l.pay_type === "uur" ? " per uur" : ""}`
          : ""}
        {l.pay_type === "overleg" ? " · samen afspreken" : ""}
        {l.pay_note ? ` · ${l.pay_note}` : ""}
        {l.pay_hours ? ` · ± ${String(l.pay_hours).replace(".", ",")} uur` : ""}
        {l.pay_when ? ` · betalen: ${payWhenLabel(l.pay_when).toLowerCase()}` : ""}
      </li>
      {l.cancel_terms && <li>↩️ Afzeggen: {l.cancel_terms}</li>}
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
  pay_type: string | null;
  pay_when: string | null;
  work_terms: string;
  cancel_terms: string;
  i_agreed: boolean;
  other_agreed: boolean;
  talent_age: number;
};

/**
 * The afspraak between both sides (update-94): amount, how and when it is paid, the work and what happens
 * when someone cancels. Agreeing without changes says yes; changing something asks the other side again.
 */
export function AgreementBox({ m, onDone }: { m: MatchRow; onDone: () => void }) {
  const age = m.talent_age;
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({
    amount: m.agreed_amount != null ? String(m.agreed_amount).replace(".", ",") : "",
    pay_type: m.pay_type && m.pay_type !== "overleg" ? m.pay_type : "geld",
    pay_when: m.pay_when ?? "na_afloop",
    work_terms: m.work_terms,
    cancel_terms: m.cancel_terms,
  });
  const [busy, setBusy] = useState(false);
  const complete =
    !!m.pay_type &&
    m.pay_type !== "overleg" &&
    m.work_terms.trim().length >= 10 &&
    m.cancel_terms.trim().length >= 5 &&
    (m.pay_type === "product" || m.agreed_amount != null);
  async function send(useForm: boolean) {
    const a = useForm
      ? {
          amount: f.amount.trim() ? Number(f.amount.replace(/\./g, "").replace(",", ".")) : null,
          pay_type: f.pay_type,
          pay_when: f.pay_when,
          work_terms: f.work_terms,
          cancel_terms: f.cancel_terms,
        }
      : {
          amount: m.agreed_amount,
          pay_type: m.pay_type ?? "",
          pay_when: m.pay_when ?? "",
          work_terms: m.work_terms,
          cancel_terms: m.cancel_terms,
        };
    const p = agreementProblem(a, age);
    if (p) {
      setEdit(true);
      {
        toast.error(p);
        return;
      }
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("studio_agree", {
      _match: m.id,
      _amount: a.amount,
      _pay_type: a.pay_type,
      _pay_when: a.pay_when,
      _work_terms: a.work_terms,
      _cancel_terms: a.cancel_terms,
    });
    setBusy(false);
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success(
      data === "voorstel" ? "Voorstel verstuurd! De ander moet nu akkoord geven." : "Akkoord! 👍",
    );
    setEdit(false);
    onDone();
  }
  return (
    <div className="space-y-2 rounded-2xl bg-muted p-3 text-xs">
      <p className="font-semibold">📝 De afspraak</p>
      {!edit ? (
        <ul className="space-y-0.5">
          <li>
            💶{" "}
            {m.pay_type && m.pay_type !== "overleg"
              ? payTypeLabel(m.pay_type)
              : "Nog af te spreken"}
            {m.agreed_amount != null
              ? ` · ${amountLabel(m.agreed_amount)}${m.pay_type === "uur" ? " per uur" : ""}`
              : ""}
          </li>
          <li>📅 Betalen: {payWhenLabel(m.pay_when) || "nog af te spreken"}</li>
          <li>🧰 Werk: {m.work_terms || "nog af te spreken"}</li>
          <li>↩️ Afzeggen: {m.cancel_terms || "nog af te spreken"}</li>
          <li className="pt-1 font-semibold">
            {m.i_agreed ? "✅ Jij bent akkoord" : "⏳ Jij bent nog niet akkoord"} ·{" "}
            {m.other_agreed ? `✅ ${m.other_name} is akkoord` : `⏳ ${m.other_name} nog niet`}
          </li>
        </ul>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {PAY_TYPES.filter((p) => p.id !== "overleg").map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setF({ ...f, pay_type: p.id })}
                className={chip(f.pay_type === p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {f.pay_type !== "product" && (
            <input
              inputMode="decimal"
              className={field}
              value={f.amount}
              onChange={(e) => setF({ ...f, amount: e.target.value })}
              placeholder={f.pay_type === "uur" ? "Bedrag per uur in €" : "Bedrag in €"}
              aria-label="Bedrag"
            />
          )}
          <select
            className={field}
            value={f.pay_when}
            onChange={(e) => setF({ ...f, pay_when: e.target.value })}
            aria-label="Wanneer betalen"
          >
            {PAY_WHEN.map((p) => (
              <option key={p.id} value={p.id}>
                Betalen: {p.label}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            maxLength={1000}
            className={field}
            value={f.work_terms}
            onChange={(e) => setF({ ...f, work_terms: e.target.value })}
            placeholder="Wat wordt er gedaan, hoe vaak en hoe lang?"
            aria-label="Werk"
          />
          <textarea
            rows={2}
            maxLength={500}
            className={field}
            value={f.cancel_terms}
            onChange={(e) => setF({ ...f, cancel_terms: e.target.value })}
            placeholder="Wat als iemand afzegt? Bijv. 'een dag van tevoren laten weten'"
            aria-label="Afzeggen"
          />
        </div>
      )}
      {edit ? (
        <div className="flex gap-2">
          <Button size="sm" className="rounded-full" disabled={busy} onClick={() => send(true)}>
            Voorstel versturen
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => setEdit(false)}
          >
            Annuleren
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {!m.i_agreed && complete && (
            <Button size="sm" className="rounded-full" disabled={busy} onClick={() => send(false)}>
              👍 Akkoord
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => setEdit(true)}
          >
            ✏️ {complete ? "Iets anders voorstellen" : "Afspraak invullen"}
          </Button>
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">
        Pas als jullie allebei akkoord zijn, bevestigt CeritaStudio de match en zien jullie elkaars
        contactgegevens.
      </p>
    </div>
  );
}

/** My matches, for both sides. Contact only after CeritaStudio confirmed it. */
export function MatchList({
  rows,
  side,
  onChange,
}: {
  rows: MatchRow[];
  side: "org" | "talent";
  onChange: () => void;
}) {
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
              {categoryLabel(m.category)} · {side === "org" ? "jongere" : "organisatie"}:{" "}
              {m.other_name}
            </p>
            <p className="text-xs font-semibold">
              {st.emoji} {st.label}
            </p>
            {m.status === "voorgesteld" ? (
              <AgreementBox m={m} onDone={onChange} />
            ) : (
              m.agreed_amount != null && (
                <p className="text-xs">
                  💶 Afgesproken: {amountLabel(m.agreed_amount)}
                  {m.pay_type === "uur" ? " per uur" : ""}
                  {m.pay_when ? ` · ${payWhenLabel(m.pay_when).toLowerCase()}` : ""}
                </p>
              )
            )}
            {m.other_email ? (
              <p className="rounded-2xl bg-secondary p-2 text-xs text-secondary-foreground">
                ✉️{" "}
                <a className="underline" href={`mailto:${m.other_email}`}>
                  {m.other_email}
                </a>
                {m.other_phone ? (
                  <>
                    {" · "}📞{" "}
                    <a className="underline" href={`tel:${m.other_phone}`}>
                      {m.other_phone}
                    </a>
                  </>
                ) : null}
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

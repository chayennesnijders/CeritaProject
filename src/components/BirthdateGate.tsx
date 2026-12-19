import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ageGroupFor, useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConsentGate } from "@/components/ConsentGate";
import { UsernameGate } from "@/components/UsernameGate";
import { PARTNER_CODE_KEY } from "@/lib/partner";
import { talentAgeOk, TALENT_MAX_AGE, TALENT_MIN_AGE } from "@/lib/studio";

/** The code from the approval mail: from sign-up, or remembered by the login page. */
function rememberedPartnerCode(meta: Record<string, unknown> | undefined) {
  const fromMeta = typeof meta?.["partner_code"] === "string" ? (meta["partner_code"] as string) : "";
  if (fromMeta) return fromMeta;
  try {
    return localStorage.getItem(PARTNER_CODE_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Everyone needs a birthdate (it decides your age group and which stories you see).
 * Members without one (e.g. older accounts) fill it in here before using the app.
 */
export function BirthdateGate({ children }: { children: React.ReactNode }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [tooYoung, setTooYoung] = useState(false);
  // Chose "Ik ben ouder" when signing up: go straight to the parent step.
  const [parentStep, setParentStep] = useState(() => !!me?.user.user_metadata?.["wants_parent"]);
  const [wantsParentSeen, setWantsParentSeen] = useState(false);
  // Signed up through "Ik ben leraar" (/auth?rol=leraar): ask for the school code first.
  const [teacherStep, setTeacherStep] = useState(() => !!me?.user.user_metadata?.["wants_teacher"]);
  const [wantsTeacherSeen, setWantsTeacherSeen] = useState(false);
  const [code, setCode] = useState("");
  // A klantenzoeker (approval mail → /auth?rol=klantenzoeker&code=…) fills in their code next.
  const [partnerStep, setPartnerStep] = useState(
    () => !!me?.user.user_metadata?.["wants_partner"] || !!rememberedPartnerCode(me?.user.user_metadata),
  );
  const [partnerCode, setPartnerCode] = useState(() => rememberedPartnerCode(me?.user.user_metadata));
  const [wantsPartnerSeen, setWantsPartnerSeen] = useState(false);
  // Signed up through CeritaStudio (/auth?rol=studio): organisation or young person (18–27).
  const studioMeta = me?.user.user_metadata?.["wants_studio"];
  const [studioStep, setStudioStep] = useState(() => !!studioMeta);
  const [studioSide, setStudioSide] = useState<"org" | "talent" | null>(
    studioMeta === "org" || studioMeta === "talent" ? studioMeta : null,
  );
  const [studioName, setStudioName] = useState(() =>
    typeof me?.user.user_metadata?.["studio_name"] === "string" ? (me.user.user_metadata["studio_name"] as string) : "",
  );
  const [studioSeen, setStudioSeen] = useState(false);
  if (!studioSeen && !studioStep && studioMeta) {
    setStudioSeen(true);
    setStudioStep(true);
    if (studioMeta === "org" || studioMeta === "talent") setStudioSide(studioMeta);
  }
  if (!wantsPartnerSeen && !partnerStep && me?.user && (me.user.user_metadata?.["wants_partner"] || rememberedPartnerCode(me.user.user_metadata))) {
    setWantsPartnerSeen(true);
    setPartnerStep(true);
    setPartnerCode(rememberedPartnerCode(me.user.user_metadata));
  }
  if (!wantsTeacherSeen && !teacherStep && me?.user.user_metadata?.["wants_teacher"]) {
    setWantsTeacherSeen(true);
    setTeacherStep(true);
  }
  if (!wantsParentSeen && !parentStep && me?.user.user_metadata?.["wants_parent"]) {
    setWantsParentSeen(true);
    setParentStep(true);
  }

  // Signed up on CeritaStudio's own page (/studio-aanmelden): everything is known already, so the
  // account becomes a studio account by itself, without asking again.
  const autoStudio = useRef(false);
  useEffect(() => {
    const meta = me?.user.user_metadata;
    const p = me?.profile;
    if (autoStudio.current || !meta || !p || p.studio_role || p.birthdate || p.is_parent || p.is_teacher || p.is_partner) return;
    const side = meta["wants_studio"];
    const name = typeof meta["studio_name"] === "string" ? (meta["studio_name"] as string) : "";
    const born = typeof meta["studio_birthdate"] === "string" ? (meta["studio_birthdate"] as string) : null;
    if ((side !== "org" && side !== "talent") || name.trim().length < 2 || (side === "talent" && !born)) return;
    autoStudio.current = true;
    void supabase.rpc("become_studio", { _role: side, _name: name, _birthdate: side === "talent" ? born : null }).then(async ({ error }) => {
      if (error) {
        toast.error(error.message || "Dat lukte niet. Vul het hieronder nog even in.");
        if (born) setDate(born);
        return;
      }
      toast.success("Welkom bij CeritaStudio! ✨");
      await qc.invalidateQueries({ queryKey: ["me"] });
      nav({ to: "/studio", replace: true });
    });
  }, [me, qc, nav]);

  // Parents have no birthdate on purpose: they never join the young people's groups or chats.
  if (!me?.profile || me.profile.birthdate || me.profile.is_parent || me.profile.is_teacher || me.profile.is_partner || me.profile.studio_role)
    return (
      <ConsentGate>
        <UsernameGate>{children}</UsernameGate>
      </ConsentGate>
    );

  async function save() {
    if (!date || !me?.profile) return;
    if (ageGroupFor(new Date(date)) === "too_young") {
      setTooYoung(true);
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ birthdate: date })
      .eq("id", me.profile.id);
    setBusy(false);
    if (error) {
      toast.error("Opslaan lukte niet. Probeer het opnieuw.");
      return;
    }
    toast.success("Dank je wel! 🎉");
    qc.invalidateQueries({ queryKey: ["me"] });
  }
  async function becomeParent() {
    setBusy(true);
    const { error } = await supabase.rpc("become_parent");
    setBusy(false);
    if (error) {
      toast.error(error.message || "Dat lukte niet. Probeer het opnieuw.");
      return;
    }
    toast.success("Welkom! 💛");
    qc.invalidateQueries({ queryKey: ["me"] });
  }
  async function becomeTeacher() {
    setBusy(true);
    const { data: school, error } = await supabase.rpc("become_teacher", { _code: code });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Dat lukte niet. Probeer het opnieuw.");
      return;
    }
    toast.success(`Welkom bij ${school}! 🎉`);
    qc.invalidateQueries({ queryKey: ["me"] });
  }
  async function becomePartner() {
    setBusy(true);
    const { data: name, error } = await supabase.rpc("become_partner", { _code: partnerCode });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Dat lukte niet. Probeer het opnieuw.");
      return;
    }
    try {
      localStorage.removeItem(PARTNER_CODE_KEY);
    } catch {
      /* nothing remembered */
    }
    toast.success(`Welkom, ${name}! 🎉`);
    await qc.invalidateQueries({ queryKey: ["me"] });
    nav({ to: "/klantenzoeken", replace: true });
  }
  async function becomeStudio() {
    if (!studioSide) return;
    if (studioSide === "talent" && (!date || !talentAgeOk(date))) {
      toast.error(`CeritaStudio is nu voor jongeren van ${TALENT_MIN_AGE} tot en met ${TALENT_MAX_AGE} jaar.`);
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("become_studio", {
      _role: studioSide,
      _name: studioName,
      _birthdate: studioSide === "talent" ? date : null,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Dat lukte niet. Probeer het opnieuw.");
      return;
    }
    toast.success("Welkom bij CeritaStudio! ✨");
    await qc.invalidateQueries({ queryKey: ["me"] });
    nav({ to: "/studio", replace: true });
  }
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    nav({ to: "/", replace: true });
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <img src="/cerita-logo.webp" alt="CeritaProject" className="size-28 rounded-3xl" />
      {studioStep ? (
        <>
          <h1 className="text-2xl">Welkom bij CeritaStudio ✨</h1>
          <p className="text-sm text-muted-foreground">Waar jongeren en kansen samenkomen. Wie ben jij?</p>
          <div className="grid w-64 grid-cols-2 gap-2">
            {(
              [
                ["org", "🏢", "Organisatie"],
                ["talent", "🙋", `Jongere (${TALENT_MIN_AGE}–${TALENT_MAX_AGE})`],
              ] as const
            ).map(([id, emoji, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={studioSide === id}
                onClick={() => setStudioSide(id)}
                className={`rounded-2xl border-2 p-3 text-sm font-semibold ${studioSide === id ? "border-primary bg-primary/10" : "border-input"}`}
              >
                <span className="block text-2xl">{emoji}</span>
                {label}
              </button>
            ))}
          </div>
          {studioSide && (
            <>
              <Input
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                placeholder={studioSide === "org" ? "Naam van je organisatie" : "Je voornaam"}
                aria-label={studioSide === "org" ? "Naam van je organisatie" : "Je voornaam"}
                className="h-12 w-64 rounded-2xl"
              />
              {studioSide === "talent" && (
                <label className="block w-64 text-left text-xs text-muted-foreground">
                  Je geboortedatum (organisaties zien alleen je leeftijd)
                  <Input
                    type="date"
                    value={date}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 h-12 rounded-2xl"
                  />
                </label>
              )}
              <p className="max-w-xs text-xs text-muted-foreground">
                Met dit account zie je alleen CeritaStudio, niets van de jongeren-app. Alles wat je plaatst, bekijkt
                CeritaStudio eerst.
              </p>
              <Button
                disabled={busy || studioName.trim().length < 2 || (studioSide === "talent" && !date)}
                onClick={becomeStudio}
                className="h-12 w-64 rounded-full"
              >
                {busy ? "Bezig…" : "Verder"}
              </Button>
            </>
          )}
          <button onClick={() => setStudioStep(false)} className="text-sm text-muted-foreground underline">
            Terug
          </button>
        </>
      ) : partnerStep ? (
        <>
          <h1 className="text-2xl">Welkom, klantenzoeker 💼</h1>
          <div className="space-y-2 text-left text-sm text-muted-foreground">
            <p>
              Met dit account zie je je eigen portaal: tips om organisaties te vinden, de organisaties die je hebt
              doorgegeven, je resultaten en je vergoedingen.
            </p>
            <p>Je ziet niets van de jongeren in de app: geen groepen, chats of profielen.</p>
            <p className="rounded-2xl bg-muted p-3">
              Vul de <b>code uit je mail</b> in. Hij staat er misschien al.
            </p>
          </div>
          <Input
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value)}
            placeholder="Bijv. KZ7P-2M9Q"
            aria-label="Code uit je mail"
            autoComplete="off"
            className="h-12 w-64 rounded-2xl text-center uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal"
          />
          <Button disabled={busy || !partnerCode.trim()} onClick={becomePartner} className="h-12 w-64 rounded-full">
            {busy ? "Bezig…" : "Naar mijn portaal"}
          </Button>
          <button onClick={() => setPartnerStep(false)} className="text-sm text-muted-foreground underline">
            Terug
          </button>
        </>
      ) : teacherStep ? (
        <>
          <h1 className="text-2xl">Welkom, juf of meester 🎓</h1>
          <div className="space-y-2 text-left text-sm text-muted-foreground">
            <p>
              Met een leraar-account zie je de lessen van CeritaProject die je in de klas kunt geven: dia's met
              aantekeningen, een handleiding en werkbladen.
            </p>
            <p>
              Je ziet niets van de jongeren in de app: geen groepen, chats of profielen. Zo blijft het voor hen een
              veilige plek.
            </p>
            <p className="rounded-2xl bg-muted p-3">
              Vul de <b>schoolcode</b> in die je school van CeritaProject heeft gekregen. Heb je die niet? Vraag hem bij
              je teamleider of zorgcoördinator.
            </p>
          </div>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Bijv. KX7P-2M9Q"
            aria-label="Schoolcode"
            autoComplete="off"
            className="h-12 w-64 rounded-2xl text-center uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal"
          />
          <Button disabled={busy || !code.trim()} onClick={becomeTeacher} className="h-12 w-64 rounded-full">
            {busy ? "Bezig…" : "Naar mijn lessen"}
          </Button>
          <button onClick={() => setTeacherStep(false)} className="text-sm text-muted-foreground underline">
            Terug
          </button>
        </>
      ) : parentStep ? (
        <>
          <h1 className="text-2xl">Welkom, ouder of verzorger 💛</h1>
          <div className="space-y-2 text-left text-sm text-muted-foreground">
            <p>Je krijgt een eigen omgeving voor ouders, met elke dag:</p>
            <ul className="list-inside list-disc space-y-1">
              <li>een klein opdrachtje voor jezelf</li>
              <li>een tip om je kind te laten merken dat je er bent</li>
              <li>je eigen stemming bijhouden en rustmomenten</li>
            </ul>
            <p>
              Je ziet niets van de groepen, chats of gegevens van jongeren, ook niet van je eigen kind.
              Zo blijft het voor iedereen een veilige plek.
            </p>
            <p className="rounded-2xl bg-muted p-3">
              <b>Ben je zelf tussen de 13 en 27 jaar en ook ouder?</b> Ga dan terug en vul je geboortedatum in. Je komt
              in de groepen van je leeftijd en kunt daarna bij je profiel de ouderhoek aanzetten.
            </p>
          </div>
          <Button disabled={busy} onClick={becomeParent} className="h-12 w-64 rounded-full">
            {busy ? "Bezig…" : "Ja, ik ben ouder of verzorger"}
          </Button>
          <button onClick={() => setParentStep(false)} className="text-sm text-muted-foreground underline">
            Terug
          </button>
        </>
      ) : tooYoung ? (
        <>
          <h1 className="text-2xl">Nog even geduld 💛</h1>
          <p className="text-sm text-muted-foreground">
            CeritaProject is voor jongeren vanaf 13 jaar. Kom terug als je 13 bent!
          </p>
          <Button variant="outline" className="rounded-full" onClick={() => setTooYoung(false)}>
            Datum verbeteren
          </Button>
          <button onClick={signOut} className="text-sm text-muted-foreground underline">
            Uitloggen
          </button>
        </>
      ) : (
        <>
          <h1 className="text-2xl">Wanneer ben je jarig? 🎂</h1>
          <p className="text-sm text-muted-foreground">
            We vragen je geboortedatum zodat je in de groep komt met leeftijdsgenoten en alleen
            verhalen ziet die bij jouw leeftijd passen. Andere leden zien hem niet.
          </p>
          <Input
            type="date"
            aria-label="Geboortedatum"
            value={date}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDate(e.target.value)}
            className="h-12 w-64 rounded-2xl"
          />
          <Button disabled={!date || busy} onClick={save} className="h-12 w-64 rounded-full">
            {busy ? "Bezig…" : "Verder"}
          </Button>
          <button onClick={() => setParentStep(true)} className="text-sm font-semibold text-primary underline">
            Ik ben ouder of verzorger
          </button>
          <button onClick={() => setTeacherStep(true)} className="text-sm font-semibold text-primary underline">
            Ik ben leraar
          </button>
          <p className="max-w-xs text-xs text-muted-foreground">
            Let op: je kunt je geboortedatum daarna niet zelf meer veranderen. Klopt hij niet? Vraag
            het een beheerder.
          </p>
        </>
      )}
    </div>
  );
}

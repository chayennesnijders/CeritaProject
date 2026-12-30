import { AppLockSettings } from "@/components/AppLock";
import { useActsAsParent } from "@/lib/parent-view";
import { useActsAsTeacher } from "@/lib/teacher-view";
import { shrinkImage } from "@/lib/shrink-image";
import { normalizeUsername, usernameProblem } from "@/lib/username";
import { InstallGuide } from "@/components/InstallGuide";
import { isNativeApp } from "@/lib/install";
import { QuietHours, TextSizePicker } from "@/components/ComfortSettings";
import { MyBadges, useBadges } from "@/components/MyBadges";
import { SettingsSection } from "@/components/SettingsSection";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ageGroupFor, useMe, bandLabel } from "@/lib/auth";
import { BADGES } from "@/lib/badges";
import { QUIET_PRESETS } from "@/lib/quiet-hours";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { enablePush, pushMessage } from "@/lib/push-client";
import { sendTestPush } from "@/lib/push.functions";
import { testPushSummary } from "@/lib/test-push";
import { REMINDER_HOURS } from "@/lib/daily-reminder";
import { UserAvatar } from "@/components/UserAvatar";
import { DeleteAccount } from "@/components/DeleteAccount";
import { ContactAdminsButton } from "@/components/ContactAdminsButton";
import { LegalLinks } from "@/components/LegalPage";
import { Camera, Moon, Sun } from "lucide-react";
import { getTheme, setTheme, type Theme } from "@/lib/theme";
import { parentMayOpen } from "@/lib/parent";
import { TeacherLevelSettings } from "@/components/TeacherLevels";

export const Route = createFileRoute("/_authenticated/profiel")({
  head: () => ({
    meta: [
      { title: "Profiel — CeritaProject" },
      {
        name: "description",
        content: "Je profiel, uiterlijk en privacyinstellingen bij CeritaProject.",
      },
      { property: "og:title", content: "Profiel — CeritaProject" },
      {
        property: "og:description",
        content: "Je profiel, uiterlijk en privacyinstellingen bij CeritaProject.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

/** Quick links to the personal tools, grouped so the profile stays easy to scan. */
const SHORTCUT_GROUPS = [
  {
    title: "Voor je gevoel",
    emoji: "💗",
    tint: "bg-accent",
    items: [
      { to: "/stemming", emoji: "📅", label: "Stemming" },
      { to: "/rust", emoji: "🫧", label: "Rustmoment" },
      { to: "/dankbaar", emoji: "🫙", label: "Dankbaar potje" },
      { to: "/veiligheidsplan", emoji: "🛟", label: "Veiligheids\u00adplan" },
    ],
  },
  {
    title: "Samen",
    emoji: "🤝",
    tint: "bg-secondary",
    items: [
      { to: "/ceritabuddy", emoji: "💬", label: "Cerita\u00adBuddy" },
      { to: "/vragen", emoji: "🎓", label: "Coaches" },
      { to: "/buddy", emoji: "🤝", label: "Buddy zoeken" },
      { to: "/agenda", emoji: "🗓️", label: "Agenda" },
      { to: "/hall-of-fame", emoji: "👑", label: "Hall of Fame" },
      { to: "/schoolpakket", emoji: "🏫", label: "Op jouw school" },
    ],
  },
  {
    title: "Voor later",
    emoji: "✨",
    tint: "bg-muted",
    items: [
      { to: "/ontdekken", emoji: "⭐", label: "Bewaarde verhalen" },
      { to: "/brieven", emoji: "💌", label: "Brief aan jezelf" },
      { to: "/complimenten", emoji: "💐", label: "Compli\u00admenten" },
      { to: "/thema", emoji: "✨", label: "Thema" },
      { to: "/meldingen", emoji: "🔔", label: "Meldingen" },
    ],
  },
] as const;

function ProfilePage() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const nav = useNavigate();
  const p = me?.profile;
  const asParent = useActsAsParent();
  // Teachers only keep their name, photo and settings: no youth shortcuts, badges or birthdate.
  // Klantenzoekers keep the same short profile as teachers.
  const isStudio = !!p?.studio_role;
  const isPartner = !!p?.is_partner || isStudio;
  const isTeacher = useActsAsTeacher() && !isPartner;
  const shortProfile = isTeacher || isPartner;
  const grownUp = shortProfile || asParent;
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [username, setUsername] = useState("");
  const [theme, setThemeState] = useState<Theme>("light");
  const [open, setOpen] = useState<string | null>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [inNativeApp, setInNativeApp] = useState(false);
  useEffect(() => setInNativeApp(isNativeApp(navigator.userAgent)), []);
  const { earned } = useBadges(p?.id ?? "");

  useEffect(() => setThemeState(getTheme()), []);
  useEffect(() => {
    if (!p) return;
    setName(p.display_name);
    setBio(p.bio ?? "");
    setBirthdate(p.birthdate ?? "");
    setUsername(p.username ?? "");
  }, [p]);

  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));

  async function saveProfile() {
    if (!p) return;
    if (!p.birthdate && birthdate) {
      const g = ageGroupFor(new Date(birthdate));
      if (g === "too_young") {
        toast.error("Je moet minimaal 13 jaar zijn.");
        return;
      }
    }
    // Everyone keeps a username: it can change, but not be emptied.
    const uname = normalizeUsername(username);
    const problem = usernameProblem(uname);
    if (problem) {
      toast.error(problem);
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({
        username: uname,
        display_name: name,
        bio,
        ...(p.birthdate ? {} : { birthdate: birthdate || null }),
      })
      .eq("id", p.id);
    if (error) {
      toast.error(
        error.code === "23505" ? "Deze gebruikersnaam is al bezet." : "Opslaan lukte niet",
      );
      return;
    }
    toast.success("Opgeslagen");
    qc.invalidateQueries();
  }
  // Privacy switches save straight away.
  async function setPrivacy(patch: {
    is_private?: boolean;
    allow_messages?: boolean;
    allow_calls?: boolean;
    also_parent?: boolean;
  }) {
    if (!p) return;
    const { error } = await supabase.from("profiles").update(patch).eq("id", p.id);
    toast[error ? "error" : "success"](error ? "Opslaan lukte niet" : "Opgeslagen");
    qc.invalidateQueries();
  }
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    nav({ to: "/auth", replace: true });
  }

  if (!p) return null;
  const quiet = QUIET_PRESETS.find(
    (q) => q.start === (p.quiet_start ?? null) && q.end === (p.quiet_end ?? null),
  );

  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-soft">
        <label className="relative cursor-pointer" title="Profielfoto wijzigen">
          <UserAvatar path={p.avatar_url} name={p.display_name} size="size-16" userId={p?.id} />
          <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Camera className="size-3.5" />
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const picked = e.target.files?.[0];
              if (!picked) return;
              // A profile photo is shown small: 512 pixels is plenty.
              const f = await shrinkImage(picked, 512);
              const path = `${p.id}/${crypto.randomUUID()}.${f.name.split(".").pop() ?? "jpg"}`;
              const { error } = await supabase.storage
                .from("avatars")
                .upload(path, f, { upsert: true, contentType: f.type, cacheControl: "86400" });
              if (error) {
                toast.error("Foto uploaden lukte niet.");
                return;
              }
              const { error: uerr } = await supabase
                .from("profiles")
                .update({ avatar_url: path })
                .eq("id", p.id);
              toast[uerr ? "error" : "success"](
                uerr ? "Opslaan lukte niet" : "Profielfoto bijgewerkt",
              );
              qc.invalidateQueries();
            }}
          />
        </label>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl">{p.display_name}</h1>
          {p.username && <p className="text-sm text-muted-foreground">@{p.username}</p>}
          <p className="text-xs text-muted-foreground">
            {isStudio
              ? p.studio_role === "org"
                ? "CeritaStudio · organisatie"
                : "CeritaStudio · jongere"
              : isPartner
                ? "Klantenzoeker"
                : isTeacher
                  ? "Leraar"
                  : asParent
                    ? "Ouder of verzorger"
                    : p.birthdate
                      ? `Omgeving ${bandLabel(p.age_group)}`
                      : "Leeftijd nog niet ingevuld"}
            {me?.isAdmin ? " · Beheerder" : me?.isModerator ? " · Moderator" : ""}
          </p>
        </div>
        {!shortProfile && (
          <button
            onClick={() => {
              setOpen("badges");
              setTimeout(
                () =>
                  document
                    .getElementById("instelling-badges")
                    ?.scrollIntoView({ behavior: "smooth" }),
                50,
              );
            }}
            className="shrink-0 rounded-2xl bg-secondary px-3 py-2 text-center text-secondary-foreground"
          >
            <span className="block text-xl">🏅</span>
            <span className="block text-[11px] font-bold">
              {earned.length}/{BADGES.length}
            </span>
          </button>
        )}
      </div>

      {me?.isAmbassador && (
        <Link
          to="/ambassadeur"
          className="flex items-center gap-3 rounded-3xl bg-primary p-4 text-primary-foreground shadow-soft transition-transform active:scale-95"
        >
          <span className="text-3xl">💖</span>
          <span className="flex-1">
            <span className="block font-semibold">Ambassadeursportaal</span>
            <span className="block text-xs opacity-90">
              Jouw link, punten, opdrachten en beloningen
            </span>
          </span>
          <span className="text-xl">→</span>
        </Link>
      )}

      {!shortProfile && (
        <section className="space-y-3">
          <h2 className="text-lg">Voor jou</h2>
          {SHORTCUT_GROUPS.map((g) => ({
            ...g,
            items: g.items.filter((s) => !asParent || parentMayOpen(s.to)),
          }))
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <div key={g.title} className={`rounded-3xl p-3 ${g.tint}`}>
                <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-foreground/70">
                  {g.emoji} {g.title}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {g.items.map((s) => (
                    <Link
                      key={s.to}
                      to={s.to}
                      search={s.to === "/ontdekken" ? { bewaard: true } : {}}
                      className="group flex flex-col items-center gap-1 rounded-2xl bg-card px-1 py-2.5 text-center shadow-soft transition-transform active:scale-90"
                    >
                      <span className="text-2xl transition-transform group-hover:-rotate-6 group-hover:scale-110">
                        {s.emoji}
                      </span>
                      <span className="text-[10px] font-semibold leading-tight">{s.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-lg">Instellingen</h2>
        <SettingsSection
          id="profiel"
          emoji="👤"
          title="Mijn profiel"
          summary="Naam, gebruikersnaam, over mij"
          open={open === "profiel"}
          onToggle={toggle}
        >
          <div>
            <Label>Naam</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 rounded-2xl"
            />
          </div>
          <div>
            <Label>Gebruikersnaam (verplicht)</Label>
            <div className="mt-1 flex items-center rounded-2xl border border-input bg-background px-3">
              <span className="text-muted-foreground">@</span>
              <input
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))
                }
                maxLength={20}
                placeholder="jouwnaam"
                className="h-10 flex-1 bg-transparent px-1 outline-none"
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Je naam mag iedereen hebben, je @gebruikersnaam is alleen van jou. Daarmee vinden
              anderen je als buddy of in een chat.
            </p>
          </div>
          <div>
            <Label>Over mij</Label>
            <Textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={300}
              className="mt-1 rounded-2xl"
            />
          </div>
          {!shortProfile && (
            <div>
              <Label>Geboortedatum</Label>
              <Input
                type="date"
                value={birthdate}
                disabled={!!p.birthdate}
                onChange={(e) => setBirthdate(e.target.value)}
                className="mt-1 rounded-2xl"
              />
              {p.birthdate && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Alleen een beheerder kan dit wijzigen.
                </p>
              )}
            </div>
          )}
          <Button onClick={saveProfile} className="w-full rounded-full">
            Opslaan
          </Button>
          {!asParent && !shortProfile && (
            <div className="flex items-start justify-between gap-3 rounded-2xl bg-muted p-3">
              <div>
                <p className="text-sm font-semibold">👶 Ik ben zelf ook ouder</p>
                <p className="text-xs text-muted-foreground">
                  Je blijft gewoon in je groepen. Je krijgt er een ouderhoek bij, met elke dag een
                  tip voor jou en je kind. Niemand anders ziet dat je dit aanzet.
                </p>
              </div>
              <Switch
                checked={p.also_parent}
                onCheckedChange={(v) => setPrivacy({ also_parent: v })}
              />
            </div>
          )}
        </SettingsSection>

        {!shortProfile && (
          <SettingsSection
            id="badges"
            emoji="🏅"
            title="Mijn badges"
            summary={`${earned.length} van de ${BADGES.length} gehaald`}
            open={open === "badges"}
            onToggle={toggle}
          >
            <MyBadges uid={p.id} />
          </SettingsSection>
        )}

        {isTeacher && me?.user.id && (
          <SettingsSection
            id="groepen"
            emoji="🏫"
            title="Mijn groep(en)"
            summary="Voor welke groep je lesgeeft"
            open={open === "groepen"}
            onToggle={toggle}
          >
            <TeacherLevelSettings uid={me.user.id} />
          </SettingsSection>
        )}

        <SettingsSection
          id="meldingen"
          emoji="🔔"
          title="Meldingen"
          summary={
            quiet && quiet.start !== null
              ? `Stille uren ${quiet.label}`
              : "Pushmeldingen en stille uren"
          }
          open={open === "meldingen"}
          onToggle={toggle}
        >
          <div className="space-y-2">
            <p className="text-sm font-semibold">📲 Pushmeldingen</p>
            <p className="text-xs text-muted-foreground">
              Krijg een melding op dit apparaat bij nieuwe berichten, complimenten en herinneringen.
            </p>
            <Button
              variant="outline"
              className="w-full rounded-full"
              onClick={async () => {
                try {
                  const r = await enablePush(p.id);
                  (r === "registered" ? toast.success : toast)(pushMessage(r));
                } catch {
                  toast.error("Meldingen aanzetten lukte niet.");
                }
              }}
            >
              Pushmeldingen aanzetten
            </Button>
            <Button
              variant="ghost"
              className="w-full rounded-full text-xs"
              onClick={async () => {
                try {
                  const r = await sendTestPush();
                  toast(testPushSummary(r), { duration: 12000 });
                } catch {
                  toast.error("De testmelding versturen lukte niet.");
                }
              }}
            >
              🔔 Stuur mij een testmelding
            </Button>
          </div>
          <div className="flex items-start justify-between gap-3 rounded-2xl bg-muted p-3">
            <div>
              <p className="text-sm font-semibold">🐰 Dagelijks seintje voor je diertje</p>
              <p className="text-xs text-muted-foreground">
                Alleen als je je diertje of dagboek die dag nog niet hebt gezien. Je stille uren
                gaan voor.
              </p>
              {p.daily_reminder && (
                <select
                  id="profiel-herinnering-uur"
                  value={p.reminder_hour ?? 19}
                  onChange={async (e) => {
                    const { error } = await supabase
                      .from("profiles")
                      .update({ reminder_hour: Number(e.target.value) })
                      .eq("id", p.id);
                    toast[error ? "error" : "success"](error ? "Opslaan lukte niet" : "Opgeslagen");
                    qc.invalidateQueries({ queryKey: ["me"] });
                  }}
                  className="mt-2 rounded-full border bg-background px-3 py-1 text-xs font-semibold"
                  aria-label="Tijd van het seintje"
                >
                  {REMINDER_HOURS.map((h) => (
                    <option key={h} value={h}>
                      om {h}:00
                    </option>
                  ))}
                </select>
              )}
            </div>
            <Switch
              checked={!!p.daily_reminder}
              onCheckedChange={async (v) => {
                const { error } = await supabase
                  .from("profiles")
                  .update({ daily_reminder: v })
                  .eq("id", p.id);
                toast[error ? "error" : "success"](
                  error ? "Opslaan lukte niet" : v ? "Seintje staat aan 🐰" : "Seintje staat uit",
                );
                qc.invalidateQueries({ queryKey: ["me"] });
              }}
              aria-label="Dagelijks seintje voor je diertje"
            />
          </div>
          {!inNativeApp && (
            <Button
              variant="ghost"
              className="w-full rounded-full text-sm"
              onClick={() => setInstallOpen(true)}
            >
              📲 Download de app (zelfde account)
            </Button>
          )}
          <Button
            variant="ghost"
            className="w-full rounded-full text-sm"
            onClick={() => {
              void nav({ to: "/home" });
              setTimeout(() => window.dispatchEvent(new Event("cerita-rondleiding")), 400);
            }}
          >
            🧭 Rondleiding opnieuw bekijken
          </Button>
          <InstallGuide open={installOpen} onOpenChange={setInstallOpen} />
          <QuietHours
            uid={p.id}
            quietStart={p.quiet_start ?? null}
            quietEnd={p.quiet_end ?? null}
          />
        </SettingsSection>

        <SettingsSection
          id="uiterlijk"
          emoji="🎨"
          title="Uiterlijk"
          summary={`${theme === "dark" ? "Donker" : "Licht"} scherm · lettergrootte`}
          open={open === "uiterlijk"}
          onToggle={toggle}
        >
          <div className="space-y-2">
            <p className="text-sm font-semibold">🌗 Licht of donker</p>
            <div className="grid grid-cols-2 gap-2">
              {(["light", "dark"] as Theme[]).map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTheme(t);
                    setThemeState(t);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-semibold transition-colors ${theme === t ? "border-primary bg-primary text-primary-foreground" : "border-input text-muted-foreground"}`}
                >
                  {t === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                  {t === "light" ? "Licht" : "Donker"}
                </button>
              ))}
            </div>
          </div>
          <TextSizePicker />
          <p className="text-xs text-muted-foreground">
            Deze keuzes gelden alleen voor dit apparaat.
          </p>
        </SettingsSection>

        <SettingsSection
          id="privacy"
          emoji="🔒"
          title={grownUp ? "Slot op de app" : "Privacy en veiligheid"}
          summary={
            grownUp
              ? "Een code, zodat alleen jij je dagboek ziet"
              : "Wie je mag berichten en bellen, slot op de app"
          }
          open={open === "privacy"}
          onToggle={toggle}
        >
          {/* Parents and teachers have no chats, calls or stories: only the app lock applies to them. */}
          {!grownUp && (
            <>
              <label className="flex items-center justify-between gap-4 text-sm">
                Privéprofiel (alleen volgers zien je verhalen)
                <Switch
                  checked={p.is_private}
                  onCheckedChange={(v) => setPrivacy({ is_private: v })}
                />
              </label>
              <label className="flex items-center justify-between gap-4 text-sm">
                Berichten van connecties toestaan
                <Switch
                  checked={p.allow_messages}
                  onCheckedChange={(v) => setPrivacy({ allow_messages: v })}
                />
              </label>
              <label className="flex items-center justify-between gap-4 text-sm">
                Bellen en videobellen toestaan (alleen in geaccepteerde chats)
                <Switch
                  checked={p.allow_calls}
                  onCheckedChange={(v) => setPrivacy({ allow_calls: v })}
                />
              </label>
            </>
          )}
          <div className={grownUp ? "" : "border-t border-border/40 pt-4"}>
            {!grownUp && <p className="mb-2 text-sm font-semibold">🔐 Slot op de app</p>}
            <AppLockSettings bare />
          </div>
        </SettingsSection>

        <SettingsSection
          id="hulp"
          emoji="💬"
          title="Hulp en contact"
          summary="Bericht aan de beheerders, hulplijnen, regels"
          open={open === "hulp"}
          onToggle={toggle}
        >
          <ContactAdminsButton uid={p.id} />
          <Link to="/hulp" className="block rounded-2xl bg-muted p-3 text-sm font-semibold">
            🆘 Hulplijnen: wie kun je bellen?
          </Link>
          <LegalLinks className="text-muted-foreground" />
        </SettingsSection>

        <SettingsSection
          id="account"
          emoji="🚪"
          title="Account"
          summary="Wachtwoord wijzigen, uitloggen of je account verwijderen"
          open={open === "account"}
          onToggle={toggle}
        >
          <Button asChild variant="outline" className="h-12 w-full rounded-full">
            <Link to="/reset-password">🔑 Wachtwoord wijzigen</Link>
          </Button>
          <Button onClick={signOut} variant="outline" className="h-12 w-full rounded-full">
            Uitloggen
          </Button>
          <DeleteAccount />
        </SettingsSection>
      </section>
    </div>
  );
}

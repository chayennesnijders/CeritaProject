import { deviceKind } from "@/lib/install";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useNowPlaying } from "@/lib/now-playing";
import { NowPlayingBar } from "@/components/NowPlayingBar";
import { WeeklyRulesPopup } from "@/components/WeeklyRulesPopup";
import { useEffect } from "react";
import { ACTIVE_KEY, REF_KEY, storedSource } from "@/lib/referral";
import { challengeDay } from "@/lib/challenges";
import { CallProvider } from "@/components/CallProvider";
import { BirthdayPopup } from "@/components/BirthdayPopup";
import { AppLock } from "@/components/AppLock";
import { WelcomeTour } from "@/components/WelcomeTour";
import { AppStoreNotice, AppleStoreGate, HomeScreenCard } from "@/components/InstallGuide";
import { NewStoryPopup } from "@/components/NewStoryPopup";
import { CareReminderPopup } from "@/components/CareReminderPopup";
import { SafeOnlinePopup } from "@/components/SafeOnlinePopup";
import { SurveyPopup } from "@/components/SurveyPopup";
import { PushNudge } from "@/components/PushAsk";
import { enablePush, pushAllowed } from "@/lib/push-client";
import { BirthdateGate } from "@/components/BirthdateGate";
import { InboxBell, PetLink, ShopLink, StreakChip, WorkMenu } from "@/components/HeaderStats";
import { CareHelpDialog } from "@/components/CareHelpDialog";
import { toast } from "sonner";
import { listenForeground } from "@/lib/push-client";
import { TeacherLevelDialog } from "@/components/TeacherLevels";
import {
  Home,
  Users,
  Compass,
  MessageCircle,
  User,
  CalendarHeart,
  Wind,
  BookOpen,
  Briefcase,
  Sparkles,
  MessagesSquare,
} from "lucide-react";
import { parentMayOpen } from "@/lib/parent";
import { teacherMayOpen } from "@/lib/teacher";
import { partnerMayOpen } from "@/lib/partner";
import { studioMayOpen } from "@/lib/studio";
import { useMe, ageGroupFor } from "@/lib/auth";
import { useUnreadCounts, badgeLabel } from "@/lib/unread";
import { useAdminNews } from "@/lib/use-admin-news";
import { setParentView, useActsAsParent, useParentView } from "@/lib/parent-view";
import { setTeacherView, useActsAsTeacher, useTeacherView } from "@/lib/teacher-view";
import { supabase } from "@/integrations/supabase/client";
import { LIVE_PING_MS, LIVE_SESSION_KEY } from "@/lib/village";
import { watchStuckBody } from "@/lib/unstick";

const tabs = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/community", label: "Community", icon: Users },
  { to: "/ontdekken", label: "Ontdekken", icon: Compass },
  { to: "/berichten", label: "Berichten", icon: MessageCircle },
  { to: "/profiel", label: "Profiel", icon: User },
] as const;

/** Parents and carers get their own, smaller menu: no groups, stories or messages. */
const parentTabs = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/stemming", label: "Stemming", icon: CalendarHeart },
  { to: "/forum", label: "Forum", icon: MessagesSquare },
  { to: "/rust", label: "Rust", icon: Wind },
  { to: "/profiel", label: "Profiel", icon: User },
] as const;

/** Klantenzoekers only have their portal and their profile. */
const partnerTabs = [
  { to: "/klantenzoeken", label: "Portaal", icon: Briefcase },
  { to: "/profiel", label: "Profiel", icon: User },
] as const;

/** CeritaStudio accounts (organisations and young people 18+) only have their studio portal. */
const studioTabs = [
  { to: "/studio", label: "CeritaStudio", icon: Sparkles },
  { to: "/profiel", label: "Profiel", icon: User },
] as const;

/** Teachers only have their lessons and their profile. */
const teacherTabs = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/mijn-lessen", label: "Lessen", icon: BookOpen },
  { to: "/profiel", label: "Profiel", icon: User },
] as const;

export function AppShell() {
  const { data: me } = useMe();
  const unread = useUnreadCounts();
  const news = useAdminNews(me?.isAdmin ? me.user.id : undefined);
  const navigate = useNavigate();
  // Room for the music bar above the menu while something plays.
  const playing = !!useNowPlaying();
  // If a pop-up ever vanishes while open, the app must not stay untappable.
  useEffect(() => watchStuckBody(), []);
  // While the app is open and visible: "I'm here" for the live figures in Ceritadorp (Beheer).
  // Only a random id per session and the kind of account are kept; admins are skipped.
  useEffect(() => {
    if (!me?.user.id || me.isAdmin) return;
    let session: string;
    try {
      session = sessionStorage.getItem(LIVE_SESSION_KEY) ?? crypto.randomUUID();
      sessionStorage.setItem(LIVE_SESSION_KEY, session);
    } catch {
      session = crypto.randomUUID();
    }
    const ping = () => {
      if (document.visibilityState === "visible")
        void supabase.rpc("i_am_live" as never, { _session: session } as never);
    };
    ping();
    const timer = window.setInterval(ping, LIVE_PING_MS);
    document.addEventListener("visibilitychange", ping);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [me?.user.id, me?.isAdmin]);
  // Once a day: note that this member opened the app (only the date), and claim an ambassador's link once.
  useEffect(() => {
    if (!me?.user.id) return;
    const today = challengeDay();
    try {
      if (localStorage.getItem(ACTIVE_KEY) !== `${me.user.id}:${today}`) {
        void supabase.rpc("mark_active").then(({ error }) => {
          if (!error) localStorage.setItem(ACTIVE_KEY, `${me.user.id}:${today}`);
        });
      }
      // Only the kind of device (iPhone/Android/computer and app or browser), for Beheer.
      const standalone =
        window.matchMedia?.("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      const kind = deviceKind(navigator.userAgent, navigator.maxTouchPoints ?? 0, standalone);
      const platformKey = `${me.user.id}:${today}:${kind}`;
      if (localStorage.getItem("cerita-platform") !== platformKey) {
        void supabase
          .rpc("set_platform" as never, { _platform: kind } as never)
          .then(({ error }) => {
            if (!error) localStorage.setItem("cerita-platform", platformKey);
          });
      }
      // Notifications allowed earlier but the device address got lost or expired: save it again,
      // quietly, once a day. Never asks anything (only when permission is already given).
      const pushKey = `${me.user.id}:${today}`;
      if (localStorage.getItem("cerita-push-refresh") !== pushKey) {
        void pushAllowed().then(async (ok) => {
          if (!ok) return;
          const r = await enablePush(me.user.id).catch(() => null);
          if (r === "registered") localStorage.setItem("cerita-push-refresh", pushKey);
        });
      }
      const source = storedSource(localStorage.getItem(REF_KEY));
      if (source) {
        void supabase.rpc("claim_referral", { _source: source }).then(({ error }) => {
          if (!error) localStorage.removeItem(REF_KEY);
        });
      }
    } catch {
      /* no storage: skip */
    }
  }, [me?.user.id]);
  // Each page fades in softly (opacity only, so fixed bars inside a page stay put).
  const page = useRouterState({ select: (st) => st.location.pathname });
  // Meldingen die binnenkomen terwijl de app open is, tonen we als pop-up bovenin.
  useEffect(() => {
    let stop: () => void = () => {};
    listenForeground((p) => {
      if (p.link && window.location.pathname === p.link) return;
      if (p.title.includes("Inkomend")) return; // het belscherm verschijnt al vanzelf // je zit al in dit gesprek
      toast(p.title, {
        description: p.body,
        action: p.link ? { label: "Openen", onClick: () => navigate({ to: p.link! }) } : undefined,
      });
    })
      .then((fn) => {
        stop = fn;
      })
      .catch(() => {});
    return () => stop();
  }, [navigate]);
  // Leden vanaf 28 zien de community niet meer; de rest van de app blijft beschikbaar.
  const band = me?.profile?.birthdate ? ageGroupFor(new Date(me.profile.birthdate)) : null;
  // 28+ has no community; coaches of any age keep Berichten for their chats with members.
  // Klantenzoekers (profiles.is_partner) only see their own portal, never the young people's app.
  // CeritaStudio accounts (profiles.studio_role) work like klantenzoekers: their own portal only.
  const isStudio = !!me?.profile?.studio_role;
  const isPartner = !!me?.profile?.is_partner || isStudio;
  const isTeacher = useActsAsTeacher() && !isPartner;
  const teacherView = useTeacherView();
  const isParent = useActsAsParent() && !isTeacher && !isPartner;
  // Teachers, parents and klantenzoekers share the quiet header: no inbox, shop or welcome tour.
  const isGrownUp = isParent || isTeacher || isPartner;
  const parentView = useParentView();
  const visibleTabs = isStudio
    ? studioTabs
    : isPartner
      ? partnerTabs
      : isTeacher
        ? teacherTabs
        : isParent
          ? parentTabs
          : tabs.filter((t) => {
              if (band !== "no_community") return true;
              if (t.to === "/community") return !!me?.inAllGroups;
              if (t.to === "/berichten") return !!me?.isCoach;
              return true;
            });
  return (
    <AppLock>
      <BirthdateGate>
        <CallProvider>
          <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background">
            <BirthdayPopup />
            <CareHelpDialog />
            {!isGrownUp && <WelcomeTour />}
            {!isGrownUp && <WeeklyRulesPopup uid={me?.user.id} />}
            <header className="sticky top-0 z-20 flex print:hidden items-center justify-between gap-2 rounded-b-3xl bg-ink pb-2 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pl-3 pr-4 text-ink-foreground">
              <Link
                to="/home"
                aria-label="Cerita Project"
                className="flex min-w-0 items-center gap-2"
              >
                <img
                  src="/cerita-beer.png"
                  alt=""
                  className="size-11 shrink-0 rounded-full bg-[#faf3ea] object-cover"
                />
                {/* On a phone the bear logo alone; the name only where it fits without being cut off. */}
                <span className="hidden min-w-0 leading-tight min-[440px]:block">
                  <span className="block truncate font-display text-base">
                    {isStudio ? "CeritaStudio" : "CeritaProject"}
                  </span>
                  <span className="block truncate text-[10px] opacity-70">
                    {isStudio ? "Waar jongeren en kansen samenkomen" : "Jouw verhaal mag er zijn"}
                  </span>
                </span>
              </Link>
              <div className="flex shrink-0 items-center gap-1.5">
                {/* Parents also have a diary and a pet (their own, private), so they keep the streak and the paw. */}
                {!isTeacher && !isPartner && <StreakChip uid={me?.user.id} />}
                {!isGrownUp && <InboxBell />}
                {!isTeacher && !isPartner && <PetLink uid={me?.user.id} />}
                {!isGrownUp && <ShopLink />}
                <WorkMenu
                  uid={me?.user.id}
                  isAdmin={!!me?.isStaff}
                  adminCount={unread.reports + (me?.isAdmin ? news.unread : 0)}
                />
              </div>
            </header>
            {teacherView && (
              <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top,0px))] z-20 mx-3 mt-2 flex items-center gap-2 rounded-2xl bg-[#fff4d6] px-3 py-2 text-xs text-[#5c4300] shadow-soft print:hidden">
                <span className="flex-1">
                  🎓 <b>Je bekijkt de app als leraar.</b> Je ziet alle lessen als voorbeeld, met je
                  eigen account.
                </span>
                <button
                  onClick={() => {
                    setTeacherView(false);
                    void navigate({ to: "/beheer" });
                  }}
                  className="shrink-0 rounded-full bg-[#5c4300] px-3 py-1 font-semibold text-white"
                >
                  Stoppen
                </button>
              </div>
            )}
            {parentView && !teacherView && (
              <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top,0px))] z-20 mx-3 mt-2 flex items-center gap-2 rounded-2xl bg-[#fff4d6] px-3 py-2 text-xs text-[#5c4300] shadow-soft print:hidden">
                <span className="flex-1">
                  👪 <b>Je bekijkt de app als ouder.</b> Alles werkt echt, met jouw eigen account.
                </span>
                <button
                  onClick={() => {
                    setParentView(false);
                    void navigate({ to: "/beheer" });
                  }}
                  className="shrink-0 rounded-full bg-[#5c4300] px-3 py-1 font-semibold text-white"
                >
                  Stoppen
                </button>
              </div>
            )}
            <NowPlayingBar />
            {/* Room under every page for the menu bar plus the iPhone home bar, so the last block never hides behind it. */}
            <main
              className={`flex-1 px-5 ${playing ? "pb-[calc(18rem+env(safe-area-inset-bottom,0px))]" : "pb-[calc(9rem+env(safe-area-inset-bottom,0px))]"}`}
            >
              {me && <AppleStoreGate isAdmin={me.isAdmin} />}
              <HomeScreenCard />
              <AppStoreNotice />
              {!isGrownUp && !isStudio && <NewStoryPopup />}
              {!isGrownUp && !isStudio && <CareReminderPopup />}
              {!isGrownUp && !isStudio && !me?.isCoach && <SafeOnlinePopup />}
              {!isStudio && !isPartner && <SurveyPopup />}
              <PushNudge />
              <div
                key={page}
                className="animate-in fade-in duration-300 motion-reduce:animate-none"
              >
                {(isStudio && !studioMayOpen(page)) ||
                (isPartner && !isStudio && !partnerMayOpen(page)) ||
                (isTeacher && !teacherMayOpen(page)) ||
                (isParent && !parentMayOpen(page)) ? (
                  <ForYoungPeople />
                ) : (
                  <Outlet />
                )}
              </div>
              {isTeacher && me?.user.id && <TeacherLevelDialog uid={me.user.id} />}
            </main>
            <nav className="fixed inset-x-0 bottom-0 z-30 print:hidden mx-auto max-w-md px-3 pb-[max(calc(env(safe-area-inset-bottom,0px)-0.75rem),0.75rem)]">
              <div className="flex justify-around rounded-3xl border-2 border-secondary bg-ink px-2 py-2 text-ink-foreground shadow-soft">
                {visibleTabs.map(({ to, label, icon: Icon }) => {
                  const n =
                    to === "/berichten"
                      ? unread.dmTotal + unread.requests
                      : to === "/community"
                        ? unread.groupTotal
                        : 0;
                  return (
                    <Link
                      key={to}
                      data-tour={to.slice(1)}
                      to={to}
                      className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] opacity-70"
                      activeProps={{
                        className: "bg-secondary text-secondary-foreground opacity-100",
                      }}
                    >
                      <span className="relative">
                        <Icon className="size-5" />
                        <TabBadge n={n} />
                      </span>
                      {label}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </div>
        </CallProvider>
      </BirthdateGate>
    </AppLock>
  );
}

/** What a parent sees on a page that is only for young people. */
function ForYoungPeople() {
  return (
    <div className="mt-6 space-y-3 rounded-3xl bg-card p-6 text-center shadow-soft">
      <p className="text-3xl">🔒</p>
      <h1 className="text-xl">Dit deel is voor jongeren</h1>
      <p className="text-sm text-muted-foreground">
        Groepen, chats en verhalen zijn alleen voor jongeren, zodat het voor hen een veilige plek
        blijft. Op je startscherm vind je alles wat voor jou klaarstaat.
      </p>
      <Link
        to="/home"
        className="inline-block rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
      >
        Naar mijn startscherm
      </Link>
    </div>
  );
}

/** Roze plantje met een aantal, bijvoorbeeld ongelezen berichten. */
export function TabBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-ink bg-accent px-1 text-[10px] font-bold leading-none text-accent-foreground">
      {badgeLabel(n)}
    </span>
  );
}

export function SoonCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-4 rounded-3xl border border-dashed border-primary/30 bg-card p-6 text-center">
      <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
        Binnenkort
      </span>
      <h2 className="mt-3 text-2xl text-primary">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

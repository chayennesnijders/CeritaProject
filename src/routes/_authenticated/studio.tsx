import { createFileRoute } from "@tanstack/react-router";
import { useMe } from "@/lib/auth";
import { StudioOrg } from "@/components/StudioOrg";
import { StudioTalent } from "@/components/StudioTalent";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({ meta: [{ title: "CeritaStudio — waar jongeren en kansen samenkomen" }] }),
  component: StudioPortal,
});

/** The CeritaStudio portal: the organisation side or the young person's side (update-93). */
function StudioPortal() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const role = me?.profile?.studio_role;
  if (!uid) return <p className="pt-6 text-sm text-muted-foreground">Laden…</p>;
  if (role === "org") return <div className="pt-2"><StudioOrg uid={uid} /></div>;
  if (role === "talent") return <div className="pt-2"><StudioTalent uid={uid} /></div>;
  return (
    <div className="mt-6 space-y-2 rounded-3xl bg-card p-6 text-center shadow-soft">
      <p className="text-3xl">✨</p>
      <h1 className="text-xl">{me?.isAdmin ? "CeritaStudio beheren" : "Je hebt geen CeritaStudio-account"}</h1>
      <p className="text-sm text-muted-foreground">
        {me?.isAdmin
          ? "Organisaties, jongeren, opdrachten en matches controleer je in het beheer van CeritaStudio."
          : "Maak een apart account aan via app.ceritaproject.nl/studio-aanmelden, als organisatie of als jongere van 18 tot en met 27."}
      </p>
      {me?.isAdmin && (
        <a href="/studio-beheer" className="inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
          ✨ Naar CeritaStudio-beheer
        </a>
      )}
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const [{ data: profile }, { data: roles }, { data: coach }, { data: amb }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", u.user.id),
        supabase.from("coaches").select("*").eq("user_id", u.user.id).maybeSingle(),
        supabase.from("ambassadors").select("active").eq("user_id", u.user.id).maybeSingle(),
      ]);
      return {
        user: u.user,
        profile,
        isAdmin: !!roles?.some((r) => r.role === "admin"),
        isOwner: !!roles?.some((r) => r.role === "owner"),
        // Moderators help with the Inbox and member messages only (Beheer → Inbox / Berichten).
        isModerator: !!roles?.some((r) => r.role === "moderator"),
        isStaff: !!roles?.some((r) => ["admin", "owner", "moderator"].includes(r.role)),
        // Coaches may chat with every age band, also when they are older than 27.
        isCoach: !!coach?.active,
        // A coach an admin put in every group, of every age band (update-126).
        inAllGroups:
          !!coach?.active && !!(coach as { in_all_groups?: boolean } | null)?.in_all_groups,
        // Cerita Ambassadors (18+, added in Beheer) get their own portal at /ambassadeur.
        isAmbassador: !!amb?.active,
      };
    },
  });
}

/** 13–15 = junior, 16–25 = senior, 26–27 = adult (elk een eigen community), 28+ = app zonder community, <13 niet toegestaan */
export function ageGroupFor(birthdate: Date, today = new Date()): "junior" | "senior" | "adult" | "no_community" | "too_young" {
  let age = today.getFullYear() - birthdate.getFullYear();
  const m = today.getMonth() - birthdate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthdate.getDate())) age--;
  if (age < 13) return "too_young";
  if (age <= 15) return "junior";
  if (age <= 25) return "senior";
  if (age <= 27) return "adult";
  return "no_community";
}

export const bandLabel = (g: string) => (g === "junior" ? "13–15" : g === "senior" ? "16–25" : "26–27");

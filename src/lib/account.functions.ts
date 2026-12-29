import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canAdminDelete } from "@/lib/account-delete";

// Buckets where a member's own files live under "<user id>/…".
const OWN_FILE_BUCKETS = [
  "avatars",
  "diary-photos",
  "diary-audio",
  "chat-audio",
  "chat-files",
  "theme-entries",
  "ambassador-photos",
];

/** Deletes the signed-in member's account: their files, push tokens and the auth user (the rest cascades). */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isOwner } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "owner",
    });
    if (isOwner) throw new Error("De eigenaar kan het account niet zelf verwijderen.");
    await removeAccount(context.userId);
    return { ok: true };
  });

/** Files, push tokens and the auth user of one account; the rest cascades from auth.users. */
async function removeAccount(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Storage has no "delete folder", so walk the member's folder and remove every file.
  async function filesUnder(bucket: string, prefix: string): Promise<string[]> {
    const { data } = await supabaseAdmin.storage.from(bucket).list(prefix, { limit: 1000 });
    const out: string[] = [];
    for (const item of data ?? []) {
      const path = `${prefix}/${item.name}`;
      if (item.id) out.push(path);
      else out.push(...(await filesUnder(bucket, path)));
    }
    return out;
  }
  for (const bucket of OWN_FILE_BUCKETS) {
    const paths = await filesUnder(bucket, userId);
    if (paths.length) await supabaseAdmin.storage.from(bucket).remove(paths);
  }
  await supabaseAdmin.from("push_tokens").delete().eq("user_id", userId);
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) throw new Error("Account verwijderen lukte niet. Probeer het later opnieuw.");
}

/**
 * Beheer → member card → "Account verwijderen": an admin removes someone else's account, for
 * example a second account with a wrong birthdate. Never their own account, never staff (owner,
 * admins, moderators) and never a coach; the server checks it all again.
 */
export const adminDeleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [roles, coach] = await Promise.all([
      supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId),
      supabaseAdmin.from("coaches").select("active").eq("user_id", data.userId).maybeSingle(),
    ]);
    const problem = canAdminDelete({
      self: context.userId,
      target: data.userId,
      roles: (roles.data ?? []).map((r) => r.role as string),
      coach: !!coach.data,
    });
    if (problem) throw new Error(problem);
    await removeAccount(data.userId);
    return { ok: true };
  });

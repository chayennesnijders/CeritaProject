import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { spotFromHeaders } from "@/lib/geo";

function requestSpot() {
  const headers = getRequest()?.headers;
  return headers ? spotFromHeaders((n) => headers.get(n)) : null;
}

// "I'm in the app": a rough spot for the live dots on the globe in Beheer (update-114).
// Only the random session id goes with it; the account is used once, to count a new sign-up.
export const geoLivePing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ session: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const spot = requestSpot();
    if (!spot) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "geo_record" as never,
      {
        _session: data.session,
        _user: context.userId,
        _country: spot.country,
        _region: spot.region,
        _lat: spot.lat,
        _lng: spot.lng,
      } as never,
    );
    return { ok: !error };
  });

// Right after someone joined the waiting list: one count on the globe (only for a new row).
export const geoWaitlistSignup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ email: z.string().email().max(254) }).parse(d))
  .handler(async ({ data }) => {
    const spot = requestSpot();
    if (!spot) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "geo_record_waitlist" as never,
      {
        _email: data.email,
        _country: spot.country,
        _region: spot.region,
        _lat: spot.lat,
        _lng: spot.lng,
      } as never,
    );
    return { ok: !error };
  });

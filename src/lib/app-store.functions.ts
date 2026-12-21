import { createServerFn } from "@tanstack/react-start";
import { APP_STORE_LOOKUP, appStoreLiveFrom } from "@/lib/site";

// Public, no account: asks Apple whether the iPhone app is public in the App Store yet.
// Once it is, it stays so; until then the answer is remembered for 10 minutes per server.
let cache: { live: boolean; at: number } | null = null;
const TEN_MINUTES = 10 * 60 * 1000;

export const appStoreStatus = createServerFn({ method: "GET" }).handler(async () => {
  if (cache && (cache.live || Date.now() - cache.at < TEN_MINUTES)) return { live: cache.live };
  try {
    const res = await fetch(APP_STORE_LOOKUP, { signal: AbortSignal.timeout(4000) });
    const live = res.ok && appStoreLiveFrom(await res.json());
    cache = { live, at: Date.now() };
    return { live };
  } catch {
    // Apple not reachable: keep the last answer, or "not yet" (iPhones then see the home-screen steps).
    return { live: cache?.live ?? false };
  }
});

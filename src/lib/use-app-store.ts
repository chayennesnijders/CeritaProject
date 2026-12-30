import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { appStoreStatus } from "@/lib/app-store.functions";
import { APP_STORE_LIVE } from "@/lib/site";

/** Is the iPhone app public in the App Store? Always true once APP_STORE_LIVE is on. */
export function useAppStoreLive() {
  const status = useServerFn(appStoreStatus);
  const { data } = useQuery({
    queryKey: ["app-store-live"],
    queryFn: () => status(),
    staleTime: 60 * 60 * 1000,
    retry: false,
    enabled: !APP_STORE_LIVE,
  });
  return APP_STORE_LIVE || (data?.live ?? false);
}

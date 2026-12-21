import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { appStoreStatus } from "@/lib/app-store.functions";

/** Is the iPhone app public in the App Store? false while loading or when Apple can't be reached. */
export function useAppStoreLive() {
  const status = useServerFn(appStoreStatus);
  const { data } = useQuery({
    queryKey: ["app-store-live"],
    queryFn: () => status(),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  return data?.live ?? false;
}

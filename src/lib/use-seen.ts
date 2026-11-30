import { useCallback, useEffect, useState } from "react";
import { markSeen, readSeen, SEEN_EVENT } from "@/lib/notice-seen";

/** The notices this member put away on this device, kept in step across the app. */
export function useSeen(uid: string | undefined) {
  const [seen, setSeen] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!uid) return;
    const load = () => setSeen(readSeen(uid));
    load();
    window.addEventListener(SEEN_EVENT, load);
    return () => window.removeEventListener(SEEN_EVENT, load);
  }, [uid]);
  const dismiss = useCallback((key: string) => uid && setSeen(markSeen(uid, key)), [uid]);
  return { seen, dismiss };
}

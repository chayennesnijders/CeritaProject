import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DEVICE_LABEL, type DeviceKind } from "@/lib/install";

type Row = { id: string; name: string | null; platform: DeviceKind; at: string };

/** Beheer → Start: who uses Android and who an iPhone (admin_platforms, update-105). Only the device kind. */
export function AdminDevices() {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"alle" | "iphone" | "android" | "computer">("alle");
  const { data, isError } = useQuery({
    queryKey: ["admin-platforms"],
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_platforms" as never);
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
  });
  if (isError)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        📱 Wil je zien wie Android en wie iPhone gebruikt? Plak update-105 in Supabase → SQL Editor
        en klik Run.
      </p>
    );
  if (!data) return null;
  const group = (p: DeviceKind) =>
    p.startsWith("iphone") ? "iphone" : p.startsWith("android") ? "android" : "computer";
  const count = (g: string) => data.filter((r) => group(r.platform) === g).length;
  const kinds = (Object.keys(DEVICE_LABEL) as DeviceKind[])
    .map((k) => ({ k, n: data.filter((r) => r.platform === k).length }))
    .filter((x) => x.n > 0);
  const people = filter === "alle" ? data : data.filter((r) => group(r.platform) === filter);
  const tiles = [
    { id: "iphone", label: "🍎 iPhone", n: count("iphone") },
    { id: "android", label: "🤖 Android", n: count("android") },
    { id: "computer", label: "💻 Computer", n: count("computer") },
  ] as const;

  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="text-lg">📱 Telefoons</h2>
      <div className="grid grid-cols-3 gap-2 text-center">
        {tiles.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setFilter(filter === t.id ? "alle" : t.id);
              setOpen(true);
            }}
            className={`rounded-2xl p-2 ${filter === t.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            <p className="text-2xl font-bold leading-tight">{t.n}</p>
            <p className="text-[11px] leading-tight">{t.label}</p>
          </button>
        ))}
      </div>
      {kinds.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {kinds.map((x) => `${DEVICE_LABEL[x.k]} ${x.n}`).join(" · ")}
        </p>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded-full border px-3 py-2 text-sm font-semibold"
      >
        {open ? "Verberg de namen" : `👀 Wie gebruikt wat (${people.length})`}
      </button>
      {open && (
        <ul className="divide-y">
          {people.map((r) => (
            <li key={r.id} className="flex items-baseline justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 truncate font-semibold">{r.name || "Zonder naam"}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {DEVICE_LABEL[r.platform] ?? r.platform}
              </span>
            </li>
          ))}
          {people.length === 0 && (
            <li className="py-2 text-sm text-muted-foreground">Nog niemand.</li>
          )}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">
        Je ziet alleen het soort toestel van de laatste keer dat iemand de app opende, geteld vanaf
        het nul-moment. Wie de app sinds deze update nog niet opende, staat er nog niet in. iPhones
        op het beginscherm of in Safari kunnen er sinds 30 december niet meer in: zij zien alleen
        dat ze eerst de app moeten downloaden, en tellen mee als iPhone-app zodra ze die openen.
      </p>
    </section>
  );
}

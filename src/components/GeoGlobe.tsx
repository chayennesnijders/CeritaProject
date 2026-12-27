import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { anglesFor, byPlace, dotSize } from "@/lib/geo";

type Row = { country: string; region: string | null; lat: number; lng: number; n: number };
type SignupRow = Row & { kind: "account" | "wachtlijst" };
type GeoMap = { live: Row[]; signups: SignupRow[] };

// Validated categorical slots (dark surface): blue, orange, aqua.
const COLORS = {
  wachtlijst: { hex: "#338ced", rgb: [0.2, 0.549, 0.929] as [number, number, number] },
  account: { hex: "#e76624", rgb: [0.906, 0.4, 0.141] as [number, number, number] },
  live: { hex: "#00a888", rgb: [0, 0.659, 0.533] as [number, number, number] },
};
const NL: [number, number] = [52.2, 5.3];
/** How far "Inzoomen op Nederland" zooms in (the globe is not made for closer). */
const ZOOM = 4.5;
const PERIODS = [
  { days: 1, label: "Vandaag" },
  { days: 7, label: "7 dagen" },
  { days: 30, label: "30 dagen" },
  { days: 3650, label: "Alles" },
] as const;

/** Beheer → Wereldbol: where people sign up and who is in the app right now (update-114). */
export function GeoGlobe() {
  const [days, setDays] = useState<number>(30);
  const [zoom, setZoom] = useState(false);
  const { data, error, dataUpdatedAt } = useQuery({
    queryKey: ["admin-geo-map", days],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "admin_geo_map" as never,
        { _days: days } as never,
      );
      if (error) throw error;
      const m = data as unknown as GeoMap;
      const num = <T extends Row>(r: T): T => ({ ...r, lat: Number(r.lat), lng: Number(r.lng) });
      return { live: (m.live ?? []).map(num), signups: (m.signups ?? []).map(num) };
    },
  });

  const live = data?.live ?? [];
  const accounts = (data?.signups ?? []).filter((r) => r.kind === "account");
  const waitlist = (data?.signups ?? []).filter((r) => r.kind === "wachtlijst");
  const sum = (rows: Row[]) => rows.reduce((t, r) => t + r.n, 0);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl">🌍 Wereldbol</h2>
        <p className="text-sm text-muted-foreground">
          Waar mensen zich aanmelden en wie nu in de app is. We bewaren alleen een ruwe plek (op
          ongeveer 10 km) en de provincie, nooit een adres, plaatsnaam of wie het is. Beheerders
          tellen niet mee. Aanmeldingen tellen vanaf update-114.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Button
            key={p.days}
            size="sm"
            variant={days === p.days ? "default" : "outline"}
            onClick={() => setDays(p.days)}
          >
            {p.label}
          </Button>
        ))}
        <Button size="sm" variant="outline" onClick={() => setZoom((z) => !z)}>
          {zoom ? "Hele wereld" : "Inzoomen op Nederland"}
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">Draai eerst update-114 in Supabase.</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="relative overflow-hidden rounded-3xl bg-[#191919] p-2">
          <Globe live={live} accounts={accounts} waitlist={waitlist} zoom={zoom} />
          <div className="absolute left-4 top-4 rounded-2xl bg-black/50 px-3 py-2 text-[#efefef] backdrop-blur">
            <p className="flex items-center gap-2 text-2xl font-bold">
              <span className="relative flex size-3">
                <span
                  className="absolute inline-flex size-full animate-ping rounded-full opacity-75"
                  style={{ background: COLORS.live.hex }}
                />
                <span
                  className="relative inline-flex size-3 rounded-full"
                  style={{ background: COLORS.live.hex }}
                />
              </span>
              {sum(live)}
            </p>
            <p className="text-xs text-[#9c9c9c]">nu live in de app</p>
          </div>
          <p className="absolute bottom-3 right-4 text-[10px] text-[#9c9c9c]">
            Sleep om te draaien · ververst elke 30 sec
            {dataUpdatedAt
              ? ` · ${new Date(dataUpdatedAt).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}`
              : ""}
          </p>
        </div>

        <div className="space-y-3">
          <Legend color={COLORS.live.hex} label="Nu live" n={sum(live)} />
          <Legend color={COLORS.account.hex} label="Nieuwe accounts" n={sum(accounts)} />
          <Legend color={COLORS.wachtlijst.hex} label="Wachtlijst" n={sum(waitlist)} />
          <PlaceTable title="Nu live" rows={live} />
          <PlaceTable title="Aanmeldingen" rows={[...accounts, ...waitlist]} />
        </div>
      </div>
    </section>
  );
}

function Legend({ color, label, n }: { color: string; label: string; n: number }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-card px-3 py-2 ring-1 ring-border">
      <span className="flex items-center gap-2 text-sm">
        <span className="size-3 rounded-full" style={{ background: color }} aria-hidden />
        {label}
      </span>
      <span className="font-bold tabular-nums">{n}</span>
    </div>
  );
}

function PlaceTable({ title, rows }: { title: string; rows: Row[] }) {
  const places = byPlace(rows);
  return (
    <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
      <h3 className="mb-1 text-sm font-semibold">{title} per plek</h3>
      {places.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nog niemand.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {places.slice(0, 12).map((p) => (
              <tr key={p.place}>
                <td className="py-0.5">{p.place}</td>
                <td className="py-0.5 text-right tabular-nums">{p.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Globe({
  live,
  accounts,
  waitlist,
  zoom,
}: {
  live: Row[];
  accounts: Row[];
  waitlist: Row[];
  zoom: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const markers = useRef<
    { location: [number, number]; size: number; color: [number, number, number]; live?: boolean }[]
  >([]);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const drag = useRef<{ x: number; y: number; phi: number; theta: number } | null>(null);
  const view = useRef({ phi: anglesFor(...NL)[0], theta: 0.35, spin: true });

  markers.current = useMemo(
    () => [
      ...waitlist.map((r) => ({
        location: [r.lat, r.lng] as [number, number],
        size: dotSize(r.n),
        color: COLORS.wachtlijst.rgb,
      })),
      ...accounts.map((r) => ({
        location: [r.lat, r.lng] as [number, number],
        size: dotSize(r.n),
        color: COLORS.account.rgb,
      })),
      ...live.map((r) => ({
        location: [r.lat, r.lng] as [number, number],
        size: dotSize(r.n, true),
        color: COLORS.live.rgb,
        live: true,
      })),
    ],
    [live, accounts, waitlist],
  );

  // Zooming puts the Netherlands in front and stops the spinning.
  useEffect(() => {
    if (zoom) view.current = { phi: anglesFor(...NL)[0], theta: anglesFor(...NL)[1], spin: false };
    else view.current.spin = true;
  }, [zoom]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let globe: { update: (s: object) => void; destroy: () => void } | null = null;
    let frame = 0;
    let cancelled = false;
    let scale = 1;
    void import("cobe").then(({ default: createGlobe }) => {
      if (cancelled) return;
      const width = el.offsetWidth;
      globe = createGlobe(el, {
        devicePixelRatio: 2,
        width: width * 2,
        height: width * 2,
        phi: view.current.phi,
        theta: view.current.theta,
        dark: 1,
        diffuse: 1.2,
        mapSamples: 16000,
        mapBrightness: 5,
        baseColor: [0.3, 0.3, 0.3],
        markerColor: COLORS.live.rgb,
        glowColor: [0.45, 0.45, 0.45],
        markers: [],
      });
      const tick = (t: number) => {
        if (!drag.current && view.current.spin) view.current.phi += 0.0015;
        scale += ((zoomRef.current ? ZOOM : 1) - scale) * 0.08;
        const shrink = 1 + (scale - 1) * 0.75;
        const pulse = 1 + Math.sin(t / 350) * 0.25;
        globe?.update({
          phi: view.current.phi,
          theta: view.current.theta,
          scale,
          width: el.offsetWidth * 2,
          height: el.offsetWidth * 2,
          markers: markers.current.map((m) => ({
            location: m.location,
            color: m.color,
            size: m.live ? m.size * pulse : m.size,
          })),
        });
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      globe?.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={`Wereldbol: ${live.length} plekken met mensen die nu live zijn, ${accounts.length + waitlist.length} plekken met aanmeldingen`}
      className="mx-auto aspect-square w-full max-w-[560px] cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          phi: view.current.phi,
          theta: view.current.theta,
        };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const speed = zoomRef.current ? 0.0015 : 0.005;
        view.current.phi = d.phi + (e.clientX - d.x) * speed;
        view.current.theta = Math.max(-1.2, Math.min(1.2, d.theta + (e.clientY - d.y) * speed));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    />
  );
}

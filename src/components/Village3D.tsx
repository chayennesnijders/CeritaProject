import { useEffect, useRef, useState } from "react";
import type * as T from "three";
import { rand, zoneAt, zonePlan, zonePos, type Kind, type ZoneId } from "@/lib/village";

/**
 * The living village in Beheer → Ceritadorp, in the style of the Cerita Dorp game: a big forest
 * where every 10 residents a new place opens up (the square, a school, a swimming pool, …),
 * joined by a cobbled trail you swipe along. Residents walk around their own place; those who
 * have the app open carry a pink heart above their head. Only for watching.
 */
export type VillageFigure = { kind: Kind; isNew: boolean; live: boolean };

const SKY = "#aee0f2";
const LOOK = {
  skin: ["#f7d9c4", "#f1c9a5", "#d9a27a", "#a8714f", "#7d5038", "#4f3224"],
  st: ["bob", "short", "long", "bun", "puffs", "pigtails", "spiky"],
  hair: ["#141414", "#4A3328", "#a0622d", "#e8c26a", "#E48AA6", "#B8A2E8", "#141414", "#4A3328"],
  shirt: ["#F2A7BE", "#E48AA6", "#141414", "#F6F4EF", "#A8CDAF", "#B8A2E8", "#F6B85B", "#7aa6e8"],
  pants: ["#141414", "#4A3328", "#F2A7BE", "#3b4a6b", "#F6F4EF", "#A8CDAF"],
  eye: ["#4A3328", "#141414", "#3a6b9a", "#4f8a4a", "#8a5ab0"],
};
const WALLS = ["#F6F4EF", "#F2A7BE", "#fde3c2", "#dfeee0", "#e6dcf7"];
const ROOFS = ["#E48AA6", "#e0655a", "#6aa0c8", "#8f72c9", "#F2A7BE"];
const FLC = ["#F2A7BE", "#E48AA6", "#F6B85B", "#ffffff", "#B8A2E8", "#f7d54a"];
/** How far the residents of a place wander from its middle. */
const ZONE_R = 4.4;

const pick = <V,>(a: readonly V[], i: number, salt: number): V =>
  a[Math.floor(rand(i, salt) * a.length) % a.length]!;

type Ctl = { stop: () => void; zoom: (f: number) => void; go: (i: number) => void };

export function Village3D({ figures, residents }: { figures: VillageFigure[]; residents: number }) {
  const host = useRef<HTMLDivElement>(null);
  const ctl = useRef<Ctl | null>(null);
  const [at, setAt] = useState(0);
  const plan = zonePlan(residents);
  const stops = plan.open + 1; // the open places, then the clearing that is still waiting
  const key =
    figures.map((f) => `${f.kind[0]}${f.isNew ? 1 : 0}${f.live ? 1 : 0}`).join("") + residents;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    void import("three").then((THREE) => {
      if (cancelled) return;
      ctl.current = buildVillage(THREE, el, figures, residents, setAt);
    });
    return () => {
      cancelled = true;
      ctl.current?.stop();
      ctl.current = null;
    };
    // Rebuild only when who is where changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const here = at < plan.open ? zoneAt(at) : null;
  const btn =
    "grid size-10 place-items-center rounded-2xl border-2 border-[#141414] bg-[#F6F4EF] text-xl font-bold text-[#141414] shadow-[0_3px_0_#141414] disabled:opacity-40";
  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
        <p className="rounded-full border-2 border-[#141414] bg-[#F6F4EF] px-4 py-1.5 text-sm font-bold text-[#141414] shadow-[0_3px_0_#141414]">
          {here
            ? `${here.emoji} ${here.name} · ${at + 1} van ${plan.open}`
            : `🌲 Hier komt ${plan.next.emoji} ${plan.next.name}: nog ${plan.next.remaining} bewoner${plan.next.remaining === 1 ? "" : "s"}`}
        </p>
      </div>
      <div className="absolute bottom-3 left-3 z-10 flex gap-2">
        <button
          type="button"
          className={btn}
          aria-label="Vorige plek"
          disabled={at <= 0}
          onClick={() => ctl.current?.go(at - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className={btn}
          aria-label="Volgende plek"
          disabled={at >= stops - 1}
          onClick={() => ctl.current?.go(at + 1)}
        >
          ›
        </button>
      </div>
      <div className="absolute bottom-3 right-3 z-10 flex gap-2">
        <button
          type="button"
          className={btn}
          aria-label="Uitzoomen"
          onClick={() => ctl.current?.zoom(1.25)}
        >
          −
        </button>
        <button
          type="button"
          className={btn}
          aria-label="Inzoomen"
          onClick={() => ctl.current?.zoom(0.8)}
        >
          +
        </button>
      </div>
      <div
        ref={host}
        className="relative aspect-[4/3] w-full touch-none select-none sm:aspect-[16/10]"
        style={{ background: SKY }}
        role="img"
        aria-label={`Ceritadorp met ${residents} bewoners in ${plan.open} plekken in het bos. Swipe om door het bos te lopen.`}
      />
    </div>
  );
}

function buildVillage(
  THREE: typeof T,
  el: HTMLDivElement,
  figures: VillageFigure[],
  residents: number,
  onZone: (i: number) => void,
): Ctl {
  const R = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  R.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  el.appendChild(R.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 260);
  scene.add(new THREE.HemisphereLight(0xfff7ec, 0x6d9a58, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* ---------- helpers (as in the Cerita Dorp game) ---------- */
  const MC: Record<string, T.Material> = {};
  const GC: Record<string, T.BufferGeometry> = {};
  const M = (c: string, o?: object) => {
    const k = c + (o ? JSON.stringify(o) : "");
    return (MC[k] ??= new THREE.MeshLambertMaterial({ color: c, ...(o ?? {}) }));
  };
  const G = (k: string, f: () => T.BufferGeometry) => (GC[k] ??= f());
  function roundBox(w: number, h: number, d: number, r: number, s: number) {
    const g = new THREE.BoxGeometry(w, h, d, s, s, s);
    const p = g.attributes["position"]!;
    const nm = g.attributes["normal"]!;
    const hw = w / 2 - r,
      hh = h / 2 - r,
      hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const ix = Math.max(-hw, Math.min(hw, x)),
        iy = Math.max(-hh, Math.min(hh, y)),
        iz = Math.max(-hd, Math.min(hd, z));
      const dx = x - ix,
        dy = y - iy,
        dz = z - iz,
        l = Math.hypot(dx, dy, dz) || 1;
      p.setXYZ(i, ix + (dx / l) * r, iy + (dy / l) * r, iz + (dz / l) * r);
      nm.setXYZ(i, dx / l, dy / l, dz / l);
    }
    return g;
  }
  const RB = (w: number, h: number, d: number, r: number, s = 4) =>
    G(`rb${w},${h},${d},${r},${s}`, () => roundBox(w, h, d, r, s));
  const BX = (w: number, h: number, d: number) =>
    G(`bx${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  const CYL = (a: number, b: number, h: number, s = 14) =>
    G(`cy${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
  const SP = (r: number, s = 14) =>
    G(`sp${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(6, (s * 0.7) | 0)));
  const CO = (r: number, h: number, s = 12) =>
    G(`co${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
  function prism(w: number, h: number, d: number) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  }
  function add(
    p: T.Object3D,
    g: T.BufferGeometry,
    m: string | T.Material,
    x = 0,
    y = 0,
    z = 0,
    sh = true,
  ) {
    const o = new THREE.Mesh(g, typeof m === "string" ? M(m) : m);
    o.position.set(x, y, z);
    o.castShadow = sh;
    o.receiveShadow = true;
    p.add(o);
    return o;
  }
  const textures: T.Texture[] = [];
  function tex(sz: number, f: (g: CanvasRenderingContext2D, s: number) => void, rep = false) {
    const c = document.createElement("canvas");
    c.width = c.height = sz;
    f(c.getContext("2d")!, sz);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    textures.push(t);
    return t;
  }
  function mul(a: number) {
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const WIN = new THREE.MeshLambertMaterial({ color: "#bfe6f5" });
  const LAMP = new THREE.MeshLambertMaterial({
    color: "#fff4c8",
    emissive: "#ffd27a",
    emissiveIntensity: 0.4,
  });
  const WATER = new THREE.MeshLambertMaterial({
    color: "#62c3ea",
    emissive: "#2a7fb0",
    emissiveIntensity: 0.25,
  });
  const shTex = tex(
    64,
    (g) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = "rgba(0,0,0,.2)";
      g.fillRect(0, 0, 9, 64);
      g.fillStyle = "rgba(255,255,255,.6)";
      g.fillRect(9, 0, 5, 64);
      g.fillStyle = "rgba(0,0,0,.08)";
      for (let y = 0; y < 64; y += 16) g.fillRect(14, y, 50, 2);
    },
    true,
  );
  shTex.repeat.set(5, 3);
  const RM: Record<string, T.Material> = {};
  const roofM = (c: string) => (RM[c] ??= new THREE.MeshLambertMaterial({ color: c, map: shTex }));
  const cobTex = tex(
    256,
    (g, s) => {
      g.fillStyle = "#bfb29a";
      g.fillRect(0, 0, s, s);
      const r = mul(5);
      const cols = ["#ece4d2", "#e3d8c2", "#d9cdb4", "#efe8da", "#ddd2bd"];
      for (let row = 0; row < 5; row++)
        for (let c = 0; c < 5; c++) {
          const off = row % 2 ? 25 : 0,
            x = c * 51 + off + r() * 4 - 2,
            y = row * 51 + r() * 4 - 2;
          for (const dx of [0, -s, s]) {
            g.fillStyle = cols[(r() * 5) | 0]!;
            g.beginPath();
            g.roundRect(x + dx + 3, y + 3, 45, 45, 14);
            g.fill();
            g.fillStyle = "rgba(255,255,255,.35)";
            g.beginPath();
            g.roundRect(x + dx + 9, y + 7, 26, 9, 5);
            g.fill();
          }
        }
    },
    true,
  );
  const grassTex = tex(
    256,
    (g, s) => {
      g.fillStyle = "#8fd067";
      g.fillRect(0, 0, s, s);
      const r = mul(9);
      for (let i = 0; i < 26; i++) {
        const x = r() * s,
          y = r() * s;
        g.fillStyle = r() < 0.5 ? "#84c65e" : "#9bd975";
        for (const [dx, dy] of [
          [0, 0],
          [s, 0],
          [-s, 0],
          [0, s],
          [0, -s],
        ] as const) {
          g.beginPath();
          g.arc(x + dx, y + dy, 10 + r() * 16, 0, 7);
          g.fill();
        }
      }
      for (let i = 0; i < 60; i++) {
        const x = r() * s,
          y = r() * s;
        g.fillStyle = "#77b955";
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1 + r();
          g.beginPath();
          g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.6, 0, 7);
          g.fill();
        }
      }
    },
    true,
  );
  const heartTex = tex(128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(242,167,190,.9)");
    gr.addColorStop(1, "rgba(242,167,190,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    g.translate(64, 70);
    g.beginPath();
    g.moveTo(0, 26);
    g.bezierCurveTo(-48, -6, -22, -44, 0, -18);
    g.bezierCurveTo(22, -44, 48, -6, 0, 26);
    g.fillStyle = "#E48AA6";
    g.strokeStyle = "#141414";
    g.lineWidth = 5;
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(-14, -12, 5, 0, 7);
    g.fillStyle = "rgba(255,255,255,.7)";
    g.fill();
  });
  const HEARTM = new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false });

  /* ---------- the forest with its places ---------- */
  const plan = zonePlan(residents);
  const open = plan.open;
  const stops = open + 1;
  const centres = Array.from({ length: stops }, (_, i) => zonePos(i));
  const rows = Math.ceil(stops / 4);
  const box = { x0: -16, x1: 3 * 16 + 16, z0: 16, z1: -(rows - 1) * 16 - 16 };
  const anim: ((t: number) => void)[] = [];

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(box.x1 - box.x0 + 60, box.z0 - box.z1 + 60),
    new THREE.MeshLambertMaterial({ map: grassTex }),
  );
  grassTex.repeat.set((box.x1 - box.x0 + 60) / 4, (box.z0 - box.z1 + 60) / 4);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((box.x0 + box.x1) / 2, 0, (box.z0 + box.z1) / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  // The cobbled trail from place to place (it ends at the clearing that is still waiting).
  const COB = new THREE.MeshLambertMaterial({ map: cobTex });
  cobTex.repeat.set(1, 1);
  for (let i = 0; i + 1 < stops; i++) {
    const a = centres[i]!,
      b = centres[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, len), COB);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
    p.position.set((a.x + b.x) / 2, 0.01, (a.z + b.z) / 2);
    p.receiveShadow = true;
    scene.add(p);
  }

  // Trees everywhere except on the places and the trail (instanced, so it stays quick).
  {
    const r = mul(3);
    const area = (box.x1 - box.x0 + 40) * (box.z0 - box.z1 + 40);
    const want = Math.min(9000, Math.round(area / 2.4));
    const pos: [number, number, number][] = [];
    const nearTrail = (x: number, z: number) => {
      const row = Math.round(-z / 16);
      for (let i = Math.max(0, (row - 1) * 4); i < Math.min(stops, (row + 2) * 4); i++) {
        const c = centres[i]!;
        if (Math.hypot(x - c.x, z - c.z) < 6.4) return true;
        const n = centres[i + 1];
        if (!n) continue;
        const dx = n.x - c.x,
          dz = n.z - c.z,
          l2 = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - c.x) * dx + (z - c.z) * dz) / l2));
        if (Math.hypot(x - c.x - t * dx, z - c.z - t * dz) < 1.6) return true;
      }
      return false;
    };
    for (let k = 0; k < want; k++) {
      const x = box.x0 - 20 + r() * (box.x1 - box.x0 + 40);
      const z = box.z1 - 20 + r() * (box.z0 - box.z1 + 40);
      if (!nearTrail(x, z)) pos.push([x, z, 0.8 + r() * 0.55]);
    }
    const tr = new THREE.InstancedMesh(CYL(0.1, 0.14, 0.8, 6), M("#7a5030"), pos.length);
    const cn = new THREE.InstancedMesh(SP(0.62, 10), M("#3f8a3a"), pos.length);
    const cn2 = new THREE.InstancedMesh(SP(0.42, 8), M("#56a548"), pos.length);
    const mx = new THREE.Matrix4();
    pos.forEach(([x, z, s], i) => {
      mx.makeScale(s, s, s).setPosition(x, 0.4 * s, z);
      tr.setMatrixAt(i, mx);
      mx.makeScale(s, s, s).setPosition(x, 1.15 * s, z);
      cn.setMatrixAt(i, mx);
      mx.makeScale(s, s, s).setPosition(x - 0.15 * s, 1.55 * s, z + 0.12 * s);
      cn2.setMatrixAt(i, mx);
    });
    for (const m of [tr, cn, cn2]) {
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    }
  }

  /* ---------- the buildings of each place ---------- */
  const stripes = (a: string, b: string) => {
    const t = tex(64, (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? b : a;
        g.fillRect(i * 8, 0, 8, 64);
      }
    });
    return new THREE.MeshLambertMaterial({ map: t });
  };
  const AWN = [
    stripes("#F2A7BE", "#ffffff"),
    stripes("#6aa0c8", "#ffffff"),
    stripes("#F6B85B", "#ffffff"),
  ];
  const SAND = "#efdcaa";
  const WOOD = "#b07a4f";
  const DARK = "#2f4f45";

  function patch(g: T.Group, r: number, mat: T.Material | string, y = 0.012) {
    const m = new THREE.Mesh(
      G(`ci${r}`, () => new THREE.CircleGeometry(r, 40)),
      typeof mat === "string" ? M(mat) : mat,
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }
  function house(g: T.Group, x: number, z: number, ry: number, i: number) {
    const h = new THREE.Group();
    h.position.set(x, 0, z);
    h.rotation.y = ry;
    g.add(h);
    const c = i % 5;
    add(h, RB(1.62, 1.25, 1.4, 0.06), WALLS[c]!, 0, 0.625, 0);
    add(h, BX(1.7, 0.14, 1.48), "#d9cfc0", 0, 0.07, 0);
    add(h, BX(1.66, 0.06, 1.44), "#ffffff", 0, 1.24, 0);
    add(
      h,
      G("roofH", () => prism(1.8, 0.62, 1.95)),
      roofM(ROOFS[(c + i) % 5]!),
      0,
      1.25,
      0,
    ).rotation.y = Math.PI / 2;
    add(h, BX(0.2, 0.44, 0.2), "#a26b5a", 0.45, 1.7, -0.25);
    add(h, RB(0.38, 0.72, 0.08, 0.03), "#4A3328", 0, 0.36, 0.7);
    for (const sx of [-0.5, 0.5]) {
      add(h, BX(0.36, 0.36, 0.05), "#ffffff", sx, 0.78, 0.705, false);
      add(h, BX(0.27, 0.27, 0.02), WIN, sx, 0.78, 0.735, false);
      add(h, BX(0.42, 0.08, 0.14), "#4A3328", sx, 0.57, 0.77, false);
      for (let k = 0; k < 3; k++)
        add(h, SP(0.055, 6), FLC[(k + i) % 6]!, sx - 0.12 + k * 0.12, 0.64, 0.77, false);
    }
    return h;
  }
  /** A big building with a row of windows (school, library). */
  function hall(g: T.Group, wall: string, roof: string, w: number) {
    const h = new THREE.Group();
    h.position.set(0, 0, -2.1);
    g.add(h);
    add(h, RB(w, 2.1, 2, 0.08), wall, 0, 1.05, 0);
    add(h, BX(w + 0.1, 0.14, 2.1), "#d9cfc0", 0, 0.07, 0);
    add(
      h,
      G(`roof${w}`, () => prism(2.3, 0.9, w + 0.3)),
      roofM(roof),
      0,
      2.1,
      0,
    ).rotation.y = Math.PI / 2;
    add(h, RB(0.6, 1, 0.08, 0.03), "#4A3328", 0, 0.5, 1.01);
    const n = Math.floor(w / 0.8);
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + 0.4 + (k * (w - 0.8)) / Math.max(1, n - 1);
      if (Math.abs(x) < 0.5) continue;
      for (const y of [0.75, 1.55]) {
        add(h, BX(0.4, 0.4, 0.05), "#ffffff", x, y, 1.005, false);
        add(h, BX(0.31, 0.31, 0.02), WIN, x, y, 1.035, false);
      }
    }
    return h;
  }
  function tree(g: T.Group, x: number, z: number, s = 1) {
    add(g, CYL(0.1 * s, 0.14 * s, 0.8 * s, 6), "#7a5030", x, 0.4 * s, z);
    add(g, SP(0.62 * s, 10), "#3f8a3a", x, 1.15 * s, z);
    add(g, SP(0.42 * s, 8), "#56a548", x - 0.15 * s, 1.55 * s, z + 0.12 * s);
  }
  function bench(g: T.Group, x: number, z: number, ry: number) {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    g.add(b);
    add(b, BX(1, 0.08, 0.32), WOOD, 0, 0.32, 0);
    add(b, BX(1, 0.28, 0.06), WOOD, 0, 0.5, -0.15);
    for (const s of [-0.4, 0.4]) add(b, BX(0.06, 0.32, 0.28), DARK, s, 0.16, 0);
  }
  function lamp(g: T.Group, x: number, z: number) {
    const l = new THREE.Group();
    l.position.set(x, 0, z);
    g.add(l);
    add(l, CYL(0.11, 0.14, 0.16, 10), DARK, 0, 0.08, 0);
    add(l, CYL(0.035, 0.05, 1.25, 8), DARK, 0, 0.7, 0);
    add(l, BX(0.24, 0.03, 0.24), DARK, 0, 1.29, 0);
    add(l, BX(0.2, 0.24, 0.2), LAMP, 0, 1.42, 0, false);
    add(l, CO(0.19, 0.14, 4), DARK, 0, 1.61, 0).rotation.y = Math.PI / 4;
  }
  function flowers(g: T.Group, n: number, seed: number, keep: [number, number, number][]) {
    const r = mul(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2,
        d = 1 + r() * 4.2;
      const x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr + 0.2)) continue;
      add(g, CYL(0.014, 0.014, 0.18, 4), "#3f8f3b", x, 0.09, z, false);
      add(g, SP(0.065, 8), FLC[i % 6]!, x, 0.2, z, false);
    }
  }

  /** Builds one place; returns where residents must not walk (circles x, z, r). */
  const BUILD: Record<ZoneId, (g: T.Group, i: number) => [number, number, number][]> = {
    plein(g) {
      patch(g, 4.8, COB, 0.014);
      const st = M("#e3ddd2");
      add(g, CYL(0.92, 0.98, 0.34, 28), st, 0, 0.17, 0);
      add(
        g,
        G("torus", () => new THREE.TorusGeometry(0.9, 0.08, 8, 28)),
        "#f1ece3",
        0,
        0.34,
        0,
      ).rotation.x = Math.PI / 2;
      add(g, CYL(0.84, 0.84, 0.02, 28), WATER, 0, 0.3, 0, false);
      add(g, CYL(0.1, 0.15, 0.7, 10), st, 0, 0.6, 0);
      add(g, CYL(0.38, 0.14, 0.16, 18), st, 0, 0.98, 0);
      add(g, CYL(0.32, 0.32, 0.02, 18), WATER, 0, 1.05, 0, false);
      const h = new THREE.Sprite(HEARTM);
      h.scale.set(0.7, 0.7, 1);
      h.position.y = 1.5;
      g.add(h);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        lamp(g, Math.sin(a) * 4.4, Math.cos(a) * 4.4);
      }
      bench(g, 0, -3.2, 0);
      bench(g, 0, 3.2, Math.PI);
      return [[0, 0, 1.25]];
    },
    woonwijk(g, i) {
      const keep: [number, number, number][] = [];
      for (let k = 0; k < 5; k++) {
        const a = Math.PI + (k / 4 - 0.5) * Math.PI * 1.25;
        const x = Math.sin(a) * 3.7,
          z = Math.cos(a) * 3.7;
        house(g, x, z, a + Math.PI, i * 5 + k);
        keep.push([x, z, 1.25]);
      }
      tree(g, 0, 0.4, 1.1);
      bench(g, 1.4, 1.6, -0.6);
      keep.push([0, 0.4, 0.8]);
      flowers(g, 40, i + 11, keep);
      return keep;
    },
    school(g, i) {
      patch(g, 4.6, "#e6dccb");
      hall(g, "#F6D6C8", "#e0655a", 5);
      // Bell tower and flag.
      add(g, BX(0.8, 0.9, 0.8), "#F6F4EF", 0, 3.25, -2.1);
      add(g, CO(0.7, 0.7, 4), roofM("#e0655a"), 0, 4.05, -2.1).rotation.y = Math.PI / 4;
      add(g, SP(0.18, 10), "#F6B85B", 0, 3.3, -1.68, false);
      add(g, CYL(0.04, 0.04, 3, 8), "#d9d9d9", 3, 1.5, 0.2);
      add(g, BX(0.8, 0.5, 0.03), "#F2A7BE", 3.4, 2.7, 0.2);
      // A hopscotch on the yard.
      for (let k = 0; k < 5; k++)
        add(
          g,
          BX(0.42, 0.01, 0.42),
          k % 2 ? "#ffffff" : "#F6B85B",
          -2,
          0.02,
          0.4 + k * 0.48,
          false,
        );
      bench(g, 2.6, 2.4, -2.4);
      return [
        [-1.8, -2.1, 1.4],
        [0, -2.1, 1.4],
        [1.8, -2.1, 1.4],
        [3, 0.2, 0.3],
      ];
    },
    speeltuin(g, i) {
      patch(g, 4.4, "#f3e2b5");
      // Swing.
      const sw = new THREE.Group();
      sw.position.set(-1.8, 0, -1.4);
      g.add(sw);
      for (const s of [-1, 1])
        for (const f of [-1, 1])
          add(sw, CYL(0.05, 0.05, 2, 8), "#e0655a", s * 1, 0.95, f * 0.35).rotation.x = f * -0.35;
      add(sw, CYL(0.05, 0.05, 2.1, 8), "#e0655a", 0, 1.9, 0).rotation.z = Math.PI / 2;
      for (const s of [-0.45, 0.45]) {
        const seat = new THREE.Group();
        seat.position.set(s, 1.9, 0);
        sw.add(seat);
        for (const k of [-0.15, 0.15])
          add(seat, CYL(0.012, 0.012, 1.3, 4), "#555", k, -0.65, 0, false);
        add(seat, BX(0.4, 0.05, 0.22), "#F6B85B", 0, -1.3, 0);
        anim.push((t) => (seat.rotation.x = Math.sin(t * 2 + s * 3) * 0.4));
      }
      // Slide.
      const sl = new THREE.Group();
      sl.position.set(1.9, 0, -1);
      sl.rotation.y = -0.5;
      g.add(sl);
      add(sl, BX(0.7, 0.08, 0.7), "#6aa0c8", 0, 1.3, -0.6);
      for (const s of [-0.3, 0.3])
        for (const f of [-0.9, -0.3]) add(sl, CYL(0.04, 0.04, 1.3, 6), "#6aa0c8", s, 0.65, f);
      add(sl, BX(0.6, 0.05, 2), "#F2A7BE", 0, 0.68, 0.55).rotation.x = 0.62;
      // Sandbox and a seesaw.
      add(g, BX(1.8, 0.2, 1.8), WOOD, 0, 0.1, 2);
      add(g, BX(1.6, 0.21, 1.6), SAND, 0, 0.11, 2, false);
      add(g, CO(0.18, 0.3, 8), "#e0655a", 0.3, 0.36, 2.2);
      const ss = new THREE.Group();
      ss.position.set(-2.6, 0.3, 1.6);
      g.add(ss);
      add(g, CYL(0.08, 0.12, 0.3, 8), DARK, -2.6, 0.15, 1.6);
      add(ss, BX(2, 0.08, 0.22), "#8f72c9", 0, 0, 0);
      anim.push((t) => (ss.rotation.z = Math.sin(t * 1.6) * 0.22));
      flowers(g, 20, i + 21, [[0, 0, 4.4]]);
      return [
        [-1.8, -1.4, 1.4],
        [1.9, -1, 1.2],
        [0, 2, 1.2],
        [-2.6, 1.6, 1],
      ];
    },
    zwembad(g) {
      patch(g, 4.8, "#e9e4da");
      add(g, BX(4.6, 0.18, 3.1), "#ffffff", 0, 0.09, -0.4);
      const water = add(g, BX(4.1, 0.02, 2.6), WATER, 0, 0.19, -0.4, false);
      water.receiveShadow = true;
      for (const x of [-1, 0, 1])
        add(g, BX(0.04, 0.03, 2.5), "#F2A7BE", x * 1.02, 0.21, -0.4, false);
      const ring = add(
        g,
        G("ring", () => new THREE.TorusGeometry(0.28, 0.1, 8, 18)),
        "#E48AA6",
        0.9,
        0.24,
        -0.9,
      );
      ring.rotation.x = Math.PI / 2;
      anim.push((t) => {
        ring.position.y = 0.24 + Math.sin(t * 1.5) * 0.03;
        ring.position.x = 0.9 + Math.sin(t * 0.3) * 0.6;
      });
      // Diving board and ladder.
      add(g, BX(0.36, 0.5, 0.4), "#d9d9d9", -1.5, 0.25, -2.25);
      add(g, BX(0.3, 0.06, 1.1), "#6aa0c8", -1.5, 0.52, -1.7);
      for (const s of [-0.2, 0.2]) add(g, CYL(0.03, 0.03, 0.7, 6), "#cfcfcf", 1.7 + s, 0.35, 0.85);
      // Loungers with towels and a parasol.
      for (const x of [-2.2, -1, 0.2]) {
        add(g, BX(0.5, 0.12, 1.1), "#ffffff", x, 0.22, 2.4);
        add(g, BX(0.46, 0.02, 0.9), FLC[((x * 10 + 30) % 6) | 0]!, x, 0.29, 2.42, false);
      }
      add(g, CYL(0.03, 0.03, 1.6, 6), "#ffffff", 1.6, 0.8, 2.6);
      add(g, CO(0.9, 0.4, 8), AWN[0]!, 1.6, 1.7, 2.6);
      return [
        [-1.2, -0.4, 1.7],
        [1.2, -0.4, 1.7],
        [-1, 2.4, 0.9],
        [1.6, 2.6, 0.3],
      ];
    },
    markt(g, i) {
      patch(g, 4.8, COB, 0.014);
      const keep: [number, number, number][] = [];
      const fruit = ["#e0655a", "#F6B85B", "#8fd067", "#B8A2E8", "#f7d54a"];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.3;
        const x = Math.sin(a) * 3,
          z = Math.cos(a) * 3;
        const s = new THREE.Group();
        s.position.set(x, 0, z);
        s.rotation.y = a + Math.PI;
        g.add(s);
        add(s, BX(1.4, 0.6, 0.7), WOOD, 0, 0.3, 0);
        for (const px of [-0.66, 0.66])
          for (const pz of [-0.32, 0.32]) add(s, CYL(0.03, 0.03, 1.5, 6), "#ffffff", px, 0.75, pz);
        add(s, BX(1.6, 0.06, 1), AWN[k % 3]!, 0, 1.52, 0).rotation.x = -0.18;
        for (let f = 0; f < 6; f++)
          add(
            s,
            SP(0.11, 8),
            fruit[(f + k) % 5]!,
            -0.5 + f * 0.2,
            0.68,
            0.1 * ((f % 2) * 2 - 1),
            false,
          );
        keep.push([x, z, 1]);
      }
      add(g, BX(0.5, 0.5, 0.5), WOOD, 0.4, 0.25, 0.2);
      add(g, BX(0.5, 0.5, 0.5), WOOD, -0.3, 0.25, -0.2);
      keep.push([0, 0, 0.8]);
      return keep;
    },
    sportveld(g) {
      const lines = tex(256, (c, s) => {
        c.fillStyle = "#62b947";
        c.fillRect(0, 0, s, s);
        c.fillStyle = "#6cc24f";
        for (let k = 0; k < 8; k += 2) c.fillRect((k * s) / 8, 0, s / 8, s);
        c.strokeStyle = "#ffffff";
        c.lineWidth = 5;
        c.strokeRect(8, 8, s - 16, s - 16);
        c.beginPath();
        c.moveTo(s / 2, 8);
        c.lineTo(s / 2, s - 8);
        c.stroke();
        c.beginPath();
        c.arc(s / 2, s / 2, 30, 0, 7);
        c.stroke();
      });
      const f = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 5.4),
        new THREE.MeshLambertMaterial({ map: lines }),
      );
      f.rotation.x = -Math.PI / 2;
      f.position.y = 0.014;
      f.receiveShadow = true;
      g.add(f);
      for (const s of [-1, 1]) {
        const goal = new THREE.Group();
        goal.position.set(s * 3.8, 0, 0);
        g.add(goal);
        for (const z of [-0.8, 0.8]) add(goal, CYL(0.04, 0.04, 0.9, 6), "#ffffff", 0, 0.45, z);
        add(goal, CYL(0.04, 0.04, 1.6, 6), "#ffffff", 0, 0.9, 0).rotation.x = Math.PI / 2;
      }
      const ball = add(g, SP(0.13, 12), "#ffffff", 0, 0.13, 0);
      anim.push((t) => {
        ball.position.x = Math.sin(t * 0.7) * 2.6;
        ball.position.z = Math.sin(t * 1.1) * 1.4;
        ball.position.y = 0.13 + Math.abs(Math.sin(t * 3)) * 0.25;
      });
      return [
        [-3.8, 0, 0.5],
        [3.8, 0, 0.5],
      ];
    },
    meer(g, i) {
      patch(g, 3.2, SAND, 0.012);
      patch(g, 2.8, WATER, 0.03);
      add(g, BX(0.7, 0.08, 2), WOOD, 0, 0.12, 2.6);
      for (let k = 0; k < 3; k++) {
        const d = new THREE.Group();
        g.add(d);
        add(d, SP(0.16, 10), "#f7d54a", 0, 0.12, 0);
        add(d, SP(0.1, 8), "#f7d54a", 0, 0.28, 0.12);
        add(d, CO(0.04, 0.1, 6), "#F6B85B", 0, 0.27, 0.24).rotation.x = Math.PI / 2;
        anim.push((t) => {
          const a = t * 0.25 + k * 2.1;
          d.position.set(Math.sin(a) * (1 + k * 0.5), 0.02, Math.cos(a) * (1 + k * 0.5));
          d.rotation.y = a + Math.PI / 2;
        });
      }
      for (const [x, z] of [
        [-2.9, -1],
        [2.6, -1.6],
        [-1.8, -2.4],
      ] as const)
        for (let k = 0; k < 3; k++)
          add(g, CYL(0.025, 0.025, 0.6, 4), "#5d8a3a", x + k * 0.1, 0.3, z);
      bench(g, -3.8, 1.2, Math.PI / 2 + 0.4);
      tree(g, 3.8, 1.8, 1.2);
      return [
        [0, 0, 3],
        [3.8, 1.8, 0.8],
      ];
    },
    bieb(g, i) {
      patch(g, 4.4, "#e6dccb");
      hall(g, "#e6dcf7", "#8f72c9", 4.2);
      // Giant books on the roof.
      const bc = ["#E48AA6", "#6aa0c8", "#F6B85B", "#A8CDAF"];
      bc.forEach((c, k) =>
        add(g, RB(0.32, 1.2 - k * 0.12, 0.9, 0.04), c, -0.6 + k * 0.38, 3.4 - k * 0.06, -2.1),
      );
      tree(g, 2.6, 1.4, 1.1);
      bench(g, 1.4, 2, -0.4);
      bench(g, -1.8, 1.8, 0.4);
      flowers(g, 25, i + 31, [[0, -2.1, 2.6]]);
      return [
        [-1.4, -2.1, 1.4],
        [1.4, -2.1, 1.4],
        [2.6, 1.4, 0.8],
      ];
    },
    terras(g) {
      patch(g, 4.4, COB, 0.014);
      // The ice cream kiosk with a giant cone on top.
      add(g, RB(2, 1.4, 1.4, 0.08), "#F6F4EF", 0, 0.7, -2.4);
      add(g, BX(2.2, 0.08, 0.8), AWN[0]!, 0, 1.3, -1.6).rotation.x = -0.3;
      add(g, CO(0.35, 0.9, 12), "#e3b06b", 0, 1.85, -2.4).rotation.x = Math.PI;
      add(g, SP(0.42, 14), "#F2A7BE", 0, 2.45, -2.4);
      add(g, SP(0.08, 8), "#e0655a", 0, 2.9, -2.4);
      for (const [x, z] of [
        [-2, 0.6],
        [0.4, 1.4],
        [2.4, 0],
      ] as const) {
        add(g, CYL(0.4, 0.4, 0.05, 16), "#ffffff", x, 0.62, z);
        add(g, CYL(0.04, 0.04, 0.6, 6), DARK, x, 0.3, z);
        add(g, CYL(0.025, 0.025, 1.7, 6), "#ffffff", x, 0.85, z);
        add(g, CO(0.85, 0.35, 8), AWN[((x + 5) % 3) | 0]!, x, 1.7, z);
        for (const a of [0, 2.1, 4.2])
          add(
            g,
            RB(0.3, 0.36, 0.3, 0.05),
            "#F6B85B",
            x + Math.sin(a) * 0.65,
            0.18,
            z + Math.cos(a) * 0.65,
          );
      }
      return [
        [0, -2.4, 1.3],
        [-2, 0.6, 0.9],
        [0.4, 1.4, 0.9],
        [2.4, 0, 0.9],
      ];
    },
    muziek(g, i) {
      patch(g, 4.2, "#e6dccb");
      add(g, CYL(1.7, 1.8, 0.35, 8), WOOD, 0, 0.17, -0.6);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        add(
          g,
          CYL(0.05, 0.05, 1.8, 6),
          "#ffffff",
          Math.sin(a) * 1.55,
          1.25,
          -0.6 + Math.cos(a) * 1.55,
        );
      }
      add(g, CO(2.1, 1, 8), roofM("#E48AA6"), 0, 2.65, -0.6);
      add(g, SP(0.15, 8), "#F6B85B", 0, 3.2, -0.6);
      add(g, BX(0.5, 0.8, 0.4), "#141414", -0.7, 0.75, -1.1);
      add(g, BX(0.5, 0.8, 0.4), "#141414", 0.7, 0.75, -1.1);
      const note = tex(64, (c) => {
        c.font = "48px sans-serif";
        c.fillStyle = "#141414";
        c.textAlign = "center";
        c.fillText("♪", 32, 48);
      });
      const nm = new THREE.SpriteMaterial({ map: note, transparent: true, depthWrite: false });
      for (let k = 0; k < 3; k++) {
        const n = new THREE.Sprite(nm);
        n.scale.set(0.5, 0.5, 1);
        g.add(n);
        anim.push((t) => {
          const p = (t * 0.4 + k / 3) % 1;
          n.position.set(Math.sin(k * 2 + p * 4) * 0.8, 1.4 + p * 2.2, -0.6);
          n.material.opacity = 1 - p;
        });
      }
      flowers(g, 25, i + 41, [[0, -0.6, 2.2]]);
      return [[0, -0.6, 2]];
    },
    moestuin(g, i) {
      patch(g, 4.4, "#d9c9a0");
      for (let k = 0; k < 4; k++) {
        const z = -2 + k * 1.1;
        add(g, BX(3.6, 0.16, 0.6), "#7a5030", -0.4, 0.08, z);
        for (let p = 0; p < 7; p++) {
          const x = -2 + p * 0.53;
          if (k % 2) add(g, CO(0.07, 0.25, 6), "#F6B85B", x, 0.2, z).rotation.x = Math.PI;
          add(g, SP(0.12, 6), k === 2 ? "#e0655a" : "#5aa84a", x, 0.28, z, false);
        }
      }
      // Shed and a watering can.
      add(g, RB(1.2, 1.1, 1, 0.05), "#A8CDAF", 2.8, 0.55, -1.2);
      add(
        g,
        G("roofS", () => prism(1.4, 0.5, 1.2)),
        roofM("#e0655a"),
        2.8,
        1.1,
        -1.2,
      ).rotation.y = Math.PI / 2;
      add(g, CYL(0.15, 0.17, 0.3, 10), "#6aa0c8", 2.4, 0.15, 1.6);
      add(g, CYL(0.03, 0.03, 0.4, 6), "#6aa0c8", 2.62, 0.3, 1.6).rotation.z = -1;
      return [
        [-0.4, -0.35, 2.4],
        [2.8, -1.2, 1],
      ];
    },
    kampvuur(g) {
      patch(g, 4, "#d9c9a0");
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        add(g, SP(0.16, 6), "#9a9a9a", Math.sin(a) * 0.7, 0.08, Math.cos(a) * 0.7);
      }
      for (const a of [0, 1.05, 2.1])
        add(g, CYL(0.07, 0.07, 1, 6), "#7a5030", 0, 0.12, 0).rotation.set(Math.PI / 2, 0, a);
      const FIRE = new THREE.MeshLambertMaterial({
        color: "#F6B85B",
        emissive: "#ff8a3a",
        emissiveIntensity: 0.9,
      });
      const FIRE2 = new THREE.MeshLambertMaterial({
        color: "#f7d54a",
        emissive: "#ffd27a",
        emissiveIntensity: 0.9,
      });
      const f1 = add(g, CO(0.32, 0.8, 8), FIRE, 0, 0.5, 0, false);
      const f2 = add(g, CO(0.18, 0.5, 8), FIRE2, 0.05, 0.42, 0.05, false);
      anim.push((t) => {
        f1.scale.y = 1 + Math.sin(t * 9) * 0.15;
        f2.scale.y = 1 + Math.sin(t * 13 + 1) * 0.2;
        f1.rotation.y = t;
      });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const l = add(g, CYL(0.2, 0.2, 1.3, 10), "#8a5a35", Math.sin(a) * 2, 0.2, Math.cos(a) * 2);
        l.rotation.set(0, a, Math.PI / 2);
      }
      return [[0, 0, 1]];
    },
  };

  /** A wooden sign with the name of the place. */
  function sign(text: string) {
    const t = tex(512, (c) => {
      c.clearRect(0, 0, 512, 512);
      c.fillStyle = "#F6F4EF";
      c.strokeStyle = "#141414";
      c.lineWidth = 10;
      c.beginPath();
      c.roundRect(14, 176, 484, 140, 46);
      c.fill();
      c.stroke();
      c.fillStyle = "#141414";
      c.font = "bold 58px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, 256, 248, 450);
    });
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }),
    );
    s.scale.set(4, 4, 1);
    return s;
  }
  const FT: Record<string, T.Texture> = {};
  const faceT = (eye: string) =>
    (FT[eye] ??= tex(128, (g) => {
      for (const ex of [37, 91]) {
        g.fillStyle = "#141414";
        g.beginPath();
        g.ellipse(ex, 62, 17, 22, 0, 0, 7);
        g.fill();
        g.fillStyle = eye;
        g.beginPath();
        g.ellipse(ex, 69, 12.5, 14, 0, 0, 7);
        g.fill();
        g.fillStyle = "#141414";
        g.beginPath();
        g.ellipse(ex, 69, 7, 9.5, 0, 0, 7);
        g.fill();
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(ex - 6, 53, 6.5, 0, 7);
        g.fill();
        g.beginPath();
        g.arc(ex + 5, 76, 3, 0, 7);
        g.fill();
      }
      g.fillStyle = "rgba(242,140,170,.55)";
      g.beginPath();
      g.ellipse(17, 92, 11, 6, 0, 0, 7);
      g.ellipse(111, 92, 11, 6, 0, 0, 7);
      g.fill();
      g.strokeStyle = "#4A3328";
      g.lineWidth = 3.5;
      g.lineCap = "round";
      g.beginPath();
      g.arc(64, 92, 7, 0.35, 2.8);
      g.stroke();
    }));
  const facePlane = G("facep", () => new THREE.PlaneGeometry(0.46, 0.46));
  const faceMats: Record<string, T.Material> = {};

  function hair(hg: T.Group, st: string, m: T.Material) {
    add(hg, RB(0.68, 0.26, 0.62, 0.12), m, 0, 0.2, -0.01);
    add(hg, RB(0.58, 0.11, 0.1, 0.045), m, 0, 0.115, 0.27);
    if (st === "bob" || st === "long" || st === "pigtails") {
      for (const s of [-1, 1]) add(hg, RB(0.1, 0.44, 0.52, 0.05), m, s * 0.33, -0.02, -0.02);
      add(hg, RB(0.66, 0.48, 0.12, 0.06), m, 0, -0.02, -0.27);
    }
    if (st === "long") add(hg, RB(0.62, 0.52, 0.14, 0.07), m, 0, -0.4, -0.24);
    if (st === "bun") add(hg, SP(0.16, 10), m, 0, 0.38, -0.08);
    if (st === "puffs") for (const s of [-1, 1]) add(hg, SP(0.18, 10), m, s * 0.33, 0.24, -0.04);
    if (st === "pigtails")
      for (const s of [-1, 1]) {
        add(hg, SP(0.1, 8), m, s * 0.37, -0.06, -0.06);
        add(hg, RB(0.13, 0.32, 0.13, 0.06), m, s * 0.39, -0.3, -0.06);
      }
    if (st === "spiky")
      for (let k = 0; k < 5; k++)
        add(hg, CO(0.09, 0.24, 5), m, -0.24 + k * 0.12, 0.37, -0.02).rotation.z = (k - 2) * -0.3;
    if (st === "short")
      for (const s of [-1, 1]) add(hg, RB(0.08, 0.22, 0.42, 0.04), m, s * 0.32, 0.07, -0.06);
  }

  type Walker = {
    g: T.Group;
    b: T.Group;
    lg: T.Group[];
    ar: T.Group[];
    hg: T.Group;
    heart: T.Sprite | null;
    x: number;
    z: number;
    yaw: number;
    tx: number;
    tz: number;
    wait: number;
    walking: boolean;
    live: boolean;
    speed: number;
    seed: number;
    keep: [number, number, number][];
  };

  // A free spot in the resident's own place.
  function target(w: Walker): [number, number] {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2,
        d = 0.6 + Math.sqrt(Math.random()) * (ZONE_R - 0.6);
      const x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      if (!w.keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr + 0.25)) return [x, z];
    }
    return [0, ZONE_R - 0.4];
  }

  function resident(
    f: VillageFigure,
    i: number,
    parent: T.Group,
    keep: [number, number, number][],
  ) {
    const skin = pick(LOOK.skin, i, 1);
    const st = pick(LOOK.st, i, 2);
    const shirt = pick(LOOK.shirt, i, 3);
    const pants = pick(LOOK.pants, i, 4);
    const eye = pick(LOOK.eye, i, 5);
    const skirt = rand(i, 6) < 0.35;
    const g = new THREE.Group();
    const b = new THREE.Group();
    g.add(b);
    const lg: T.Group[] = [];
    const ar: T.Group[] = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * 0.1, 0.34, 0);
      b.add(p);
      add(p, RB(0.15, 0.26, 0.16, 0.05), skirt ? skin : pants, 0, -0.12, 0);
      add(p, RB(0.17, 0.1, 0.25, 0.04), skirt ? pants : "#141414", 0, -0.29, 0.03);
      lg.push(p);
    }
    add(b, RB(0.42, 0.38, 0.3, 0.1), shirt, 0, 0.54, 0);
    if (skirt) add(b, CO(0.3, 0.3, 14), pants, 0, 0.42, 0);
    else add(b, RB(0.4, 0.12, 0.28, 0.05), pants, 0, 0.38, 0);
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * 0.27, 0.68, 0);
      b.add(p);
      add(p, RB(0.12, 0.28, 0.12, 0.05), shirt, 0, -0.12, 0);
      add(p, SP(0.07, 8), skin, 0, -0.28, 0);
      ar.push(p);
    }
    const hg = new THREE.Group();
    hg.position.y = 1.03;
    b.add(hg);
    add(hg, RB(0.62, 0.56, 0.56, 0.14, 5), skin, 0, 0, 0);
    const fp = new THREE.Mesh(
      facePlane,
      (faceMats[eye] ??= new THREE.MeshLambertMaterial({ map: faceT(eye), transparent: true })),
    );
    fp.position.set(0, -0.03, 0.281);
    hg.add(fp);
    hair(hg, st, M(pick(LOOK.hair, i, 7)));
    // Coaches wear a graduation cap, teachers glasses, today's new residents a party hat.
    if (f.kind === "coach") {
      add(hg, BX(0.62, 0.05, 0.62), "#141414", 0, 0.42, 0).rotation.y = Math.PI / 4;
      add(hg, CYL(0.2, 0.22, 0.12, 12), "#141414", 0, 0.36, 0);
      add(hg, SP(0.04, 6), "#F6B85B", 0.22, 0.38, 0.22, false);
    } else if (f.isNew) {
      add(hg, CO(0.17, 0.42, 14), "#F2A7BE", 0.05, 0.55, 0);
      add(hg, SP(0.06, 8), "#F6B85B", 0.05, 0.78, 0, false);
    }
    if (f.kind === "leraar") {
      for (const s of [-1, 1])
        add(
          hg,
          G("tor2", () => new THREE.TorusGeometry(0.078, 0.014, 6, 16)),
          "#141414",
          s * 0.088,
          -0.03,
          0.3,
          false,
        );
      add(hg, BX(0.05, 0.014, 0.01), "#141414", 0, -0.02, 0.3, false);
    }
    let heart: T.Sprite | null = null;
    if (f.live) {
      heart = new THREE.Sprite(HEARTM);
      heart.scale.set(0.9, 0.9, 1);
      heart.position.y = 2.05;
      g.add(heart);
    }
    g.scale.setScalar(f.kind === "ouder" ? 0.95 : 0.78);
    parent.add(g);
    const w: Walker = {
      g,
      b,
      lg,
      ar,
      hg,
      heart,
      x: 0,
      z: 0,
      yaw: rand(i, 10) * Math.PI * 2,
      tx: 0,
      tz: 0,
      wait: rand(i, 8) * 4,
      walking: false,
      live: f.live,
      speed: f.live ? 0.9 : 0.5 + rand(i, 9) * 0.3,
      seed: i,
      keep,
    };
    [w.x, w.z] = target(w);
    [w.tx, w.tz] = target(w);
    return w;
  }

  /* ---------- places are built when you come near (so a big village stays quick) ---------- */
  // Residents are shuffled over the open places, so every place has a mix of people.
  const order = figures.map((_, i) => i).sort((a, b) => rand(a, 42) - rand(b, 42));
  const byZone: number[][] = Array.from({ length: open }, () => []);
  order.forEach((fi, k) =>
    byZone[Math.min(open - 1, Math.floor((k * open) / figures.length))]!.push(fi),
  );

  type Zone = { g: T.Group; walkers: Walker[] };
  const zones: (Zone | null)[] = Array.from({ length: stops }, () => null);
  function ensure(i: number): Zone {
    const have = zones[i];
    if (have) return have;
    const g = new THREE.Group();
    g.position.set(centres[i]!.x, 0, centres[i]!.z);
    scene.add(g);
    const walkers: Walker[] = [];
    if (i < open) {
      const z = zoneAt(i);
      patch(g, 5.4, "#9bd975", 0.006);
      const keep = BUILD[z.id](g, i);
      for (const fi of byZone[i]!) walkers.push(resident(figures[fi]!, fi, g, keep));
    } else {
      // The clearing that is still waiting for its residents.
      patch(g, 3, "#9bd975", 0.006);
      add(g, CYL(0.07, 0.08, 1.6, 6), WOOD, 0, 0.8, 0);
      add(g, BX(1.3, 0.4, 0.08), WOOD, 0.3, 1.35, 0);
      const s = sign(`Nog ${plan.next.remaining} tot ${plan.next.emoji} ${plan.next.name}`);
      s.position.set(0, 3.4, 0);
      g.add(s);
    }
    return (zones[i] = { g, walkers });
  }

  /* ---------- camera: swipe along the trail from place to place ---------- */
  const cam = {
    f: 0,
    goal: 0,
    zoom: 1.15,
    drag: null as null | { x: number; f: number },
  };
  let shown = -1;
  const focus = (f: number) => {
    const a = Math.max(0, Math.min(stops - 1, Math.floor(f)));
    const b = Math.min(stops - 1, a + 1);
    const t = Math.max(0, Math.min(1, f - a));
    return {
      x: centres[a]!.x + (centres[b]!.x - centres[a]!.x) * t,
      z: centres[a]!.z + (centres[b]!.z - centres[a]!.z) * t,
    };
  };
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight;
    R.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  function placeCam(t: number) {
    const p = focus(cam.f);
    const d = 17 * cam.zoom;
    const yaw = 0.45 + Math.sin(t * 0.12) * 0.12;
    const pitch = 0.78;
    camera.position.set(
      p.x + Math.sin(yaw) * Math.cos(pitch) * d,
      Math.sin(pitch) * d,
      p.z + Math.cos(yaw) * Math.cos(pitch) * d,
    );
    camera.lookAt(p.x, 0.6, p.z);
    sun.position.set(p.x - 8, 20, p.z + 10);
    sun.target.position.set(p.x, 0, p.z);
    const sc = sun.shadow.camera;
    const r = 12 * Math.max(1, cam.zoom);
    sc.left = sc.bottom = -r;
    sc.right = sc.top = r;
    sc.far = 60;
    sc.updateProjectionMatrix();
  }
  const cv = R.domElement;
  const down = (e: PointerEvent) => {
    cv.setPointerCapture(e.pointerId);
    cam.drag = { x: e.clientX, f: cam.f };
  };
  const move = (e: PointerEvent) => {
    if (!cam.drag) return;
    const f = cam.drag.f - (e.clientX - cam.drag.x) / Math.max(200, el.clientWidth * 0.55);
    cam.f = cam.goal = Math.max(-0.3, Math.min(stops - 0.7, f));
  };
  const up = () => {
    if (!cam.drag) return;
    cam.drag = null;
    cam.goal = Math.max(0, Math.min(stops - 1, Math.round(cam.f)));
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    cam.zoom = Math.max(0.5, Math.min(2.6, cam.zoom * (e.deltaY > 0 ? 1.08 : 0.92)));
  };
  cv.addEventListener("pointerdown", down);
  cv.addEventListener("pointermove", move);
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", wheel, { passive: false });
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();

  let frame = 0;
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (!cam.drag) cam.f += (cam.goal - cam.f) * Math.min(1, dt * 5);
    const at = Math.max(0, Math.min(stops - 1, Math.round(cam.f)));
    if (at !== shown) {
      shown = at;
      onZone(at);
    }
    placeCam(t);
    // Only the places near you are drawn and moving.
    const reach = 1 + Math.ceil(cam.zoom);
    for (let i = 0; i < stops; i++) {
      const near = Math.abs(i - cam.f) <= reach;
      if (near) ensure(i);
      const z = zones[i];
      if (z) z.g.visible = near;
    }
    for (const fn of anim) fn(t);
    for (let zi = 0; zi < stops; zi++) {
      const zone = zones[zi];
      if (!zone || !zone.g.visible) continue;
      for (const w of zone.walkers) {
        if (w.wait > 0) {
          w.wait -= dt;
          w.walking = false;
          // Standing still, they turn to look at you.
          let dy = 0.45 - w.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          w.yaw += dy * Math.min(1, dt * 2);
        } else {
          const dx = w.tx - w.x,
            dz = w.tz - w.z,
            d = Math.hypot(dx, dz);
          if (d < 0.05) {
            w.wait = w.live ? 0.5 + Math.random() * 2 : 1.5 + Math.random() * 6;
            [w.tx, w.tz] = target(w);
          } else {
            let nx = w.x + (dx / d) * Math.min(d, w.speed * dt),
              nz = w.z + (dz / d) * Math.min(d, w.speed * dt);
            // Step around what stands in the way.
            for (const [kx, kz, kr] of w.keep) {
              const ox = nx - kx,
                oz = nz - kz,
                od = Math.hypot(ox, oz);
              if (od < kr && od > 0) {
                nx = kx + (ox / od) * kr;
                nz = kz + (oz / od) * kr;
              }
            }
            w.x = nx;
            w.z = nz;
            w.walking = true;
            let dy = Math.atan2(dx, dz) - w.yaw;
            dy = Math.atan2(Math.sin(dy), Math.cos(dy));
            w.yaw += dy * Math.min(1, dt * 8);
          }
        }
        const s = w.walking ? Math.sin(t * 11 + w.seed) : 0;
        w.lg[0]!.rotation.x = s * 0.6;
        w.lg[1]!.rotation.x = -s * 0.6;
        w.ar[0]!.rotation.x = -s * 0.7;
        // Residents who are live wave now and then.
        const wave = w.live && !w.walking && Math.sin(t * 0.8 + w.seed) > 0.6;
        w.ar[1]!.rotation.x = wave ? -2.6 : s * 0.7;
        w.ar[1]!.rotation.z = wave ? Math.sin(t * 10) * 0.35 : 0;
        w.b.position.y = w.walking
          ? Math.abs(Math.cos(t * 11 + w.seed)) * 0.06
          : Math.sin(t * 2.2 + w.seed) * 0.012;
        w.hg.rotation.z = w.walking ? 0 : Math.sin(t * 1.3 + w.seed) * 0.05;
        w.g.position.set(w.x, 0, w.z);
        w.g.rotation.y = w.yaw;
        if (w.heart) {
          const beat = 1 + Math.max(0, Math.sin(t * 6 + w.seed)) ** 4 * 0.25;
          w.heart.scale.set(0.9 * beat, 0.9 * beat, 1);
          w.heart.position.y = 2.05 + Math.sin(t * 2 + w.seed) * 0.06;
        }
      }
    }
    R.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  const stop = () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
    cv.removeEventListener("pointerdown", down);
    cv.removeEventListener("pointermove", move);
    cv.removeEventListener("pointerup", up);
    cv.removeEventListener("pointercancel", up);
    cv.removeEventListener("wheel", wheel);
    scene.traverse((o) => {
      const m = o as T.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = (o as T.Sprite).material as T.Material | undefined;
      if (o instanceof THREE.Sprite && mat) mat.dispose();
    });
    for (const m of Object.values(MC)) m.dispose();
    for (const t of textures) t.dispose();
    R.dispose();
    cv.remove();
  };
  return {
    stop,
    zoom: (f) => (cam.zoom = Math.max(0.5, Math.min(2.6, cam.zoom * f))),
    go: (i) => (cam.goal = Math.max(0, Math.min(stops - 1, i))),
  };
}

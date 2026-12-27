import { useEffect, useRef } from "react";
import type * as T from "three";
import { rand, type Kind } from "@/lib/village";

/**
 * The living village in Beheer → Ceritadorp, in the style of the Cerita Dorp game: houses, trees,
 * a cobbled square with a fountain, and one resident per account walking around. Residents who
 * have the app open walk on the square with a pink heart above their head. Only for watching.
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

const pick = <V,>(a: readonly V[], i: number, salt: number): V =>
  a[Math.floor(rand(i, salt) * a.length) % a.length]!;

export function Village3D({ figures }: { figures: VillageFigure[] }) {
  const host = useRef<HTMLDivElement>(null);
  const ctl = useRef<{ stop: () => void; zoom: (f: number) => void } | null>(null);
  const key = figures.map((f) => `${f.kind[0]}${f.isNew ? 1 : 0}${f.live ? 1 : 0}`).join("");

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    void import("three").then((THREE) => {
      if (cancelled) return;
      ctl.current = buildVillage(THREE, el, figures);
    });
    return () => {
      cancelled = true;
      ctl.current?.stop();
      ctl.current = null;
    };
    // Rebuild only when who is where changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const btn =
    "grid size-10 place-items-center rounded-2xl border-2 border-[#141414] bg-[#F6F4EF] text-xl font-bold text-[#141414] shadow-[0_3px_0_#141414]";
  return (
    <div className="relative">
      <div className="absolute bottom-3 right-3 z-10 grid gap-2">
        <button
          type="button"
          className={btn}
          aria-label="Inzoomen"
          onClick={() => ctl.current?.zoom(0.8)}
        >
          +
        </button>
        <button
          type="button"
          className={btn}
          aria-label="Uitzoomen"
          onClick={() => ctl.current?.zoom(1.25)}
        >
          −
        </button>
      </div>
      <div
        ref={host}
        className="relative aspect-[4/3] w-full touch-none select-none sm:aspect-[16/10]"
        style={{ background: SKY }}
        role="img"
        aria-label={`Ceritadorp met ${figures.length} bewoners, van wie ${figures.filter((f) => f.live).length} nu op het plein`}
      />
    </div>
  );
}

function buildVillage(
  THREE: typeof T,
  el: HTMLDivElement,
  figures: VillageFigure[],
): { stop: () => void; zoom: (f: number) => void } {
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

  /* ---------- the layout grows with the village ---------- */
  const nLive = figures.filter((f) => f.live).length;
  const nHome = figures.length - nLive;
  const houses = Math.max(3, Math.min(40, Math.ceil(figures.length / 4)));
  const plazaR = 3.2 + Math.sqrt(nLive) * 0.5;
  const meadowW = Math.max(3, Math.sqrt(nHome) * 0.75);
  const ringR = Math.max(plazaR + meadowW + 1.5, (Math.min(houses, 24) * 2.7) / (2 * Math.PI));
  const outerR = ringR + (houses > 24 ? 3.4 : 0) + 2.2;
  const worldR = outerR + 10;

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(worldR + 30, 64),
    new THREE.MeshLambertMaterial({ map: grassTex }),
  );
  grassTex.repeat.set((worldR + 30) / 2, (worldR + 30) / 2);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(plazaR, 48),
    new THREE.MeshLambertMaterial({ map: cobTex }),
  );
  cobTex.repeat.set(plazaR / 1.2, plazaR / 1.2);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  scene.add(plaza);
  // Cobbled paths from the square to the edge of the village.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const len = outerR - plazaR + 1;
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, len),
      new THREE.MeshLambertMaterial({ map: cobTex }),
    );
    path.rotation.x = -Math.PI / 2;
    path.rotation.z = -a;
    const mid = plazaR + len / 2 - 0.5;
    path.position.set(Math.sin(a) * mid, 0.015, Math.cos(a) * mid);
    path.receiveShadow = true;
    scene.add(path);
  }

  // Fountain with a heart, and lanterns around the square.
  {
    const g = new THREE.Group();
    scene.add(g);
    const st = M("#e3ddd2");
    add(g, CYL(0.92, 0.98, 0.34, 28), st, 0, 0.17, 0);
    const rim = add(
      g,
      G("torus", () => new THREE.TorusGeometry(0.9, 0.08, 8, 28)),
      "#f1ece3",
      0,
      0.34,
      0,
    );
    rim.rotation.x = Math.PI / 2;
    add(g, CYL(0.84, 0.84, 0.02, 28), WATER, 0, 0.3, 0, false);
    add(g, CYL(0.1, 0.15, 0.7, 10), st, 0, 0.6, 0);
    add(g, CYL(0.38, 0.14, 0.16, 18), st, 0, 0.98, 0);
    add(g, CYL(0.32, 0.32, 0.02, 18), WATER, 0, 1.05, 0, false);
    const h = new THREE.Sprite(HEARTM);
    h.scale.set(0.7, 0.7, 1);
    h.position.y = 1.5;
    g.add(h);
  }
  const lamps = Math.max(4, Math.round(plazaR * 1.6));
  for (let k = 0; k < lamps; k++) {
    const a = (k / lamps) * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(Math.sin(a) * (plazaR - 0.25), 0, Math.cos(a) * (plazaR - 0.25));
    scene.add(g);
    const pm = M("#2f4f45");
    add(g, CYL(0.11, 0.14, 0.16, 10), pm, 0, 0.08, 0);
    add(g, CYL(0.035, 0.05, 1.25, 8), pm, 0, 0.7, 0);
    add(g, BX(0.24, 0.03, 0.24), pm, 0, 1.29, 0);
    add(g, BX(0.2, 0.24, 0.2), LAMP, 0, 1.42, 0, false);
    add(g, CO(0.19, 0.14, 4), pm, 0, 1.61, 0).rotation.y = Math.PI / 4;
  }

  // Houses on one or two rings, facing the square, with a small garden.
  const doors: { x: number; z: number }[] = [];
  for (let i = 0; i < houses; i++) {
    const outer = houses > 24 && i >= 24;
    const n = outer ? houses - 24 : Math.min(houses, 24);
    const j = outer ? i - 24 : i;
    const a = (j / n) * Math.PI * 2 + (outer ? Math.PI / n : 0) + 0.2;
    const r = outer ? ringR + 3.4 : ringR;
    const g = new THREE.Group();
    g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    g.rotation.y = a + Math.PI;
    scene.add(g);
    const c = i % 5;
    add(g, RB(1.62, 1.25, 1.4, 0.06), WALLS[c]!, 0, 0.625, 0);
    add(g, BX(1.7, 0.14, 1.48), "#d9cfc0", 0, 0.07, 0);
    add(g, BX(1.66, 0.06, 1.44), "#ffffff", 0, 1.24, 0);
    const rf = add(
      g,
      G("roofH", () => prism(1.8, 0.62, 1.95)),
      roofM(ROOFS[(c + i) % 5]!),
      0,
      1.25,
      0,
    );
    rf.rotation.y = Math.PI / 2;
    add(g, BX(2.0, 0.06, 0.08), "#ffffff", 0, 1.86, 0);
    add(g, BX(0.2, 0.44, 0.2), "#a26b5a", 0.45, 1.7, -0.25);
    add(g, RB(0.38, 0.72, 0.08, 0.03), "#4A3328", 0, 0.36, 0.7);
    add(g, SP(0.035, 6), "#F6B85B", 0.11, 0.36, 0.75, false);
    for (const sx of [-0.5, 0.5]) {
      add(g, BX(0.36, 0.36, 0.05), "#ffffff", sx, 0.78, 0.705, false);
      add(g, BX(0.27, 0.27, 0.02), WIN, sx, 0.78, 0.735, false);
      add(g, BX(0.42, 0.08, 0.14), "#4A3328", sx, 0.57, 0.77, false);
      for (let k = 0; k < 3; k++)
        add(g, SP(0.055, 6), FLC[(k + i) % 6]!, sx - 0.12 + k * 0.12, 0.64, 0.77, false);
    }
    const dr = r - 1.1;
    doors.push({ x: Math.sin(a) * dr, z: Math.cos(a) * dr });
  }

  // Trees, bushes and flowers: the forest around the village (instanced, so it stays quick).
  {
    const r = mul(3);
    const pos: [number, number, number][] = [];
    for (let i = 0; i < 900; i++) {
      const a = r() * Math.PI * 2;
      const d = outerR + 1.2 + Math.sqrt(r()) * (worldR + 14 - outerR);
      const x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      // Leave the paths open.
      const onPath = [0, 1, 2, 3].some((k) => {
        const pa = (k / 4) * Math.PI * 2 + 0.4;
        const along = x * Math.sin(pa) + z * Math.cos(pa);
        const across = Math.abs(x * Math.cos(pa) - z * Math.sin(pa));
        return along > 0 && across < 1.2 && d < outerR + 4;
      });
      if (!onPath) pos.push([x, z, 0.8 + r() * 0.5]);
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
    // Flowers in the meadow.
    const fl = 40 + Math.round(meadowW * 12);
    for (let i = 0; i < fl; i++) {
      const a = r() * Math.PI * 2;
      const d = plazaR + 0.6 + r() * (ringR - plazaR - 1.6);
      add(
        scene,
        CYL(0.014, 0.014, 0.18, 4),
        "#3f8f3b",
        Math.sin(a) * d,
        0.09,
        Math.cos(a) * d,
        false,
      );
      add(scene, SP(0.065, 8), FLC[i % 6]!, Math.sin(a) * d, 0.2, Math.cos(a) * d, false);
    }
  }

  /* ---------- residents ---------- */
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
  };
  const walkers: Walker[] = [];

  // A spot to walk to: live residents stay on the square, the others stroll through the village.
  function target(w: Walker) {
    if (w.live) {
      const a = Math.random() * Math.PI * 2;
      const d = 1.4 + Math.random() * (plazaR - 2);
      return [Math.sin(a) * d, Math.cos(a) * d] as const;
    }
    if (Math.random() < 0.25 && doors.length) {
      const d = doors[Math.floor(Math.random() * doors.length)]!;
      return [d.x, d.z] as const;
    }
    const a = Math.random() * Math.PI * 2;
    const d = plazaR + 0.6 + Math.random() * (ringR - plazaR - 1.8);
    return [Math.sin(a) * d, Math.cos(a) * d] as const;
  }

  figures.forEach((f, i) => {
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
    // What kind of resident: coaches wear a graduation cap, teachers glasses, today's new ones a party hat.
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
    scene.add(g);
    const w: Walker = {
      g,
      b,
      lg,
      ar,
      hg,
      heart,
      x: 0,
      z: 0,
      yaw: 0,
      tx: 0,
      tz: 0,
      wait: rand(i, 8) * 4,
      walking: false,
      live: f.live,
      speed: f.live ? 1.1 : 0.55 + rand(i, 9) * 0.3,
      seed: i,
    };
    const [x, z] = target(w);
    w.x = x;
    w.z = z;
    w.yaw = rand(i, 10) * Math.PI * 2;
    [w.tx, w.tz] = target(w);
    walkers.push(w);
  });

  /* ---------- camera: slowly turning, drag to look around ---------- */
  const cam = {
    yaw: 0.6,
    pitch: 0.72,
    zoom: 1,
    drag: null as null | { x: number; y: number; yaw: number; pitch: number },
    spin: true,
  };
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight;
    R.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  function placeCam() {
    const d = (outerR * 2.2 + 6) * cam.zoom;
    const cp = Math.cos(cam.pitch);
    camera.position.set(
      Math.sin(cam.yaw) * cp * d,
      Math.sin(cam.pitch) * d,
      Math.cos(cam.yaw) * cp * d,
    );
    camera.lookAt(0, 0.4, 0);
    sun.position.set(-outerR * 0.6, outerR * 1.6 + 8, outerR * 0.8);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -(outerR + 4);
    sc.right = sc.top = outerR + 4;
    sc.far = outerR * 4 + 40;
    sc.updateProjectionMatrix();
  }
  const cv = R.domElement;
  const down = (e: PointerEvent) => {
    cv.setPointerCapture(e.pointerId);
    cam.drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
    cam.spin = false;
  };
  const move = (e: PointerEvent) => {
    if (!cam.drag) return;
    cam.yaw = cam.drag.yaw - (e.clientX - cam.drag.x) * 0.008;
    cam.pitch = Math.max(0.35, Math.min(1.35, cam.drag.pitch + (e.clientY - cam.drag.y) * 0.006));
  };
  const up = () => {
    cam.drag = null;
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    cam.zoom = Math.max(0.35, Math.min(1.4, cam.zoom * (e.deltaY > 0 ? 1.08 : 0.92)));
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
    if (cam.spin) cam.yaw += dt * 0.05;
    placeCam();
    for (const w of walkers) {
      if (w.wait > 0) {
        w.wait -= dt;
        w.walking = false;
      } else {
        const dx = w.tx - w.x,
          dz = w.tz - w.z,
          d = Math.hypot(dx, dz);
        if (d < 0.05) {
          w.wait = w.live ? 0.5 + Math.random() * 2 : 1.5 + Math.random() * 6;
          [w.tx, w.tz] = target(w);
        } else {
          // Step around the fountain.
          let sx = (dx / d) * Math.min(d, w.speed * dt),
            sz = (dz / d) * Math.min(d, w.speed * dt);
          const fr = Math.hypot(w.x + sx, w.z + sz);
          if (fr < 1.25) {
            const nx = (w.x + sx) / fr,
              nz = (w.z + sz) / fr;
            sx = nx * 1.25 - w.x;
            sz = nz * 1.25 - w.z;
          }
          w.x += sx;
          w.z += sz;
          w.walking = true;
          const ty = Math.atan2(dx, dz);
          let dy = ty - w.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          w.yaw += dy * Math.min(1, dt * 8);
        }
      }
      const s = w.walking ? Math.sin(t * 11 + w.seed) : 0;
      w.lg[0]!.rotation.x = s * 0.6;
      w.lg[1]!.rotation.x = -s * 0.6;
      w.ar[0]!.rotation.x = -s * 0.7;
      // Live residents wave now and then while they stand on the square.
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
    R.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  const zoom = (f: number) => {
    cam.zoom = Math.max(0.35, Math.min(1.4, cam.zoom * f));
  };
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
    });
    for (const m of Object.values(MC)) m.dispose();
    for (const t of textures) t.dispose();
    R.dispose();
    cv.remove();
  };
  return { stop, zoom };
}

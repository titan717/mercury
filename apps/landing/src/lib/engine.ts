/* Loads the Rust ASCII engine (public/engine.wasm, built from ./engine).
   If WebAssembly is unavailable, a TypeScript port of the same rasterizer
   takes over so the hero never goes dark. */

export const RAMP = " .,-~:;=!*#$@";

export interface AsciiEngine {
  kind: "wasm" | "js";
  resize(cols: number, rows: number): void;
  render(t: number, rx: number, ry: number, spread: number, aspect: number): void;
  shift(f: number): void;
  glyph: Uint8Array;
  light: Uint8Array;
  cols: number;
  rows: number;
}

interface WasmExports {
  memory: WebAssembly.Memory;
  glyph_ptr(): number;
  light_ptr(): number;
  resize(c: number, r: number): number;
  render(t: number, rx: number, ry: number, s: number, a: number): number;
  set_shift(f: number): void;
}

let pending: Promise<AsciiEngine> | null = null;

export function loadEngine(): Promise<AsciiEngine> {
  if (!pending) pending = boot();
  return pending;
}

async function boot(): Promise<AsciiEngine> {
  try {
    if (typeof WebAssembly === "undefined") throw new Error("no wasm");
    const res = await fetch(new URL("engine.wasm", document.baseURI).href);
    if (!res.ok) throw new Error("engine fetch " + res.status);
    const { instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {});
    const x = instance.exports as unknown as WasmExports;
    const eng: AsciiEngine = {
      kind: "wasm",
      cols: 96,
      rows: 48,
      glyph: new Uint8Array(0),
      light: new Uint8Array(0),
      resize(c, r) {
        const n = x.resize(c, r);
        this.cols = Math.min(Math.max(c, 8), 240);
        this.rows = Math.min(Math.max(r, 4), 120);
        this.glyph = new Uint8Array(x.memory.buffer, x.glyph_ptr(), n);
        this.light = new Uint8Array(x.memory.buffer, x.light_ptr(), n);
      },
      render(t, rx, ry, s, a) {
        x.render(t, rx, ry, s, a);
      },
      shift(f) {
        x.set_shift(f);
      },
    };
    eng.resize(96, 48);
    return eng;
  } catch {
    return jsEngine();
  }
}

/* ---- TypeScript fallback: same maths as engine/src/lib.rs ---- */
function jsEngine(): AsciiEngine {
  let cols = 96;
  let rows = 48;
  let glyph = new Uint8Array(cols * rows);
  let light = new Uint8Array(cols * rows);
  let z = new Float32Array(cols * rows);
  let shift = 0;
  const L = norm([-0.45, 0.62, -0.64]);

  function euler(ax: number, ay: number, az: number) {
    const sx = Math.sin(ax), cx = Math.cos(ax), sy = Math.sin(ay), cy = Math.cos(ay), sz = Math.sin(az), cz = Math.cos(az);
    return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
  }
  function mul(a: number[], b: number[]) {
    const r = new Array(9).fill(0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    return r;
  }
  function ap(m: number[], x: number, y: number, w: number): [number, number, number] {
    return [m[0] * x + m[1] * y + m[2] * w, m[3] * x + m[4] * y + m[5] * w, m[6] * x + m[7] * y + m[8] * w];
  }
  function norm(v: number[]) {
    const m = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / m, v[1] / m, v[2] / m];
  }

  const eng: AsciiEngine = {
    kind: "js",
    cols,
    rows,
    glyph,
    light,
    resize(c, r) {
      cols = Math.min(Math.max(c, 8), 240);
      rows = Math.min(Math.max(r, 4), 120);
      glyph = new Uint8Array(cols * rows);
      light = new Uint8Array(cols * rows);
      z = new Float32Array(cols * rows);
      this.cols = cols;
      this.rows = rows;
      this.glyph = glyph;
      this.light = light;
    },
    shift(f) {
      shift = f;
    },
    render(t, rx, ry, spread, aspect) {
      glyph.fill(0);
      light.fill(0);
      z.fill(0);
      const cx = cols / 2 + shift * cols, cy = rows / 2;
      const scale = Math.min(cols * 0.5, rows * 0.5 * aspect) * 2.05;
      const world = euler(rx + Math.sin(t * 0.21) * 0.18, ry + t * 0.32, Math.sin(t * 0.13) * 0.1);
      const k = Math.max(cols / 96, 0.6);
      const nMaj = Math.floor(300 * k), nMin = Math.floor(20 * Math.min(k, 1.6));
      const plot = (p: number[], n: number[], boost: number) => {
        const zz = p[2] + 4.2;
        if (zz <= 0.1) return;
        const ooz = 1 / zz;
        const sx = cx + p[0] * scale * ooz, sy = cy - (p[1] * scale * ooz) / aspect;
        if (sx < 0 || sy < 0) return;
        const ix = sx | 0, iy = sy | 0;
        if (ix >= cols || iy >= rows) return;
        const i = iy * cols + ix;
        if (ooz <= z[i]) return;
        z[i] = ooz;
        const lam = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
        const rim = 1 - Math.min(Math.abs(n[2]), 1);
        const l = Math.min(1, Math.max(0, (0.12 + 0.78 * Math.max(lam, 0) + 0.35 * rim * rim) * boost));
        glyph[i] = 1 + Math.round(l * 11);
        light[i] = l * 255;
      };
      for (let ring = 0; ring < 3; ring++) {
        const az = (ring * Math.PI) / 3 * spread + t * 0.05;
        const tilt = 1.12 + 0.08 * Math.sin(t * 0.7 + ring * 2.1);
        const m = mul(world, euler(tilt * spread + (1 - spread) * 1.3, 0, az));
        const pulse = (((t * 0.16 + ring / 3) % 1) + 1) % 1 * Math.PI * 2;
        for (let a = 0; a < nMaj; a++) {
          const th = (a / nMaj) * Math.PI * 2;
          let d = Math.abs(th - pulse);
          if (d > Math.PI) d = Math.PI * 2 - d;
          const boost = 1 + 0.9 * (1 - Math.min(d * 3.2, 1));
          const st = Math.sin(th), ct = Math.cos(th);
          for (let b = 0; b < nMin; b++) {
            const ph = (b / nMin) * Math.PI * 2;
            const sp = Math.sin(ph), cp = Math.cos(ph);
            const rr = 1 + 0.15 * cp;
            const n = norm([(cp * ct) / 0.15, (cp * st) / 0.15, sp / 0.055]);
            plot(ap(m, rr * ct, rr * st, 0.055 * sp), ap(m, n[0], n[1], n[2]), boost);
          }
        }
      }
      const rc = 0.26 + 0.015 * Math.sin(t * 1.7);
      const nLat = Math.floor(30 * k), nLon = Math.floor(60 * k);
      for (let a = 0; a < nLat; a++) {
        const th = ((a + 0.5) / nLat) * Math.PI;
        for (let b = 0; b < nLon; b++) {
          const ph = (b / nLon) * Math.PI * 2;
          const wn = ap(world, Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
          plot([wn[0] * rc, wn[1] * rc, wn[2] * rc], wn, 1.05);
        }
      }
    },
  };
  return eng;
}

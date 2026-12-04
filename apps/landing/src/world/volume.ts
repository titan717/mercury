import * as THREE from "three";

/**
 * A sparse voxel volume and a face mesher with per-corner ambient occlusion.
 * Only faces that touch air are emitted, and every corner is darkened by the
 * blocks around it, which is what gives voxel renders their soft contact shade.
 */
export class Volume {
  private cells = new Map<number, number>();
  minY = Infinity;
  maxY = -Infinity;

  private static key(x: number, y: number, z: number) {
    return ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);
  }

  set(x: number, y: number, z: number, color: number) {
    this.cells.set(Volume.key(x, y, z), color);
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
  }

  get(x: number, y: number, z: number) {
    return this.cells.get(Volume.key(x, y, z));
  }

  has(x: number, y: number, z: number) {
    return this.cells.has(Volume.key(x, y, z));
  }

  delete(x: number, y: number, z: number) {
    this.cells.delete(Volume.key(x, y, z));
  }

  get size() {
    return this.cells.size;
  }

  *entries(): Generator<[number, number, number, number]> {
    for (const [k, c] of this.cells) {
      yield [(k >> 20) - 512, ((k >> 10) & 1023) - 512, (k & 1023) - 512, c];
    }
  }

  /**
   * Build a BufferGeometry of exposed faces. `solid` decides which neighbours
   * hide a face and cast occlusion; by default any voxel in this volume does.
   */
  mesh(opts: { solid?: (x: number, y: number, z: number) => boolean; jitter?: number } = {}) {
    const solid = opts.solid ?? ((x, y, z) => this.has(x, y, z));
    const jitter = opts.jitter ?? 0.035;
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const c = new THREE.Color();
    const AO = [0.42, 0.62, 0.82, 1];

    for (const [x, y, z, hex] of this.entries()) {
      c.setHex(hex);
      // Tiny per-block value shift so large flat areas read as built from blocks.
      const h = hash3(x, y, z);
      const k = 1 + (h - 0.5) * 2 * jitter;
      for (const f of FACES) {
        const nx = x + f.n[0];
        const ny = y + f.n[1];
        const nz = z + f.n[2];
        if (solid(nx, ny, nz)) continue;
        const base = pos.length / 3;
        const ao: number[] = [];
        for (const corner of f.corners) {
          pos.push(x + corner.p[0], y + corner.p[1], z + corner.p[2]);
          nor.push(f.n[0], f.n[1], f.n[2]);
          const s1 = solid(nx + corner.s1[0], ny + corner.s1[1], nz + corner.s1[2]) ? 1 : 0;
          const s2 = solid(nx + corner.s2[0], ny + corner.s2[1], nz + corner.s2[2]) ? 1 : 0;
          const cc = solid(nx + corner.s1[0] + corner.s2[0], ny + corner.s1[1] + corner.s2[1], nz + corner.s1[2] + corner.s2[2]) ? 1 : 0;
          const level = s1 && s2 ? 0 : 3 - (s1 + s2 + cc);
          ao.push(level);
          const a = AO[level] * k * f.shade;
          col.push(c.r * a, c.g * a, c.b * a);
        }
        // Flip the quad diagonal so occlusion interpolates without a crease.
        if (ao[0] + ao[2] > ao[1] + ao[3]) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
}

type Corner = { p: [number, number, number]; s1: [number, number, number]; s2: [number, number, number] };
type Face = { n: [number, number, number]; corners: Corner[]; shade: number };

/** Faces with corners in counter-clockwise order, plus the two side neighbours per corner. */
function face(n: [number, number, number], shade: number): Face {
  const axis = n.findIndex((v) => v !== 0);
  const s = n[axis];
  const u = (axis + 1) % 3;
  const v = (axis + 2) % 3;
  const quad: [number, number][] = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
  const corners = quad.map(([a, b]) => {
    const p: [number, number, number] = [0, 0, 0];
    p[axis] = s > 0 ? 1 : 0;
    p[u] = a;
    p[v] = b;
    const s1: [number, number, number] = [0, 0, 0];
    const s2: [number, number, number] = [0, 0, 0];
    s1[u] = a ? 1 : -1;
    s2[v] = b ? 1 : -1;
    return { p, s1, s2 };
  });
  return { n, corners, shade };
}

// A little directional bias baked in on top of real lighting keeps faces distinct in flat haze.
const FACES: Face[] = [
  face([0, 1, 0], 1),
  face([0, -1, 0], 0.72),
  face([1, 0, 0], 0.94),
  face([-1, 0, 0], 0.86),
  face([0, 0, 1], 0.97),
  face([0, 0, -1], 0.84),
];

export function hash3(x: number, y: number, z: number) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** Deterministic PRNG so every load builds the same world. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 2D value noise in [0,1]. */
export function noise2(x: number, y: number, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const a = hash3(xi, yi, seed);
  const b = hash3(xi + 1, yi, seed);
  const c = hash3(xi, yi + 1, seed);
  const d = hash3(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

import { Volume, hash3, noise2, rng } from "./volume";

/** Palette: pale stone, muted sage, weathered wood, cool water, ember light. */
export const P = {
  grass: [0x9fbf7e, 0xa9c788, 0x94b574, 0xb3cd93],
  grassDark: [0x7f9670, 0x88a078],
  soil: [0xb7aa98, 0xa99c8b],
  stone: [0xc9ccca, 0xbfc3c2, 0xd3d5d2, 0xb3b8b9],
  stoneCool: [0xaab2b8, 0xa0a9b0, 0xb6bdc2, 0x959fa7],
  path: [0xd9d6cc, 0xe0ddd4],
  wood: [0x9a7a5c, 0x8c6d51, 0xa5856a],
  leaf: [0x7fa566, 0x8cb171, 0x71975b, 0x98ba7c],
  wall: [0xeceae4, 0xe4e2dc, 0xf2f0ea],
  roof: [0x8495a3, 0x7b8c9a, 0x8d9dab],
  roofEmber: [0xd8662a, 0xcc5d24],
  metal: [0x8e979d],
} as const;

export type Glow = { x: number; y: number; z: number; strength: number; group: string };

export type Island = {
  solid: Volume;
  water: Volume;
  glow: Glow[];
  /** Point on top of the island where messages land. */
  dock: [number, number, number];
  /** Approximate radius, for framing. */
  radius: number;
};

const pick = (arr: readonly number[], x: number, y: number, z: number) => arr[Math.floor(hash3(x, y, z) * arr.length) % arr.length];

/**
 * A floating island: a noisy disc of grass on soil, with a rock underside that
 * tapers to a point the way the reference islands do.
 */
function rock(v: Volume, r: number, seed: number, depth: number) {
  const top = new Map<string, number>();
  for (let x = -r - 3; x <= r + 3; x++) {
    for (let z = -r - 3; z <= r + 3; z++) {
      const d = Math.hypot(x, z);
      const edge = r + (noise2(x * 0.18, z * 0.18, seed) - 0.5) * r * 0.55;
      if (d > edge) continue;
      // Gentle terraces on top, higher near the middle.
      const lift = Math.round(noise2(x * 0.12 + 7, z * 0.12, seed + 3) * 2.2 * (1 - d / (edge + 1)));
      top.set(`${x},${z}`, lift);
      // Underside: depth shrinks toward the rim, with lumps.
      const t = 1 - d / (edge + 0.5);
      const under = Math.max(1, Math.round(depth * Math.pow(t, 0.85) + (noise2(x * 0.3, z * 0.3, seed + 9) - 0.5) * 3));
      for (let y = -under; y <= lift; y++) {
        let color: number;
        if (y === lift) color = pick(P.grass, x, y, z);
        else if (y >= lift - 1) color = pick(P.soil, x, y, z);
        else if (y > -under * 0.45) color = pick(P.stone, x, y, z);
        else color = pick(P.stoneCool, x, y, z);
        v.set(x, y, z, color);
      }
      // Grass lip hangs one block over the edge in places.
      if (d > edge - 1.2 && hash3(x, 99, z) > 0.55) v.set(x, lift - 1, z, pick(P.grassDark, x, lift - 1, z));
    }
  }
  return top;
}

function topAt(top: Map<string, number>, x: number, z: number) {
  return top.get(`${x},${z}`);
}

function tree(v: Volume, x: number, y: number, z: number, h: number, seed: number) {
  for (let i = 1; i <= h; i++) v.set(x, y + i, z, pick(P.wood, x, y + i, z));
  const cy = y + h + 1;
  const R = 2 + (seed % 2);
  for (let dx = -R; dx <= R; dx++)
    for (let dy = -R + 1; dy <= R; dy++)
      for (let dz = -R; dz <= R; dz++) {
        const d = Math.hypot(dx, dy * 1.2, dz);
        if (d > R + 0.3 - hash3(x + dx, cy + dy, z + dz) * 0.8) continue;
        v.set(x + dx, cy + dy, z + dz, pick(P.leaf, x + dx, cy + dy, z + dz));
      }
}

function box(v: Volume, x0: number, y0: number, z0: number, w: number, h: number, d: number, colors: readonly number[]) {
  for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) for (let z = z0; z < z0 + d; z++) v.set(x, y, z, pick(colors, x, y, z));
}

/** A small house with a pitched roof; windows are returned as glow points. */
function house(v: Volume, glow: Glow[], x: number, y: number, z: number, w: number, d: number, h: number, roof: readonly number[], group: string, facing: 1 | -1 = 1) {
  box(v, x, y + 1, z, w, h, d, P.wall);
  // Pitched roof along x.
  const layers = Math.ceil(d / 2) + 1;
  for (let i = 0; i < layers; i++) {
    for (let xx = x - 1; xx <= x + w; xx++) {
      v.set(xx, y + 1 + h + i, z - 1 + i, pick(roof, xx, i, z));
      v.set(xx, y + 1 + h + i, z + d - i, pick(roof, xx, i, z + d));
      for (let zz = z + i; zz < z + d - i; zz++) if (i === layers - 1) v.set(xx, y + 1 + h + i, zz, pick(roof, xx, i, zz));
    }
    for (let zz = z + i; zz < z + d - i; zz++) {
      v.set(x, y + 1 + h + i, zz, pick(P.wall, x, i, zz));
      v.set(x + w - 1, y + 1 + h + i, zz, pick(P.wall, x + w - 1, i, zz));
    }
  }
  // Windows on the long side facing the viewer, a door in the middle.
  const fz = facing > 0 ? z + d : z - 1;
  for (let xx = x + 1; xx < x + w - 1; xx += 2) {
    v.delete(xx, y + 2, fz - facing);
    glow.push({ x: xx, y: y + 2, z: fz - facing, strength: 1, group });
  }
  v.set(x + Math.floor(w / 2), y + 1, fz - facing, pick(P.wood, x, y, z));
}

/** Home island: the signal tower whose lantern blinks when a message lands. */
export function buildHome(): Island {
  const solid = new Volume();
  const water = new Volume();
  const glow: Glow[] = [];
  const top = rock(solid, 11, 11, 13);
  const g = (x: number, z: number) => topAt(top, x, z) ?? 0;

  // A shallow pool on the front left.
  for (let x = -8; x <= -3; x++)
    for (let z = 1; z <= 6; z++) {
      if (Math.hypot(x + 5.5, z - 3.5) > 3.1) continue;
      const y = g(x, z);
      if (topAt(top, x, z) === undefined) continue;
      solid.delete(x, y, z);
      water.set(x, y, z, 0x9fc3cc);
      solid.set(x, y - 1, z, pick(P.stone, x, y, z));
    }

  // Tower on the back right.
  const tx = 3;
  const tz = -3;
  const ty = g(tx, tz);
  for (let y = ty + 1; y <= ty + 11; y++)
    for (let x = tx - 1; x <= tx + 1; x++)
      for (let z = tz - 1; z <= tz + 1; z++) {
        const ring = y === ty + 4 || y === ty + 8;
        solid.set(x, y, z, ring ? pick(P.stoneCool, x, y, z) : pick(P.wall, x, y, z));
      }
  // Base skirt.
  box(solid, tx - 2, ty + 1, tz - 2, 5, 1, 5, P.stone);
  // Lantern room: open frame with ember light inside.
  const ly = ty + 12;
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    for (let y = ly; y <= ly + 1; y++) solid.set(tx + dx, y, tz + dz, pick(P.metal, dx, y, dz));
  glow.push({ x: tx, y: ly, z: tz, strength: 1.4, group: "lantern" }, { x: tx, y: ly + 1, z: tz, strength: 1.4, group: "lantern" });
  box(solid, tx - 2, ly + 2, tz - 2, 5, 1, 5, P.roofEmber);
  box(solid, tx - 1, ly + 3, tz - 1, 3, 1, 3, P.roofEmber);
  solid.set(tx, ly + 4, tz, P.metal[0]);

  // Wooden pier out of the front right edge.
  const py = g(6, 6) ?? 0;
  for (let z = 4; z <= 15; z++) for (let x = 6; x <= 7; x++) if (!solid.has(x, py, z) || z > 8) solid.set(x, py, z, pick(P.wood, x, py, z));
  for (const z of [10, 13]) for (const x of [6, 7]) for (let y = py - 3; y < py; y++) solid.set(x, y, z, pick(P.wood, x, y, z));

  // Path from pier to tower.
  for (let i = 0; i <= 8; i++) {
    const x = Math.round(6 - i * 0.4);
    const z = Math.round(5 - i);
    const y = g(x, z);
    if (topAt(top, x, z) !== undefined && solid.has(x, y, z)) solid.set(x, y, z, pick(P.path, x, y, z));
  }

  tree(solid, -4, g(-4, -5), -5, 4, 1);
  tree(solid, -8, g(-8, -1), -1, 3, 2);
  tree(solid, 7, g(7, -6), -6, 3, 3);
  // A few stones and bushes for near detail.
  const r = rng(5);
  for (let i = 0; i < 14; i++) {
    const x = Math.round((r() - 0.5) * 18);
    const z = Math.round((r() - 0.5) * 18);
    const y = topAt(top, x, z);
    if (y === undefined || solid.has(x, y + 1, z)) continue;
    if (Math.abs(x - tx) < 3 && Math.abs(z - tz) < 3) continue;
    solid.set(x, y + 1, z, r() > 0.5 ? pick(P.leaf, x, y, z) : pick(P.stone, x, y, z));
  }
  return { solid, water, glow, dock: [tx, ly + 1, tz], radius: 14 };
}

/** Small personal island: one house, one tree. Used for the people you talk to. */
export function buildCottage(seed: number): Island {
  const solid = new Volume();
  const water = new Volume();
  const glow: Glow[] = [];
  const top = rock(solid, 6 + (seed % 2), seed, 8);
  const g = (x: number, z: number) => topAt(top, x, z) ?? 0;
  const y = Math.max(g(-1, -1), g(2, 1));
  house(solid, glow, -2, y, -2, 5, 4, 3, seed % 2 ? P.roofEmber : P.roof, `cottage${seed}`);
  tree(solid, 3, g(3, -3), -3, 3, seed);
  const py = g(0, 5);
  for (let z = 4; z <= 9; z++) solid.set(0, py, z, pick(P.wood, 0, py, z));
  return { solid, water, glow, dock: [0, y + 6, 0], radius: 8 };
}

/** Dock village: a ring of houses around a square, lit windows. */
export function buildVillage(): Island {
  const solid = new Volume();
  const water = new Volume();
  const glow: Glow[] = [];
  const top = rock(solid, 15, 23, 15);
  // Flatten the middle for the square.
  for (const [k] of top) {
    const [x, z] = k.split(",").map(Number);
    if (Math.hypot(x, z) < 11) {
      const y0 = top.get(k)!;
      for (let y = 1; y <= y0; y++) solid.delete(x, y, z);
      top.set(k, 0);
      solid.set(x, 0, z, Math.hypot(x, z) < 4.5 ? pick(P.path, x, 0, z) : pick(P.grass, x, 0, z));
    }
  }
  // Square with a small ember fire bowl.
  box(solid, -1, 1, -1, 3, 1, 3, P.stone);
  glow.push({ x: 0, y: 2, z: 0, strength: 1.2, group: "square" });
  const spots: [number, number, number, number, 1 | -1][] = [
    [-10, -9, 5, 4, 1],
    [-3, -11, 6, 4, 1],
    [5, -9, 5, 4, 1],
    [-11, 2, 4, 5, 1],
    [7, 1, 4, 5, 1],
  ];
  spots.forEach(([x, z, w, d, f], i) => house(solid, glow, x, 0, z, w, d, 3 + (i % 2), P.roof, `house${i}`, f));
  tree(solid, -13, top.get("-13,-4") ?? 0, -4, 4, 1);
  tree(solid, 12, top.get("12,-5") ?? 0, -5, 4, 2);
  tree(solid, 11, top.get("11,8") ?? 0, 8, 3, 3);
  tree(solid, -12, top.get("-12,9") ?? 0, 9, 3, 4);
  // Two piers, one on each side.
  for (let z = 10; z <= 14; z++) {
    solid.set(-2, 0, z, pick(P.wood, -2, 0, z));
    solid.set(-1, 0, z, pick(P.wood, -1, 0, z));
  }
  for (let x = 14; x <= 17; x++) solid.set(x, 0, 2, pick(P.wood, x, 0, 2));
  return { solid, water, glow, dock: [0, 3, 0], radius: 19 };
}

/** Workshop island for agents: a flat stone yard where structures assemble. */
export function buildWorkshop(): Island & { yard: [number, number, number] } {
  const solid = new Volume();
  const water = new Volume();
  const glow: Glow[] = [];
  const top = rock(solid, 10, 41, 11);
  for (const [k] of top) {
    const [x, z] = k.split(",").map(Number);
    const y0 = top.get(k)!;
    for (let y = 1; y <= y0; y++) solid.delete(x, y, z);
    top.set(k, 0);
    const yard = Math.abs(x - 1) <= 5 && Math.abs(z) <= 5;
    solid.set(x, 0, z, yard ? pick(P.path, x, 0, z) : pick(P.grass, x, 0, z));
  }
  // A small shed with a lamp to one side.
  house(solid, glow, -9, 0, -6, 4, 4, 3, P.roof, "shed");
  tree(solid, -7, 0, 5, 3, 7);
  // A lamp post at the edge of the yard: it lights while the agent waits for a yes.
  for (let y = 1; y <= 5; y++) solid.set(7, y, -4, pick(P.wood, 7, y, -4));
  solid.set(7, 7, -4, P.metal[0]);
  glow.push({ x: 7, y: 6, z: -4, strength: 1.3, group: "lamp" });
  return { solid, water, glow, dock: [5, 1, 4], radius: 13, yard: [0, 1, 0] };
}

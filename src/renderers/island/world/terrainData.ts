// The numbers behind the island's ground, kept apart from the scene so a
// worker can work them out while the page is still loading (terrain.worker.ts):
// the terrain mesh's corners and colors, and the height baked for the water.
// Nothing here touches the page, the DOM or WebGL.

import { Color, DataUtils } from 'three';
import type { Geo } from '../../../world/geo';
import { fbm, noise2 } from '../../../world/noise';
import { clamp, rng, smoothstep } from '../util/math';

/** The square the land is built over: the main island, the islets off it (Synergy Isle, far out to the south-west, too), and their shelves. */
export const TERRAIN_SIZE = 150;
/** Cells across the square: 0.55 of a unit each, or 0.63 on a phone (it began at 0.73). */
export const TERRAIN_CELLS = { full: 272, phone: 238 };
/** The water's height texture: its size on a side, and how far it reaches (a little past the land, so the shallows round the furthest islets are baked in too). */
export const HEIGHT_RES = { full: 448, phone: 380 };
export const HEIGHT_EXTENT = TERRAIN_SIZE * 1.26;

/** The parts of the world's geometry the ground is made from. */
export type GroundGeo = Pick<Geo, 'heightAt' | 'pathDist' | 'rockiness' | 'islands'>;

const C = {
  sandDry: new Color('#f4dca6'),
  sandWet: new Color('#dcbf88'),
  seabed: new Color('#c9b98a'),
  seabedDeep: new Color('#4f9c9a'),
  grassA: new Color('#8fd162'),
  grassB: new Color('#69bd4f'),
  grassC: new Color('#52a745'),
  bank: new Color('#b4c95f'),
  path: new Color('#e9c88a'),
  pathEdge: new Color('#d3bf74'),
  rock: new Color('#a59d93'),
  rockDark: new Color('#8a8279'),
};

/** The terrain mesh, as flat arrays: three corners a face, each with the face's color. */
export function terrainArrays(geo: GroundGeo, mobile: boolean) {
  const { heightAt } = geo;
  const N = mobile ? TERRAIN_CELLS.phone : TERRAIN_CELLS.full;
  const size = TERRAIN_SIZE;
  const cell = size / N;
  // Wider than it is deep when an islet lies off the east end (out over Little London and its shelf), at the same size of cell.
  const east = Math.max(TERRAIN_SIZE / 2, ...geo.islands.map((s) => s.x + s.outer * 1.35));
  const NX = Math.ceil((east + size / 2) / cell);
  const rand = rng(42);
  const vx = new Float32Array((NX + 1) * (N + 1));
  const vz = new Float32Array((NX + 1) * (N + 1));
  const vy = new Float32Array((NX + 1) * (N + 1));
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const edge = i === 0 || j === 0 || i === NX || j === N;
      const x = -size / 2 + i * cell + (edge ? 0 : (rand() - 0.5) * cell * 0.62);
      const z = -size / 2 + j * cell + (edge ? 0 : (rand() - 0.5) * cell * 0.62);
      vx[k] = x;
      vz[k] = z;
      vy[k] = heightAt(x, z);
    }
  }

  const pos: number[] = [];
  const col: number[] = [];
  const c = new Color();
  const tri = (a: number, b: number, d: number) => {
    const ys = [vy[a], vy[b], vy[d]];
    if (ys[0] < -5.5 && ys[1] < -5.5 && ys[2] < -5.5) return; // hidden under deep water
    pos.push(vx[a], vy[a], vz[a], vx[b], vy[b], vz[b], vx[d], vy[d], vz[d]);
    const cx = (vx[a] + vx[b] + vx[d]) / 3;
    const cz = (vz[a] + vz[b] + vz[d]) / 3;
    const cy = (ys[0] + ys[1] + ys[2]) / 3;
    // Face normal's y (steepness).
    const ux = vx[b] - vx[a], uy = vy[b] - vy[a], uz = vz[b] - vz[a];
    const wx = vx[d] - vx[a], wy = vy[d] - vy[a], wz = vz[d] - vz[a];
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    const steep = 1 - Math.abs(ny) / Math.hypot(nx, ny, nz);
    faceColor(geo, c, cx, cy, cz, steep, rand);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      const b = a + 1;
      const d = a + NX + 1;
      const e = d + 1;
      if ((i + j) % 2) {
        tri(a, d, b);
        tri(b, d, e);
      } else {
        tri(a, d, e);
        tri(a, e, b);
      }
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col) };
}

function faceColor(geo: GroundGeo, c: Color, x: number, y: number, z: number, steep: number, rand: () => number) {
  const jitter = (rand() - 0.5) * 0.06;
  if (y < 0.02) {
    c.copy(C.seabed).lerp(C.seabedDeep, smoothstep(0.1, 3.2, -y));
  } else if (y < 0.62) {
    c.copy(C.sandWet).lerp(C.sandDry, smoothstep(0.05, 0.32, y));
    // where sand meets grass, a hint of dry grass
    c.lerp(C.bank, smoothstep(0.5, 0.75, y) * 0.6);
  } else {
    const n = fbm(x * 0.09, z * 0.09, 3, 11);
    const m = noise2(x * 0.35, z * 0.35, 5);
    c.copy(C.grassA).lerp(C.grassB, smoothstep(0.38, 0.62, n));
    c.lerp(C.grassC, smoothstep(0.62, 0.8, n) * 0.7);
    if (m > 0.78) c.lerp(C.grassA, 0.5);
    c.lerp(C.bank, (1 - smoothstep(0.62, 0.95, y)) * 0.55);
    const pd = geo.pathDist(x, z);
    if (pd < 1.15) c.copy(pd < 0.75 ? C.path : C.pathEdge);
    else if (pd < 1.45) c.lerp(C.pathEdge, 0.45);
  }
  const rock = geo.rockiness(x, z);
  if (y > 0.3 && (rock > 0.45 && (steep > 0.35 || y < 1.9))) c.copy(steep > 0.55 ? C.rockDark : C.rock);
  if (y > 0.3 && steep > 0.62 && rock < 0.45) c.lerp(C.rock, 0.5);
  c.offsetHSL(0, 0, jitter * clamp(1));
}

/**
 * The island's height on a square grid, as half floats (clamped to -8..+4),
 * so the shallows shade and foam smoothly: 8 bits made steps a twentieth of
 * a unit deep, and the foam at the waterline only a few steps wide.
 */
export function heightGrid(geo: Pick<Geo, 'heightAt'>, res: number, extent: number) {
  const data = new Uint16Array(res * res);
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const x = -extent / 2 + ((i + 0.5) / res) * extent;
      const z = -extent / 2 + ((j + 0.5) / res) * extent;
      data[j * res + i] = DataUtils.toHalfFloat(clamp(geo.heightAt(x, z), -8, 4));
    }
  }
  return data;
}

/** What the worker sends back: everything above, for one size of device. */
export type GroundData = { mobile: boolean; pos: Float32Array; col: Float32Array; height: Uint16Array };

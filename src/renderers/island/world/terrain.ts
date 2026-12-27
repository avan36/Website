// The island mesh: a jittered grid displaced by the height field, colored per
// face (sand, grass patches, the dirt paths, rock on the headland).

import { BufferAttribute, BufferGeometry, DataTexture, HalfFloatType, LinearFilter, Mesh, MeshStandardMaterial, RedFormat } from 'three';
import { readGeo } from '../../../world/client';
import { heightGrid, terrainArrays, TERRAIN_CELLS, TERRAIN_SIZE } from './terrainData';

// The numbers live in terrainData.ts, so a worker can work them out early.
export { TERRAIN_CELLS, TERRAIN_SIZE };

/**
 * The terrain mesh, made empty: its ground goes in with fillGround() before
 * the first frame, once the worker has worked it out (or the game has).
 */
export function buildTerrain() {
  const geo = new BufferGeometry();
  const mat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const mesh = new Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

/** A turned rectangle of ground, and the height to keep it under (see pressGround()). */
export type Press = { x: number; z: number; yaw: number; hw: number; hd: number; y: number };

/**
 * Press the ground down flat, to no higher than `y`, inside a turned
 * rectangle: where a building's room has been set down on it, so the slope
 * of a neighbour's plot doesn't poke up through the floor. Null puts all the
 * ground back as it was.
 */
export function pressGround(mesh: Mesh, at: Press | null) {
  const pos = mesh.geometry.getAttribute('position') as BufferAttribute;
  const ys = (mesh.userData.heights ??= Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i))) as Float32Array;
  const c = at ? Math.cos(at.yaw) : 1;
  const s = at ? Math.sin(at.yaw) : 0;
  let lo = Infinity;
  let hi = -1;
  for (let i = 0; i < pos.count; i++) {
    let y = ys[i];
    if (at) {
      const dx = pos.getX(i) - at.x;
      const dz = pos.getZ(i) - at.z;
      // Into the rectangle's own terms (its +z is the way it faces).
      if (Math.abs(dx * c - dz * s) < at.hw && Math.abs(dx * s + dz * c) < at.hd) y = Math.min(y, at.y);
    }
    if (y !== pos.getY(i)) {
      pos.setY(i, y);
      lo = Math.min(lo, i);
      hi = i;
    }
  }
  if (hi < 0) return;
  pos.clearUpdateRanges();
  pos.addUpdateRange(lo * 3, (hi - lo + 1) * 3);
  pos.needsUpdate = true;
}

/**
 * The island's height baked into a texture so the water shader can tint the
 * shallows and draw foam exactly where sand meets the sea (heightGrid, or the
 * same grid given by the worker).
 */
export function buildHeightTexture(res = 300, extent = TERRAIN_SIZE) {
  const data = new Uint16Array(res * res);
  const tex = new DataTexture(data, res, res, RedFormat, HalfFloatType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return { tex, extent };
}

/** The ground's numbers, worked out here: what the worker would have sent. */
export function groundHere(mobile: boolean, res: number, extent: number) {
  const geo = readGeo();
  return { ...terrainArrays(geo, mobile), height: heightGrid(geo, res, extent) };
}

/** Put the ground into the terrain mesh and the water's height texture (before either is drawn). */
export function fillGround(mesh: Mesh, height: { tex: DataTexture }, ground: { pos: Float32Array; col: Float32Array; height: Uint16Array }) {
  const geo = mesh.geometry;
  geo.setAttribute('position', new BufferAttribute(ground.pos, 3));
  geo.setAttribute('color', new BufferAttribute(ground.col, 3));
  geo.computeVertexNormals();
  height.tex.image.data = ground.height;
  height.tex.needsUpdate = true;
}

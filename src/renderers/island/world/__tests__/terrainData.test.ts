import { describe, expect, it } from 'vitest';
import { DataUtils } from 'three';
import { createGeo } from '../../../../world/geo';
import { world } from '../../../../world/__tests__/fixtures';
import { heightGrid, terrainArrays } from '../terrainData';

const geo = createGeo(world());

describe('the ground worked out ahead (terrainData)', () => {
  it('bakes the water texture from the ground height, sample for sample', () => {
    const res = 64;
    const extent = 150;
    const grid = heightGrid(geo, res, extent);
    expect(grid.length).toBe(res * res);
    for (const [i, j] of [[0, 0], [10, 50], [32, 32], [63, 63], [40, 7]]) {
      const x = -extent / 2 + ((i + 0.5) / res) * extent;
      const z = -extent / 2 + ((j + 0.5) / res) * extent;
      const h = Math.min(4, Math.max(-8, geo.heightAt(x, z)));
      expect(grid[j * res + i]).toBe(DataUtils.toHalfFloat(h));
    }
  });

  it('makes the same mesh every time, so a worker and the page agree byte for byte', () => {
    const a = terrainArrays(geo, true);
    const b = terrainArrays(geo, true);
    expect(a.pos.length % 9).toBe(0);
    expect(a.col.length).toBe(a.pos.length);
    expect(Buffer.from(a.pos.buffer).equals(Buffer.from(b.pos.buffer))).toBe(true);
    expect(Buffer.from(a.col.buffer).equals(Buffer.from(b.col.buffer))).toBe(true);
  });

  it('gives a phone a lighter mesh, with every corner on the ground', () => {
    const phone = terrainArrays(geo, true);
    const full = terrainArrays(geo, false);
    expect(phone.pos.length).toBeLessThan(full.pos.length);
    for (let k = 0; k < phone.pos.length; k += 9 * 997) {
      expect(phone.pos[k + 1]).toBeCloseTo(geo.heightAt(phone.pos[k], phone.pos[k + 2]), 4);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { BufferAttribute, Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Kit, prep } from '../kit';
import { rng } from '../../util/math';

// prep as it was before reading the color once per part: the result must not change.
function prepBefore(geo: RoundedBoxGeometry, color: string, rand: () => number, jitter = 0.035) {
  const g = geo.toNonIndexed();
  g.deleteAttribute('uv');
  g.applyMatrix4(new Matrix4().compose(new Vector3(), new Quaternion().setFromEuler(new Euler()), new Vector3(1, 1, 1)));
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  const c = new Color();
  const hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < n; i += 3) {
    c.set(color).getHSL(hsl, 'srgb');
    c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + (rand() - 0.5) * 2 * jitter)), 'srgb');
    for (let k = 0; k < 3 && i + k < n; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

describe('the modelling kit', () => {
  it('colors each face exactly as before', () => {
    const a = prep(new RoundedBoxGeometry(1, 2, 3, 2, 0.2), '#c98f55', {}, rng(7));
    const b = prepBefore(new RoundedBoxGeometry(1, 2, 3, 2, 0.2), '#c98f55', rng(7));
    expect(Array.from(a.getAttribute('color').array)).toEqual(Array.from(b.getAttribute('color').array));
    expect(Array.from(a.getAttribute('position').array)).toEqual(Array.from(b.getAttribute('position').array));
  });

  it('gives the same rounded box the second time, from its copy', () => {
    const shape = (k: Kit) => {
      k.rbox(1.2, 0.8, 0.6, 0.1, '#ffaa00', { p: [1, 2, 3] });
      return (k as unknown as { lit: { attributes: { position: { array: Float32Array } } }[] }).lit.at(-1)!.attributes.position.array;
    };
    const first = Array.from(shape(new Kit(1)));
    const again = Array.from(shape(new Kit(1)));
    expect(again).toEqual(first);
    const fresh = prep(new RoundedBoxGeometry(1.2, 0.8, 0.6, 2, Math.min(0.1, 0.3) * 0.999), '#ffaa00', { p: [1, 2, 3] }, rng(1));
    expect(first).toEqual(Array.from(fresh.getAttribute('position').array));
  });
});

import { describe, expect, it } from 'vitest';
import { nearestSegment, type Segment } from '../geo';

// The plain way: every segment, every time.
function brute(segs: Segment[], x: number, z: number) {
  let best = Infinity;
  for (const s of segs) {
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const t = Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)));
  }
  return best;
}

let seed = 3;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 80 - 40;

describe('nearestSegment', () => {
  it('gives exactly the plain answer, in sweeps and at random', () => {
    const segs: Segment[] = [];
    for (let i = 0; i < 120; i++) {
      const ax = rand();
      const az = rand();
      segs.push({ ax, az, bx: ax + rand() / 8, bz: az + rand() / 8 });
    }
    const near = nearestSegment(segs);
    for (let z = -45; z <= 45; z += 0.7) for (let x = -45; x <= 45; x += 0.7) expect(near(x, z)).toBe(brute(segs, x, z));
    for (let i = 0; i < 5000; i++) {
      const x = rand();
      const z = rand();
      expect(near(x, z)).toBe(brute(segs, x, z));
    }
  });

  it('has nothing to be near with no segments', () => {
    expect(nearestSegment([])(1, 2)).toBe(Infinity);
  });
});

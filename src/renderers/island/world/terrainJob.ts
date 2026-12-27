// Starts the ground's workers as early as the page can (shell.ts, as soon as
// it knows the 3D island comes first), and hands their answer to the game once.
// Kept tiny and free of three.js, since the page loads it before the island.

import type { World } from '../../../world/schema';
import type { GroundData } from './terrainData';
import type { GroundPart } from './terrain.worker';

let job: Promise<GroundData | null> | null = null;

/** Phones get a lighter ground: the same test the game makes (game.ts). */
export const isMobile = (touch: boolean) => touch || Math.min(window.innerWidth, window.innerHeight) < 600;

/** One part of the ground from a worker of its own; null if it can't. */
function part<T>(world: World, mobile: boolean, which: GroundPart): Promise<T | null> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return resolve(null);
    }
    const done = (data: T | null) => {
      resolve(data);
      worker.terminate();
    };
    worker.onmessage = (e: MessageEvent<T>) => done(e.data);
    worker.onerror = () => done(null);
    // Never wait long: past this, the game works it out itself.
    setTimeout(() => done(null), 8000);
    worker.postMessage({ world, mobile, part: which });
  });
}

export function startGround(world: World, mobile: boolean) {
  // The mesh and the water's heights, side by side.
  job = Promise.all([
    part<{ pos: Float32Array; col: Float32Array }>(world, mobile, 'terrain'),
    part<{ height: Uint16Array }>(world, mobile, 'height'),
  ]).then(([t, h]) => (t && h ? { mobile, ...t, ...h } : null));
}

/** The workers' ground for this size of device, once; null to work it out here. */
export async function takeGround(mobile: boolean): Promise<GroundData | null> {
  const j = job;
  job = null;
  const data = j ? await j : null;
  return data && data.mobile === mobile ? data : null;
}

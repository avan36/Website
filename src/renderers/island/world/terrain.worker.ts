// Works out part of the island's ground off the main thread while the page
// loads: the same terrainData functions the game would run itself, on the
// same world. Two of these run side by side, one for each part.

import { createGeo } from '../../../world/geo';
import type { World } from '../../../world/schema';
import { heightGrid, HEIGHT_EXTENT, HEIGHT_RES, terrainArrays } from './terrainData';

export type GroundPart = 'terrain' | 'height';

self.onmessage = (e: MessageEvent<{ world: World; mobile: boolean; part: GroundPart }>) => {
  const { world, mobile, part } = e.data;
  const geo = createGeo(world);
  const post = (data: object, transfer: ArrayBuffer[]) => (self as unknown as Worker).postMessage(data, transfer);
  if (part === 'terrain') {
    const { pos, col } = terrainArrays(geo, mobile);
    post({ pos, col }, [pos.buffer, col.buffer]);
  } else {
    const height = heightGrid(geo, mobile ? HEIGHT_RES.phone : HEIGHT_RES.full, HEIGHT_EXTENT);
    post({ height }, [height.buffer]);
  }
};

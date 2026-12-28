// Turns the ink of a letter into a distance field: how far any point is from
// the nearest ink. The ball touches a letter when its centre is one radius
// away, so this is all the physics needs to bounce off the real shape: tops,
// sides, serifs and the undersides of things.

/** One letter's ink, drawn at 80px type. */
export interface Ink {
  /** Pixels across and down. */
  w: number;
  h: number;
  /** Pixels per unit (a unit is a px at 80px type). */
  res: number;
  /** Where the top left pixel sits, from the letter's left edge and the baseline. */
  ox: number;
  oy: number;
  /** Row by row, 1 where there is ink. */
  bits: Uint8Array;
}

export interface Field {
  w: number;
  h: number;
  res: number;
  ox: number;
  oy: number;
  d: Float32Array;
}

const FAR = 1e9;

/** One line of the exact Euclidean distance transform (Felzenszwalb and Huttenlocher). */
function line(f: Float64Array, n: number, v: Int32Array, z: Float64Array, out: Float64Array) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * (q - v[k]));
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * (q - v[k])); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out[q] = (q - v[k]) ** 2 + f[v[k]]; }
}

export function fieldOf(ink: Ink): Field {
  const { w, h, res } = ink, n = Math.max(w, h);
  const g = new Float64Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = ink.bits[i] ? 0 : FAR;
  const f = new Float64Array(n), out = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x];
    line(f, h, v, z, out);
    for (let y = 0; y < h; y++) g[y * w + x] = out[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    line(f, w, v, z, out);
    for (let x = 0; x < w; x++) g[y * w + x] = out[x];
  }
  const d = new Float32Array(w * h);
  // Half a pixel off: the edge of the ink is at the pixel's edge, not its middle.
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.sqrt(g[i]) - 0.5) / res;
  return { w, h, res, ox: ink.ox, oy: ink.oy, d };
}

/** Distance to the ink from a point measured from the letter's left edge and baseline. */
export function distance(f: Field, x: number, y: number): number {
  const gx = (x - f.ox) * f.res - 0.5, gy = (y - f.oy) * f.res - 0.5;
  if (!(gx >= 0 && gy >= 0 && gx < f.w - 1 && gy < f.h - 1)) return Infinity;
  const ix = gx | 0, iy = gy | 0, u = gx - ix, v = gy - iy, i = iy * f.w + ix, d = f.d;
  return (d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + f.w] * (1 - u) + d[i + f.w + 1] * u) * v;
}

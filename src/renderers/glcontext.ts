// One WebGL context for the island, opened once. The page has to check that
// WebGL works before it picks a view, and opening a context is slow (it can
// take longer than everything else the island does at load). So when the 3D
// island is the first view, the check opens the very context the island will
// draw with, and the island takes it over instead of opening a second one.

/** The attributes three.js asks for, with the island's own choices (antialias, the faster GPU). */
export const ISLAND_GL: WebGLContextAttributes = {
  alpha: true,
  depth: true,
  stencil: false,
  antialias: true,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
  failIfMajorPerformanceCaveat: false,
};

let kept: { canvas: HTMLCanvasElement; context: WebGL2RenderingContext } | null = null;

/**
 * Does WebGL work here? With `keep`, the context opened to find out is kept
 * for the island (takeGL); without it, it's let go straight away.
 */
export function probeGL(keep: boolean): boolean {
  try {
    const canvas = document.createElement('canvas');
    if (keep) {
      const context = canvas.getContext('webgl2', ISLAND_GL);
      if (context && !context.isContextLost()) {
        kept = { canvas, context };
        return true;
      }
    }
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** The context the check kept, once: a later mount opens its own. */
export function takeGL() {
  const k = kept;
  kept = null;
  return k && !k.context.isContextLost() ? k : null;
}

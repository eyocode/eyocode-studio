// packages/core/src/layout/binary10_centers_v1.ts
//
// Shared Tag10 (10-bit) geometry helper for previews + exclusion logic.
// Uses the SAME rect model as injection: tag10_inject_v1.ts

import { TAG10_BITS, brFinderRectFromSize, tag10BarRectsFromSize, type Rect } from "../svg/tag10_inject_v1";

export function computeBinary10CentersV1(sizePx: number): {
  centers10: { x: number; y: number }[]; // center of each bar rect (10)
  rects10: Rect[]; // raw bar rects
  brFinder: Rect; // BR finder rect
  rPx: number; // suggested overlay radius for the centers
  debug: any;
} {
  const br = brFinderRectFromSize(sizePx);
  const rects10 = tag10BarRectsFromSize(sizePx);

  const centers10 = rects10.map((r) => ({
    x: r.x + r.w / 2,
    y: r.y + r.h / 2,
  }));

  // Suggested radius for “marker dots” in debug overlays (not used by decode)
  const rPx = Math.max(3, Math.round((br.w * 0.10) * 0.5));

  return {
    centers10,
    rects10,
    brFinder: br,
    rPx,
    debug: {
      sizePx,
      TAG10_BITS,
      br,
      rects10,
    },
  };
}

/**
 * Expanded exclusion rects for Tag10 zone + BR finder.
 * marginPx is added on all sides (safety margin).
 */
export function binary10ExclusionRectsV1(sizePx: number, marginPx: number): Rect[] {
  const { rects10, brFinder } = computeBinary10CentersV1(sizePx);

  const expand = (r: Rect): Rect => ({
    x: r.x - marginPx,
    y: r.y - marginPx,
    w: r.w + 2 * marginPx,
    h: r.h + 2 * marginPx,
  });

  return [brFinder, ...rects10].map(expand);
}

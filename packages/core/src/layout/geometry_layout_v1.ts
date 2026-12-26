// packages/core/src/layout/geometry_layout_v1.ts
//
// Deterministic 2D layout for canonical 214 wedges:
// - ring0..ring6 become horizontal "bands" bottom->top
// - within each band, segments become left->right cells
//
// IMPORTANT: wedgeIndex i is still the canonical global traversal index.
// This file ONLY assigns a rect (x0,y0,x1,y1) + center (cx,cy) to each i.

import type { V1Params } from "../v1/params";
import { V1_DEFAULT_PARAMS } from "../v1/params";

import type { LayoutV1Params } from "./params_layout_v1";
import { LAYOUT_V1_DEFAULT } from "./params_layout_v1";

export type CellRect = {
  i: number; // canonical global wedge index (0..213)

  ringIndex: number;
  segIndex: number;
  segments: number;

  // pixel rect
  x0: number;
  y0: number;
  x1: number;
  y1: number;

  // sampling center
  cx: number;
  cy: number;
};

export type LayoutGeometryV1 = {
  size: number;
  v1: V1Params;
  layout: LayoutV1Params;
  cells: CellRect[]; // length 214
};

// small deterministic PRNG (mulberry32)
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build rectangular cells for each canonical wedge index.
 * ring0 is the bottom band, ring6 is the top band.
 */
export function buildLayoutGeometryV1(opts: {
  size: number;
  v1Params?: V1Params;
  layoutParams?: Partial<LayoutV1Params>;
}): LayoutGeometryV1 {
  const size = opts.size | 0;
  if (!Number.isFinite(size) || size <= 0) throw new Error(`buildLayoutGeometryV1: bad size=${opts.size}`);

  const v1 = opts.v1Params ?? V1_DEFAULT_PARAMS;
  const layout: LayoutV1Params = { ...LAYOUT_V1_DEFAULT, ...(opts.layoutParams ?? {}) };

  const segs = v1.ringSegments ?? [];
  const ringCount = v1.irisRings | 0;

  // payload area
  const xL = size * layout.padLeft;
  const xR = size * (1 - layout.padRight);
  const yT = size * layout.padTop;
  const yB = size * (1 - layout.padBottom);

  const W = Math.max(1, xR - xL);
  const H = Math.max(1, yB - yT);

  const gapBand = size * layout.bandGap;
  const totalGap = gapBand * Math.max(0, ringCount - 1);
  const bandH = Math.max(1, (H - totalGap) / Math.max(1, ringCount));

  const rng = mulberry32(layout.seed >>> 0);

  const cells: CellRect[] = [];
  let k = 0;

  for (let ringIndex = 0; ringIndex < ringCount; ringIndex++) {
    const segments = (segs[ringIndex] ?? 0) | 0;

    // vertical placement: ring0 at bottom
    const bandIdxFromBottom = ringIndex;
    const yBand0 = yB - (bandIdxFromBottom + 1) * bandH - bandIdxFromBottom * gapBand;
    const yBand1 = yBand0 + bandH;

    // inner padding within band
    const padY = bandH * layout.cellGapY;
    const y0Base = yBand0 + padY;
    const y1Base = yBand1 - padY;

    const wobAmpPx = size * layout.bandWobbleAmp;
    const wobFreq = layout.bandWobbleFreq;

    // horizontal widths
    const gapX = size * layout.cellGapX;
    const totalGapX = gapX * Math.max(0, segments - 1);
    const cellW = Math.max(1, (W - totalGapX) / Math.max(1, segments));

    for (let segIndex = 0; segIndex < segments; segIndex++) {
      const x0Base = xL + segIndex * (cellW + gapX);
      const x1Base = x0Base + cellW;

      // wobble shifts band edge (visual only)
      const u = segments > 1 ? segIndex / (segments - 1) : 0.5;
      const wob = wobAmpPx * Math.sin(2 * Math.PI * wobFreq * u);

      // x jitter (visual only)
      const jitterAmpPx = size * layout.cellJitterAmp;
      const j = (rng() * 2 - 1) * jitterAmpPx;

      const x0 = x0Base + j;
      const x1 = x1Base + j;
      const y0 = y0Base + wob;
      const y1 = y1Base + wob;

      cells.push({
        i: k,
        ringIndex,
        segIndex,
        segments,
        x0,
        y0,
        x1,
        y1,
        cx: (x0 + x1) * 0.5,
        cy: (y0 + y1) * 0.5,
      });

      k++;
    }
  }

  const expected = segs.reduce((a, b) => a + (b ?? 0), 0);
  if (cells.length !== expected) {
    throw new Error(`LayoutGeometryV1 bad cell count: got ${cells.length}, expected ${expected}`);
  }

  cells.sort((a, b) => a.i - b.i);

  return { size, v1, layout, cells };
}

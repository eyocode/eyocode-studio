// packages/core/src/phyllotaxis_v1/geometry.ts
//
// EYOCODE-BINARY — Phyllotaxis V1 geometry
//
// Deterministic mapping: bit index i -> (x,y) in a given sizePx space.
// Mirrors the current behavior in layout/phyllotaxis_centers_v1.ts,
// but reads locked params from phyllotaxis_v1/params.ts (no env).

import {
  PHYLLOTAXIS_V1,
  type PhyllotaxisV1Params,
  cAtSizePx,
  dotRAtSizePx,
  jitterAtSizePx,
  goldenAngleRad,
  twistRad,
  padPx,
  scalePx,
} from "./params";

export type PhyllotaxisCenter = {
  i: number;
  x: number;
  y: number;
  moved: boolean;
  movedIters: number;
};

export function computePhyllotaxisCenters214FromParams(
  sizePx: number,
  params: PhyllotaxisV1Params = PHYLLOTAXIS_V1
): {
  centers: PhyllotaxisCenter[];
  effective: { cPx: number; dotRPx: number; jitterPx: number; nudgeStepPx: number };
  debug: any;
} {
  const N = 214;

  const cx = sizePx / 2;
  const cy = sizePx / 2;

  const scale = scalePx(sizePx, params);

  const cPx = cAtSizePx(sizePx, params);
  const dotRPx = dotRAtSizePx(sizePx, params);
  const jitterPx = jitterAtSizePx(sizePx, params);
  const nudgeStepPx = params.nudgeStepPx * scale;

  const rMax = (sizePx * (1 - params.pad)) / 2;

  const ang = goldenAngleRad(params);
  const twist = twistRad(params);

  // scale C to keep last point within rMax (exactly like existing file)
  const rLast = cPx * Math.sqrt(N - 1);
  const cScale = rLast > rMax ? rMax / rLast : 1;
  const cEff = cPx * cScale;

  const rng = mulberry32(params.seed);

  const centers: PhyllotaxisCenter[] = new Array(N);

  let movedCount = 0;
  let movedMaxIters = 0;

  for (let i = 0; i < N; i++) {
    const t = i * ang + twist;

    // Deterministic jitter consumption order must match everywhere
    const jx = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;
    const jy = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;

    const r0 = cEff * Math.sqrt(i);

    let r = r0;
    let x = cx + r * Math.cos(t) + jx;
    let y = cy + r * Math.sin(t) + jy;

    let moved = false;
    let iters = 0;

    if (params.exclOn) {
      while (iters < params.nudgeMaxIters && isInFinderExclusion(x, y, sizePx, params.exclMarginFrac)) {
        moved = true;
        iters++;
        r = r + nudgeStepPx;
        if (r > rMax) break;
        x = cx + r * Math.cos(t) + jx;
        y = cy + r * Math.sin(t) + jy;
      }
    }

    if (moved) {
      movedCount++;
      if (iters > movedMaxIters) movedMaxIters = iters;
    }

    centers[i] = { i, x, y, moved, movedIters: iters };
  }

  return {
    centers,
    effective: { cPx: cPx, dotRPx, jitterPx, nudgeStepPx },
    debug: {
      params,
      sizePx,
      scale,
      rMax,
      cEff,
      cScale,
      movedCount,
      movedMaxIters,
    },
  };
}

// ---------------- exclusion boxes (must match marker geometry) ----------------

function isInFinderExclusion(x: number, y: number, size: number, marginFrac: number): boolean {
  const inset = size * 0.07;
  const fs = size * 0.085;
  const margin = size * marginFrac;

  const tl = { x0: inset - margin, y0: inset - margin, x1: inset + fs + margin, y1: inset + fs + margin };
  const bl = { x0: inset - margin, y0: size - inset - fs - margin, x1: inset + fs + margin, y1: size - inset + margin };
  const br = { x0: size - inset - fs - margin, y0: size - inset - fs - margin, x1: size - inset + margin, y1: size - inset + margin };

  const tr = { x0: size - inset - margin, y0: inset - margin, x1: size + margin, y1: inset + fs + margin };

  return inBox(x, y, tl) || inBox(x, y, bl) || inBox(x, y, br) || inBox(x, y, tr);
}

function inBox(x: number, y: number, b: { x0: number; y0: number; x1: number; y1: number }): boolean {
  return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
}

// ---------------- deterministic RNG ----------------

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

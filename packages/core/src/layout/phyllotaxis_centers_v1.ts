// packages/core/src/layout/phyllotaxis_centers_v1.ts
//
// Shared phyllotaxis centers for renderer + sampler.
// NOW delegates to locked phyllotaxis_v1 geometry (no env).
//
// NOTE: Function name + return shape are preserved to avoid ripples.

import {
  computePhyllotaxisCenters214FromParams,
  type PhyllotaxisCenter,
} from "../phyllotaxis_v1/geometry";

export type { PhyllotaxisCenter };

export function computePhyllotaxisCenters214(sizePx: number): {
  centers: PhyllotaxisCenter[];
  effective: { cPx: number; dotRPx: number; jitterPx: number; nudgeStepPx: number };
  debug: any;
} {
  return computePhyllotaxisCenters214FromParams(sizePx);
}

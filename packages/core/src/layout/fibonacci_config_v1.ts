// packages/core/src/layout/fibonacci_config_v1.ts
//
// Single source of truth for FIBONACCI geometry (V1).
// DISTINCT from phyllotaxis: "ringed golden-angle" (7 full rings), not a filled sunflower disk.
// Black-only payload.

export type FibonacciConfigV1 = {
  baseSizePx: number;

  rings: number;
  ringCounts: number[]; // must sum to 214

  pad: number;
  maxRadiusFrac: number;
  firstRingFracOfCap: number;

  // Arc layout (we use full sweep for Fibonacci rings)
  startAngleDeg: number;
  sweepDeg: number;

  // Golden-angle phase offset (per ring)
  goldenAngleDeg: number;

  // Dot appearance (px at baseSizePx)
  dotDiameterPx: number;
  jitterPx: number;

  seed: number;

  // Finder avoidance
  exclOn: boolean;
  exclMarginFrac: number;
  nudgeStepPx: number;
  nudgeMaxIters: number;

  // 🔒 Render policy
  blackOnlyDefault: boolean;
  backgroundDefault: string;
  black: string;

  // Sampling (reserved / parity with other layouts)
  lumaThresh: number;
  sampleRFracOfDotR: number;
  sampleRMinPx: number;
};

export const FIBONACCI_V1_DEFAULT: FibonacciConfigV1 = {
  baseSizePx: 768,

  rings: 7,
  // Reuse ROSE distribution (sum = 214). Keeps mapping stable and easy to reason about.
  ringCounts: [12, 18, 24, 30, 36, 40, 54],

  pad: 0.055,
  maxRadiusFrac: 0.75,
  firstRingFracOfCap: 0.22,

  // Full ring sweep (visually distinct from ROSE arc + phyllotaxis fill)
  startAngleDeg: -90,
  sweepDeg: 360,

  // Golden angle in degrees ~ 137.507764
  goldenAngleDeg: 137.50776405003785,

  // Slightly smaller than ROSE’s chunky dots; still bold
  dotDiameterPx: 28,
  jitterPx: 0.0,

  seed: 42424242,

  exclOn: true,
  exclMarginFrac: 0.010,
  nudgeStepPx: 8.0,
  nudgeMaxIters: 80,

  blackOnlyDefault: true,
  backgroundDefault: "none",
  black: "#000000",

  lumaThresh: 120,
  sampleRFracOfDotR: 0.42,
  sampleRMinPx: 2,
};

export function getFibonacciConfigV1(): FibonacciConfigV1 {
  return FIBONACCI_V1_DEFAULT;
}

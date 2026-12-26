// packages/core/src/layout/rose_config_v1.ts
//
// ROSE geometry (V1) — LOCKED "DONUT" layout defaults.
// 214-bit dot layout with 3 concentric rows.
// Deterministic, production-focused (no test knobs).
// Black-only payload.

export type RoseConfigV1 = {
  baseSizePx: number;

  pad: number;
  maxRadiusFrac: number;

  // Dot appearance (px at baseSizePx)
  dotDiameterPx: number;
  jitterPx: number;

  // Negative space (px at baseSizePx)
  gapPx: number;

  seed: number;

  // Finder exclusion (keep)
  exclOn: boolean;
  exclMarginFrac: number;

  // Relax (enforces zero overlap without destroying structure)
  relaxOn: boolean;
  relaxIters: number;
  relaxStepFrac: number;
  relaxMaxMovePx: number;

  // Render policy
  blackOnlyDefault: boolean;
  backgroundDefault: string;
  black: string;

  // Sampling
  lumaThresh: number;
  sampleRFracOfDotR: number;
  sampleRMinPx: number;

  // Donut layout lock-in
  donut: {
    // counts must sum to 214
    rowCounts: [number, number, number]; // [row0,row1,row2]
    // radii as fraction of rCap
    rFracs: [number, number, number]; // [r0,r1,r2]
    // global rotation (deg)
    swirlDeg: number;
  };
};

export const ROSE_V1_DEFAULT: RoseConfigV1 = {
  baseSizePx: 768,

  pad: 0.055,
  maxRadiusFrac: 0.80,

  // “Premium” dot size from your final run
  dotDiameterPx: 26,
  jitterPx: 0.0,

  // Final gap (breathing room)
  gapPx: 6,

  seed: 51515151,

  // Finder-only exclusion (no Tag10 exclusion per your request)
  exclOn: true,
  exclMarginFrac: 0.010,

  // Zero-overlap relax (locked)
  relaxOn: true,
  relaxIters: 900,
  relaxStepFrac: 0.18,
  relaxMaxMovePx: 5.0,

  blackOnlyDefault: true,
  backgroundDefault: "none",
  black: "#000000",

  lumaThresh: 120,
  sampleRFracOfDotR: 0.42,
  sampleRMinPx: 2,

  // LOCKED donut layout (from the command that looked perfect)
  donut: {
    rowCounts: [62, 74, 78], // sum = 214
    rFracs: [0.44, 0.60, 0.77],
    swirlDeg: -18,
  },
};

export function getRoseConfigV1(): RoseConfigV1 {
  return ROSE_V1_DEFAULT;
}

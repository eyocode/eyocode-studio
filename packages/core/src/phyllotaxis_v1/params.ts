// packages/core/src/phyllotaxis_v1/params.ts
//
// EYOCODE-BINARY — Phyllotaxis V1 (Sunflower/Vogel) LOCKED params
//
// This is the env-free, production-locked source of truth.
// Renderer + geometry + sampler should depend on this module (not process.env).
//
// Canon:
// - Knobs are expressed in px at baseSizePx, then scaled by (size/baseSizePx).
// - Total capacity is fixed: 214 bits.

export type PhyllotaxisV1Params = Readonly<{
  // Canonical "design size" (knobs are defined at this size in px)
  baseSizePx: number;

  // Core look
  pad: number; // fraction of size
  cPx: number; // px at baseSizePx (r = c * sqrt(n))
  dotRPx: number; // px at baseSizePx
  jitterPx: number; // px at baseSizePx (if used)
  angleDeg: number;
  twistDeg: number;

  // Determinism
  seed: number;

  // Finder/mark avoidance (nudge outward; never drop bits)
  exclOn: boolean;
  exclMarginFrac: number;
  nudgeStepPx: number; // px at baseSizePx
  nudgeMaxIters: number;

  // Rendering defaults
  blackOnlyDefault: boolean;
  backgroundDefault: string; // "#ffffff" or "none"
  black: string;

  // Sampling defaults
  lumaThresh: number; // 0..255
  sampleRFracOfDotR: number; // sample radius = dotR * frac
  sampleRMinPx: number; // px at baseSizePx

  // Invariants
  bitCount: 214;
}>;

/**
 * Production-locked params (copied from PHYLLOTAXIS_V1_DEFAULT).
 * No env overrides, no tuning knobs.
 */
export const PHYLLOTAXIS_V1: PhyllotaxisV1Params = Object.freeze({
  // Locked look (at SIZE=768):
  // PHY_PAD=0.055 PHY_C=16.0 PHY_DOT_R=10 PHY_JITTER=0.4
  baseSizePx: 768,
  pad: 0.055,
  cPx: 16.0,
  dotRPx: 10,
  jitterPx: 0.4,
  angleDeg: 137.507764,
  twistDeg: 0,
  seed: 12345,

  // Exclusion + deterministic nudge (keeps bits intact)
  exclOn: true,
  exclMarginFrac: 0.010,
  nudgeStepPx: 9.0, // ~ dotR*0.9 at base size
  nudgeMaxIters: 60,

  // Render defaults (t-shirt friendly)
  blackOnlyDefault: true,
  backgroundDefault: "#ffffff", // set to "none" if you want transparent by default
  black: "#000000",

  // Sample defaults
  lumaThresh: 120,
  sampleRFracOfDotR: 0.42,
  sampleRMinPx: 2,

  bitCount: 214,
});

// Guardrail: never silently change capacity
if (PHYLLOTAXIS_V1.bitCount !== 214) {
  throw new Error(`PHYLLOTAXIS_V1.bitCount must be 214, got ${PHYLLOTAXIS_V1.bitCount}`);
}

export function scalePx(sizePx: number, params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return sizePx / params.baseSizePx;
}

export function padPx(sizePx: number, params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return sizePx * params.pad;
}

export function dotRAtSizePx(sizePx: number, params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return params.dotRPx * scalePx(sizePx, params);
}

export function cAtSizePx(sizePx: number, params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return params.cPx * scalePx(sizePx, params);
}

export function jitterAtSizePx(sizePx: number, params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return params.jitterPx * scalePx(sizePx, params);
}

export function sampleRAtSizePx(sizePx: number, params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  const dotR = dotRAtSizePx(sizePx, params);
  const minR = params.sampleRMinPx * scalePx(sizePx, params);
  return Math.max(dotR * params.sampleRFracOfDotR, minR);
}

export function goldenAngleRad(params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return (params.angleDeg * Math.PI) / 180;
}

export function twistRad(params: PhyllotaxisV1Params = PHYLLOTAXIS_V1): number {
  return (params.twistDeg * Math.PI) / 180;
}

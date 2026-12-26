// packages/core/src/layout/phyllotaxis_config_v1.ts
//
// Single source of truth for the PHYLLOTAXIS (sunflower) geometry.
// This locks the look and keeps renderer+sampler perfectly in sync.
//
// Philosophy:
// - Defaults are "production locked".
// - Env overrides are optional and gated behind ALLOW_ENV_OVERRIDES.
//   (So experiments are still possible without risking drift.)

export type PhyllotaxisConfigV1 = {
  // The canonical "design size" that knobs are expressed in pixels for.
  // When rendering/sampling at another size, we scale px knobs by (size/baseSizePx).
  baseSizePx: number;

  // Core look
  pad: number;      // fraction
  cPx: number;      // px at baseSizePx
  dotRPx: number;   // px at baseSizePx
  jitterPx: number; // px at baseSizePx
  angleDeg: number;
  twistDeg: number;

  // Determinism
  seed: number;

  // Finder avoidance (we do NOT drop bits; we nudge them outward)
  exclOn: boolean;
  exclMarginFrac: number;

  // Nudge behavior (px at baseSizePx)
  nudgeStepPx: number;
  nudgeMaxIters: number;

  // Rendering defaults
  blackOnlyDefault: boolean; // DEFAULT ON (t-shirt friendly)
  backgroundDefault: string; // "none" for transparent, or "#ffffff" for preview
  black: string;

  // Sampling defaults
  lumaThresh: number; // 0..255; higher = more tolerant (good for colored substrates)
  sampleRFracOfDotR: number; // sample radius = dotR * frac
  sampleRMinPx: number;

  // Safety: allow env overrides for fast tuning experiments.
  allowEnvOverrides: boolean;
};

export const PHYLLOTAXIS_V1_DEFAULT: PhyllotaxisConfigV1 = {
  // Locked to your chosen look:
  // PHY_PAD=0.055 PHY_C=16.0 PHY_DOT_R=10 PHY_JITTER=0.4 at SIZE=768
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

  // Render defaults
  blackOnlyDefault: true,
  backgroundDefault: "#ffffff", // keep white for screen previews; set to "none" if you want transparent by default
  black: "#000000",

  // Sample defaults (good starting point; tweak only if needed)
  lumaThresh: 120,
  sampleRFracOfDotR: 0.42,
  sampleRMinPx: 2,

  // Set false once you’re fully locked; true is convenient during tuning.
  allowEnvOverrides: false,
};

function envNum(name: string, def: number): number {
  const v = process.env[name];
  if (!v) return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
function envBool(name: string, def: boolean): boolean {
  const v = process.env[name];
  if (!v) return def;
  return v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "yes";
}
function envStr(name: string, def: string): string {
  const v = process.env[name];
  return v ? String(v) : def;
}

/**
 * Get the active config (defaults + optional env overrides).
 *
 * Env keys supported (only if allowEnvOverrides is true):
 *  PHY_BASE_SIZE, PHY_PAD, PHY_C, PHY_DOT_R, PHY_JITTER, PHY_ANGLE_DEG, PHY_TWIST, PHY_SEED
 *  PHY_EXCL_ON, PHY_EXCL_MARGIN, PHY_NUDGE_STEP, PHY_NUDGE_MAX
 *  PHY_BLACK_ONLY, PHY_BG, PHY_BLACK
 *  PHY_LUMA_THRESH, PHY_SAMPLE_R_FRAC, PHY_SAMPLE_R_MIN
 */
export function getPhyllotaxisConfigV1(): PhyllotaxisConfigV1 {
  const base = PHYLLOTAXIS_V1_DEFAULT;

  const allow = base.allowEnvOverrides;
  if (!allow) return base;

  return {
    ...base,

    baseSizePx: envNum("PHY_BASE_SIZE", base.baseSizePx),
    pad: envNum("PHY_PAD", base.pad),
    cPx: envNum("PHY_C", base.cPx),
    dotRPx: envNum("PHY_DOT_R", base.dotRPx),
    jitterPx: envNum("PHY_JITTER", base.jitterPx),
    angleDeg: envNum("PHY_ANGLE_DEG", base.angleDeg),
    twistDeg: envNum("PHY_TWIST", base.twistDeg),
    seed: (envNum("PHY_SEED", base.seed) >>> 0),

    exclOn: envBool("PHY_EXCL_ON", base.exclOn),
    exclMarginFrac: envNum("PHY_EXCL_MARGIN", base.exclMarginFrac),
    nudgeStepPx: envNum("PHY_NUDGE_STEP", base.nudgeStepPx),
    nudgeMaxIters: envNum("PHY_NUDGE_MAX", base.nudgeMaxIters),

    blackOnlyDefault: envBool("PHY_BLACK_ONLY", base.blackOnlyDefault),
    backgroundDefault: envStr("PHY_BG", base.backgroundDefault),
    black: envStr("PHY_BLACK", base.black),

    lumaThresh: envNum("PHY_LUMA_THRESH", base.lumaThresh),
    sampleRFracOfDotR: envNum("PHY_SAMPLE_R_FRAC", base.sampleRFracOfDotR),
    sampleRMinPx: envNum("PHY_SAMPLE_R_MIN", base.sampleRMinPx),
  };
}

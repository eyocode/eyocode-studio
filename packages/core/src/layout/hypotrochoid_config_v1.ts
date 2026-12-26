// packages/core/src/layout/hypotrochoid_config_v1.ts
//
// HYPOTROCHOID layout (V1) — Phyllotaxis-Annulus variant (uniform spacing).
//
// Design intent (LOCKED):
// - EXACT phyllotaxis/Vogel spacing (golden angle + sqrt(i))
// - No dots in center: map into an annulus [rMin..rCap]
// - Push outward so the design sits closer to the payload edge
// - Deterministic jitter + finder-exclusion nudge (never drop bits)
//
// Render via web:
//   /api/svg/<EYO1-ID>?geometry=hypotrochoid&size=768&bg=none
//
// Verify mapping invariant:
//   npx tsx packages/core/src/tools/verify_geometry_mapping.ts <EYO1-ID>

export type HypotrochoidConfigV1 = {
  baseSizePx: number;

  // Core phyllotaxis grammar
  pad: number;      // fraction
  cPx: number;      // px at baseSizePx
  dotRPx: number;   // px at baseSizePx
  jitterPx: number; // px at baseSizePx
  angleDeg: number;
  twistDeg: number;

  // Determinism
  seed: number;

  // Annulus remap (no center dots)
  maxRadiusFrac: number;  // cap within usable radius (<= ~0.75 looks good)
  innerHoleFrac: number;  // fraction of rCap; no dots inside

  // Finder avoidance (nudge outward)
  exclOn: boolean;
  exclMarginFrac: number;
  nudgeStepPx: number;
  nudgeMaxIters: number;

  // Render defaults
  blackOnlyDefault: boolean;
  backgroundDefault: string;
  black: string;

  // Sampling defaults
  lumaThresh: number;
  sampleRFracOfDotR: number;
  sampleRMinPx: number;

  allowEnvOverrides: boolean;
};

export const HYPOTROCHOID_V1_DEFAULT: HypotrochoidConfigV1 = {
  baseSizePx: 768,

  pad: 0.055,

  // Keep same “grid feel” as phyllotaxis
  cPx: 16.0,

  // 🔼 slightly larger dots (was ~11)
  dotRPx: 12.0,

  // small deterministic jitter keeps it organic but not sloppy
  jitterPx: 0.35,

  angleDeg: 137.507764,
  twistDeg: 0,

  seed: 24680,

  // Outward bias + empty center
  maxRadiusFrac: 0.85,
  innerHoleFrac: 0.41,

  exclOn: true,
  exclMarginFrac: 0.010,
  nudgeStepPx: 9.0,
  nudgeMaxIters: 60,

  blackOnlyDefault: true,
  backgroundDefault: "none",
  black: "#000000",

  lumaThresh: 120,
  sampleRFracOfDotR: 0.42,
  sampleRMinPx: 2,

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

export function getHypotrochoidConfigV1(): HypotrochoidConfigV1 {
  const base = HYPOTROCHOID_V1_DEFAULT;
  if (!base.allowEnvOverrides) return base;

  return {
    ...base,

    baseSizePx: envNum("HYP_BASE_SIZE", base.baseSizePx),

    pad: envNum("HYP_PAD", base.pad),
    cPx: envNum("HYP_C", base.cPx),
    dotRPx: envNum("HYP_DOT_R", base.dotRPx),
    jitterPx: envNum("HYP_JITTER", base.jitterPx),
    angleDeg: envNum("HYP_ANGLE_DEG", base.angleDeg),
    twistDeg: envNum("HYP_TWIST", base.twistDeg),
    seed: (envNum("HYP_SEED", base.seed) >>> 0),

    maxRadiusFrac: envNum("HYP_MAX_R_FRAC", base.maxRadiusFrac),
    innerHoleFrac: envNum("HYP_INNER_HOLE_FRAC", base.innerHoleFrac),

    exclOn: envBool("HYP_EXCL_ON", base.exclOn),
    exclMarginFrac: envNum("HYP_EXCL_MARGIN", base.exclMarginFrac),
    nudgeStepPx: envNum("HYP_NUDGE_STEP", base.nudgeStepPx),
    nudgeMaxIters: (envNum("HYP_NUDGE_MAX", base.nudgeMaxIters) | 0),

    blackOnlyDefault: envBool("HYP_BLACK_ONLY", base.blackOnlyDefault),
    backgroundDefault: envStr("HYP_BG", base.backgroundDefault),
    black: envStr("HYP_BLACK", base.black),

    lumaThresh: envNum("HYP_LUMA_THRESH", base.lumaThresh),
    sampleRFracOfDotR: envNum("HYP_SAMPLE_R_FRAC", base.sampleRFracOfDotR),
    sampleRMinPx: envNum("HYP_SAMPLE_R_MIN", base.sampleRMinPx),
  };
}

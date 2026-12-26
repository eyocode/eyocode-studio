// packages/core/src/v1/params.ts

export type V1Params = {
  // geometry
  innerCoreRadius: number;
  dataRingInnerRadius: number;
  dataRingOuterRadius: number;

  // outer marker band (outside data ring) - legacy fields kept
  outerRingInnerRadius: number;
  outerRingOuterRadius: number;

  irisRings: number;
  ringSegments: number[];

  // palette / ecc
  paletteSize: number;
  eccSymbols: number;

  // padding wedge behavior (when symbols run out)
  padPaletteIndex: number;

  /**
   * v1.2: pair encoding using 7-family palette.
   * Each 5-bit symbol becomes 2 wedges (a,b) where:
   *   a = floor(sym/7) in 0..4
   *   b = sym%7 in 0..6
   */
  pairEncoding?: {
    enabled: boolean;
    familySize: number; // should be 7
  };
};

function envInt(name: string, def: number): number {
  const v = process.env[name];
  if (!v) return def;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

function envBool(name: string, def: boolean): boolean {
  const v = process.env[name];
  if (!v) return def;
  return v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "yes";
}

export const V1_DEFAULT_PARAMS: V1Params = {
  /**
   * Geometry tweaks (2026-01-01):
   * - Shrink pupil/core ~10% diameter (achieved by setting innerCoreRadius smaller).
   * - REMOVE the gap between pupil and payload rings by setting dataRingInnerRadius == innerCoreRadius.
   *
   * Result:
   * - No “inner white/gray disc” band.
   * - Payload wedges start immediately outside pupil edge.
   */
  innerCoreRadius: 0.209,

  // IMPORTANT: start payload at the pupil edge (no gap)
  dataRingInnerRadius: 0.209,

  dataRingOuterRadius: 0.95,

  // legacy outer band (kept for compat; not used by sampler)
  outerRingInnerRadius: 0.955,
  outerRingOuterRadius: 0.985,

  // Total capacity = 12+18+24+30+36+40+54 = 214 wedges
  // Pair-mode capacity in symbols = floor(214/2) = 107 symbols
  irisRings: 7,
  ringSegments: [12, 18, 24, 30, 36, 40, 54],

  // legacy palette size (pair7 uses its own palette)
  paletteSize: 32,

  // stable default; harness can override via NSYM
  eccSymbols: envInt("NSYM", 10),

  // legacy padding index
  padPaletteIndex: envInt("PAD_PALETTE_INDEX", 31),

  pairEncoding: {
    enabled: envBool("PAIR_MODE", false),
    familySize: 7,
  },
};

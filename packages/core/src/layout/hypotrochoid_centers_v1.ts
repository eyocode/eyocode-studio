// packages/core/src/layout/hypotrochoid_centers_v1.ts
//
// Hypotrochoid centers (214) — Phyllotaxis Annulus + deterministic collision nudge.
//
// Uses the SAME spacing grammar as phyllotaxis:
//
//   theta(i) = i * goldenAngle + twist
//   r0(i)    = cEff * sqrt(i)
//
// Then remaps into an annulus [rMin..rCap] to create an empty center and push outward.
//
// NEW (single change): collision avoidance
// - If a point lands too close to any earlier point, nudge outward along its ray
// - Deterministic, bounded, never drops bits
//
// Finder exclusion is handled by nudging outward as well.
//
// Hardened: never emits NaN coordinates.

import { getHypotrochoidConfigV1 } from "./hypotrochoid_config_v1";

export type HypotrochoidCenter = {
  i: number;
  x: number;
  y: number;
  moved: boolean;
  movedIters: number;
};

export function computeHypotrochoidCenters214(sizePx: number): {
  centers: HypotrochoidCenter[];
  effective: { cPx: number; dotRPx: number; jitterPx: number; nudgeStepPx: number };
  debug: any;
} {
  const cfg = getHypotrochoidConfigV1();
  const N = 214;

  const cx = sizePx / 2;
  const cy = sizePx / 2;

  const baseSize = safeNum(cfg.baseSizePx, 768);
  const scale = sizePx / Math.max(1, baseSize);

  const cPx = safeNum(cfg.cPx, 16.0) * scale;
  const dotRPx = safeNum(cfg.dotRPx, 12.0) * scale;
  const jitterPx = safeNum(cfg.jitterPx, 0.35) * scale;
  const nudgeStepPx = safeNum(cfg.nudgeStepPx, 9.0) * scale;

  const pad = clamp01(safeNum(cfg.pad, 0.055));
  const rUsable = (sizePx * (1 - pad)) / 2;

  const maxRadiusFrac = clamp01(safeNum(cfg.maxRadiusFrac, 0.75));
  const rCap = rUsable * maxRadiusFrac;

  const innerHoleFrac = clamp01(safeNum(cfg.innerHoleFrac, 0.34));
  const rMin = rCap * innerHoleFrac;

  const ang = (safeNum(cfg.angleDeg, 137.507764) * Math.PI) / 180;
  const twist = (safeNum(cfg.twistDeg, 0) * Math.PI) / 180;

  // scale C so last point stays within rCap BEFORE annulus mapping
  const rLast = cPx * Math.sqrt(N - 1);
  const cScale = rLast > rCap ? rCap / rLast : 1;
  const cEff = cPx * cScale;

  const rng = mulberry32((cfg.seed >>> 0) || 1);

  // --- collision spacing (derived from dot size) ---
  // Minimum center-to-center distance between dots.
  // Slightly above 2*R to avoid “kissing” due to SVG AA and print bleed.
  const minSep = Math.max(2 * dotRPx * 1.08, dotRPx * 2.22);
  const minSep2 = minSep * minSep;

  // Small deterministic step used ONLY for collision relief (not the finder nudge).
  // Kept small so it doesn’t distort the “phyllotaxis feel”.
  const collideStep = Math.max(0.75, dotRPx * 0.32);

  // Bound iterations so we never hang
  const maxCollideIters = 120;

  const centers: HypotrochoidCenter[] = new Array(N);

  let movedCount = 0;
  let movedMaxIters = 0;
  let collideMovedCount = 0;
  let collideMaxIters = 0;

  for (let i = 0; i < N; i++) {
    const t = i * ang + twist;

    // deterministic jitter consumption order (matches phyllotaxis)
    const jx = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;
    const jy = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;

    // Base phyllotaxis radius (0..~rCap)
    const r0 = cEff * Math.sqrt(i);

    // Remap into annulus [rMin..rCap]
    const u = rCap > 0 ? clamp01(r0 / rCap) : 0;
    let r = rMin + u * (rCap - rMin);

    // initial position
    let x = cx + r * Math.cos(t) + jx;
    let y = cy + r * Math.sin(t) + jy;

    let moved = false;
    let iters = 0;

    // 1) collision relief first (most important for “dots not touching”)
    if (i > 0) {
      let cit = 0;
      while (cit < maxCollideIters && hasCloseNeighbor(centers, i, x, y, minSep2)) {
        moved = true;
        cit++;
        r = Math.min(rCap, r + collideStep);
        x = cx + r * Math.cos(t) + jx;
        y = cy + r * Math.sin(t) + jy;
        if (r >= rCap) break;
      }
      if (cit > 0) {
        collideMovedCount++;
        if (cit > collideMaxIters) collideMaxIters = cit;
        iters += cit; // fold into overall movedIters for visibility
      }
    }

    // 2) finder exclusion (same outward nudge logic)
    if (cfg.exclOn) {
      const marginFrac = clamp01(safeNum(cfg.exclMarginFrac, 0.010));
      const maxIters = Math.max(0, (safeNum(cfg.nudgeMaxIters, 60) | 0));

      let fit = 0;
      while (fit < maxIters && isInFinderExclusion(x, y, sizePx, marginFrac)) {
        moved = true;
        fit++;
        r = Math.min(rCap, r + nudgeStepPx);
        x = cx + r * Math.cos(t) + jx;
        y = cy + r * Math.sin(t) + jy;
        if (r >= rCap) break;
      }
      if (fit > 0) iters += fit;
    }

    // 3) one more collision check after finder nudge (rare but possible)
    if (i > 0) {
      let cit2 = 0;
      while (cit2 < maxCollideIters && hasCloseNeighbor(centers, i, x, y, minSep2)) {
        moved = true;
        cit2++;
        r = Math.min(rCap, r + collideStep);
        x = cx + r * Math.cos(t) + jx;
        y = cy + r * Math.sin(t) + jy;
        if (r >= rCap) break;
      }
      if (cit2 > 0) {
        collideMovedCount++;
        if (cit2 > collideMaxIters) collideMaxIters = cit2;
        iters += cit2;
      }
    }

    // Never emit NaN coords
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      x = cx + rMin;
      y = cy;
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
      cfg,
      sizePx,
      scale,
      rUsable,
      rCap,
      rMin,
      cEff,
      cScale,
      minSep,
      collideStep,
      movedCount,
      movedMaxIters,
      collideMovedCount,
      collideMaxIters,
    },
  };
}

// ---------------- collision check ----------------

function hasCloseNeighbor(
  centers: Array<HypotrochoidCenter | undefined>,
  count: number,
  x: number,
  y: number,
  minSep2: number
): boolean {
  for (let j = 0; j < count; j++) {
    const c = centers[j];
    if (!c) continue;
    const dx = c.x - x;
    const dy = c.y - y;
    if (dx * dx + dy * dy < minSep2) return true;
  }
  return false;
}

// ---------------- exclusion boxes (must match marker geometry) ----------------

function isInFinderExclusion(x: number, y: number, size: number, marginFrac: number): boolean {
  const inset = size * 0.07;
  const fs = size * 0.085;
  const margin = size * marginFrac;

  const tl = { x0: inset - margin, y0: inset - margin, x1: inset + fs + margin, y1: inset + fs + margin };
  const bl = { x0: inset - margin, y0: size - inset - fs - margin, x1: inset + fs + margin, y1: inset + margin };
  const br = { x0: size - inset - fs - margin, y0: size - inset - fs - margin, x1: size - inset + margin, y1: size - inset + margin };
  const tr = { x0: size - inset - margin, y0: inset - margin, x1: size + margin, y1: inset + fs + margin };

  return inBox(x, y, tl) || inBox(x, y, bl) || inBox(x, y, br) || inBox(x, y, tr);
}

function inBox(x: number, y: number, b: { x0: number; y0: number; x1: number; y1: number }): boolean {
  return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
}

// ---------------- utils ----------------

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function safeNum(v: any, def: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
function clamp01(v: number) {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

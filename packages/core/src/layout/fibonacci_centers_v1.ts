// packages/core/src/layout/fibonacci_centers_v1.ts
//
// Shared centers for FIBONACCI geometry (renderer + sampler).
//
// V1: "ringed golden-angle" — 7 concentric full rings, with a per-ring golden-angle phase offset.
// This is intentionally distinct from phyllotaxis (filled sunflower disk).
//
// Invariant: exactly 214 centers, i=0..213 maps 1:1 to packed bits214 index space.
// Finder avoidance via deterministic outward nudge (never drops bits).
// Hardened against NaN.

import { getFibonacciConfigV1 } from "./fibonacci_config_v1";

export type FibonacciCenter = {
  i: number;
  x: number;
  y: number;
  moved: boolean;
  movedIters: number;
  ring: number;
  ringPos: number;
};

export function computeFibonacciCenters214(sizePx: number): {
  centers: FibonacciCenter[];
  effective: { dotRPx: number; jitterPx: number; nudgeStepPx: number };
  debug: any;
} {
  const cfgRaw = getFibonacciConfigV1();

  // ---- sanitize inputs (prevents NaN cascades) ----
  const baseSizePx = num(cfgRaw.baseSizePx, 768);
  const pad = clamp01(num(cfgRaw.pad, 0.055));

  const rings = clampInt(num(cfgRaw.rings, 7), 1, 32);

  const ringCountsRaw = Array.isArray(cfgRaw.ringCounts) ? cfgRaw.ringCounts : [];
  const ringCounts: number[] = new Array(rings);
  for (let r = 0; r < rings; r++) ringCounts[r] = clampInt(num(ringCountsRaw[r], 0), 0, 10000);

  // Canonical fallback
  const CANON = [12, 18, 24, 30, 36, 40, 54];
  const sumCounts = ringCounts.reduce((a, b) => a + b, 0);
  if (sumCounts !== 214) {
    for (let r = 0; r < rings; r++) ringCounts[r] = CANON[r] ?? 0;
  }

  const maxRadiusFrac = clamp01(num(cfgRaw.maxRadiusFrac, 0.75));
  const firstRingFracOfCap = clamp01(num(cfgRaw.firstRingFracOfCap, 0.22));

  const startAngleDeg = num(cfgRaw.startAngleDeg, -90);
  const sweepDeg = num(cfgRaw.sweepDeg, 360);
  const goldenAngleDeg = num(cfgRaw.goldenAngleDeg, 137.50776405003785);

  const dotDiameterPx = num(cfgRaw.dotDiameterPx, 14);
  const jitterPx0 = num(cfgRaw.jitterPx, 0);

  const seed = (num(cfgRaw.seed, 42424242) >>> 0);

  const exclOn = !!cfgRaw.exclOn;
  const exclMarginFrac = clamp01(num(cfgRaw.exclMarginFrac, 0.010));
  const nudgeStepPx0 = num(cfgRaw.nudgeStepPx, 8.0);
  const nudgeMaxIters = clampInt(num(cfgRaw.nudgeMaxIters, 80), 0, 1000);

  // ---- derived ----
  const cx = sizePx / 2;
  const cy = sizePx / 2;

  const scale = sizePx / Math.max(1, baseSizePx);

  const dotRPx = (dotDiameterPx * 0.5) * scale;
  const jitterPx = jitterPx0 * scale;
  const nudgeStepPx = nudgeStepPx0 * scale;

  const rMaxUsable = (sizePx * (1 - pad)) / 2;
  const rCap = rMaxUsable * maxRadiusFrac;

  const rFirst = rCap * firstRingFracOfCap;
  const rLast = rCap;

  const startAng = (startAngleDeg * Math.PI) / 180;
  const sweep = (sweepDeg * Math.PI) / 180;
  const goldenAng = (goldenAngleDeg * Math.PI) / 180;

  const N = 214;
  const centers: FibonacciCenter[] = new Array(N);

  let idx = 0;
  let movedCount = 0;
  let movedMaxIters = 0;
  let finiteCenters = 0;

  // deterministic jitter consumption order (shared)
  const rng = mulberry32(seed);

  for (let ring = 0; ring < rings; ring++) {
    const n = ringCounts[ring] | 0;
    if (n <= 0) continue;

    // ring radius interpolation
    const t = rings === 1 ? 0.5 : ring / (rings - 1);
    const r0 = rFirst + t * (rLast - rFirst);

    // "Fibonacci" signature: per-ring golden-angle phase offset.
    // Also add a deterministic tiny phase jitter so rings don’t lock visually.
    const phaseRng = mulberry32((seed ^ ((ring + 1) * 0x9e3779b9)) >>> 0);
    const phaseJ = (phaseRng() - 0.5) * (0.25 / Math.max(1, n)); // tiny, safe
    const ringPhase = ((ring * goldenAng) + phaseJ) % (Math.PI * 2);

    for (let j = 0; j < n; j++) {
      // evenly spaced u with half-step inset
      let u = (j + 0.5) / n;
      if (!Number.isFinite(u)) u = 0.5;

      const ang = startAng + ringPhase + u * sweep;

      const jx = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;
      const jy = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;

      let r = r0;
      let x = cx + r * Math.cos(ang) + jx;
      let y = cy + r * Math.sin(ang) + jy;

      let moved = false;
      let iters = 0;

      if (exclOn) {
        while (iters < nudgeMaxIters && isInFinderExclusion(x, y, sizePx, exclMarginFrac)) {
          moved = true;
          iters++;
          r = Math.min(rCap, r + nudgeStepPx);
          x = cx + r * Math.cos(ang) + jx;
          y = cy + r * Math.sin(ang) + jy;
          if (r >= rCap) break;
        }
      }

      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        x = cx + r0;
        y = cy;
      }

      if (moved) {
        movedCount++;
        if (iters > movedMaxIters) movedMaxIters = iters;
      }

      centers[idx] = { i: idx, x, y, moved, movedIters: iters, ring, ringPos: j };
      if (Number.isFinite(x) && Number.isFinite(y)) finiteCenters++;
      idx++;
    }
  }

  if (idx !== N) {
    throw new Error(`FIBONACCI centers fill mismatch: filled=${idx} expected=${N} counts=${JSON.stringify(ringCounts)}`);
  }

  return {
    centers,
    effective: { dotRPx, jitterPx, nudgeStepPx },
    debug: {
      cfgSanitized: {
        baseSizePx,
        pad,
        rings,
        ringCounts,
        maxRadiusFrac,
        firstRingFracOfCap,
        startAngleDeg,
        sweepDeg,
        goldenAngleDeg,
        dotDiameterPx,
        jitterPx: jitterPx0,
        seed,
        exclOn,
        exclMarginFrac,
        nudgeStepPx: nudgeStepPx0,
        nudgeMaxIters,
      },
      sizePx,
      scale,
      rMaxUsable,
      rCap,
      rFirst,
      rLast,
      movedCount,
      movedMaxIters,
      finiteCenters,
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

// ---------------- deterministic RNG + utilities ----------------

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number) {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampInt(v: number, lo: number, hi: number) {
  if (!Number.isFinite(v)) return lo;
  const n = v | 0;
  return n < lo ? lo : n > hi ? hi : n;
}

function num(v: any, def: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

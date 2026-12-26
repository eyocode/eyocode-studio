// packages/core/src/layout/rose_centers_v1.ts
//
// ROSE centers (V1) — LOCKED DONUT layout (3 concentric rows).
// Deterministic, finder-exclusion-safe, and overlap-free.
// Production-focused: no test knobs, no Tag10/10-bit exclusion logic.

import { getRoseConfigV1 } from "./rose_config_v1";

export type RoseCenter = {
  i: number;
  x: number;
  y: number;
  moved: boolean;
  movedIters: number;

  // debug fields (harmless, used by tooling/inspectors)
  ring: number;
  ringPos: number;
};

export function computeRoseCenters214(sizePx: number): {
  centers: RoseCenter[];
  effective: { dotRPx: number; jitterPx: number; minDistPx: number };
  debug: any;
} {
  const cfg = getRoseConfigV1();

  const baseSizePx = num(cfg.baseSizePx, 768);
  const scale = sizePx / Math.max(1, baseSizePx);

  const pad = clamp01(num(cfg.pad, 0.055));
  const maxRadiusFrac = clamp01(num(cfg.maxRadiusFrac, 0.80));

  const dotDiameterPx = num(cfg.dotDiameterPx, 26);
  const dotRPx = (dotDiameterPx * 0.5) * scale;

  const jitterPx = num(cfg.jitterPx, 0) * scale;

  const gapPx = Math.max(0, num(cfg.gapPx, 6)) * scale;
  const minDistPx = Math.max(0.0001, 2 * dotRPx + gapPx);

  const seed = (num(cfg.seed, 51515151) >>> 0);
  const rng = mulberry32(seed ^ 0x9e3779b9);

  const exclOn = !!cfg.exclOn;
  const exclMarginFrac = clamp01(num(cfg.exclMarginFrac, 0.010));

  const relaxOn = !!cfg.relaxOn;
  const relaxIters = clampInt(num(cfg.relaxIters, 900), 0, 4000);
  const relaxStepFrac = clamp01(num(cfg.relaxStepFrac, 0.18));
  const relaxMaxMovePx = Math.max(0.5, num(cfg.relaxMaxMovePx, 5.0)) * scale;

  const cx = sizePx / 2;
  const cy = sizePx / 2;

  const rMaxUsable = (sizePx * (1 - pad)) / 2;
  const rCap = rMaxUsable * maxRadiusFrac;

  const donut = cfg.donut ?? { rowCounts: [62, 74, 78] as const, rFracs: [0.44, 0.60, 0.77] as const, swirlDeg: -18 };
  const [n0, n1, n2] = donut.rowCounts;
  const [r0f, r1f, r2f] = donut.rFracs;

  if ((n0 | 0) + (n1 | 0) + (n2 | 0) !== 214) {
    throw new Error(`ROSE donut rowCounts must sum to 214; got ${JSON.stringify(donut.rowCounts)}`);
  }

  const swirl = ((num(donut.swirlDeg, -18) * Math.PI) / 180) || 0;

  // deterministic per-row phases to avoid columns
  const phase0 = (rng() * 2 - 1) * (Math.PI / 12);
  const phase1 = (rng() * 2 - 1) * (Math.PI / 12) + Math.PI / 28;
  const phase2 = (rng() * 2 - 1) * (Math.PI / 12) + Math.PI / 17;

  const rows: Array<{ n: number; r: number; phase: number; rowIndex: number }> = [
    { n: n0 | 0, r: rCap * clamp(r0f, 0.10, 0.95), phase: phase0, rowIndex: 0 },
    { n: n1 | 0, r: rCap * clamp(r1f, 0.10, 0.95), phase: phase1, rowIndex: 1 },
    { n: n2 | 0, r: rCap * clamp(r2f, 0.10, 0.95), phase: phase2, rowIndex: 2 },
  ];

  const raw: Array<{ i: number; x: number; y: number; moved: boolean; movedIters: number; baseAng: number; baseR: number }> =
    new Array(214);

  let idx = 0;

  for (const row of rows) {
    const n = Math.max(1, row.n);
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n;

      // even spacing around full 360
      let ang = swirl + row.phase + u * (2 * Math.PI);

      // tiny deterministic angular dither (keeps it from feeling “CAD-perfect”)
      ang += (rng() * 2 - 1) * (Math.PI / 720) * 5;

      // extremely small radial dither (do not degrade structure)
      const rd = (rng() * 2 - 1) * Math.min(0.75, gapPx * 0.15);
      let r = clamp(row.r + rd, minDistPx * 0.9, rCap);

      const jx = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;
      const jy = jitterPx ? (rng() * 2 - 1) * jitterPx : 0;

      let x = cx + r * Math.cos(ang) + jx;
      let y = cy + r * Math.sin(ang) + jy;

      // Only finder exclusion here (by request).
      let moved = false;
      let iters = 0;
      while (iters < 260 && exclOn && isInFinderExclusion(x, y, sizePx, exclMarginFrac)) {
        moved = true;
        iters++;

        // walk along the ring
        ang += (2 * Math.PI) / Math.max(8, n);

        // gentle inward drift so we don’t hug the BR finder too closely
        if ((iters & 7) === 0) r = Math.max(minDistPx * 0.9, r * 0.992);

        x = cx + r * Math.cos(ang) + jx;
        y = cy + r * Math.sin(ang) + jy;
      }

      raw[idx] = { i: idx, x, y, moved, movedIters: iters, baseAng: ang, baseR: r };
      idx++;
    }
  }

  if (idx !== 214) throw new Error(`ROSE donut fill mismatch: filled=${idx} expected=214`);

  const relaxStats = relaxOn
    ? relaxRepelPreservePolar({
        pts: raw,
        cx,
        cy,
        rMax: rCap,
        minDistPx,
        iters: relaxIters,
        stepFrac: relaxStepFrac,
        maxMovePx: relaxMaxMovePx,
        sizePx,
        exclOn,
        exclMarginFrac,
        seed,
      })
    : { iters: 0, moves: 0, lastOverlapPairs: 0, worstOverlapPx: 0 };

  // ring/ringPos purely debug: based on which donut row it came from
  const ringPosOf = new Array<number>(214).fill(0);
  {
    let start = 0;
    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
      const n = rows[rowIdx].n;
      for (let k = 0; k < n; k++) ringPosOf[start + k] = k;
      start += n;
    }
  }

  const centers: RoseCenter[] = raw.map((p) => {
    // ring index = donut row (0,1,2)
    const ring = p.i < n0 ? 0 : p.i < n0 + n1 ? 1 : 2;
    return { i: p.i, x: p.x, y: p.y, moved: p.moved, movedIters: p.movedIters, ring, ringPos: ringPosOf[p.i] };
  });

  const overlapStats = computeOverlapStats(centers, minDistPx);

  return {
    centers,
    effective: { dotRPx, jitterPx, minDistPx },
    debug: {
      cfgSanitized: {
        baseSizePx,
        pad,
        maxRadiusFrac,
        dotDiameterPx,
        jitterPx: cfg.jitterPx,
        gapPx: cfg.gapPx,
        seed,
        exclOn,
        exclMarginFrac,
        relaxOn,
        relaxIters,
        relaxStepFrac,
        relaxMaxMovePx: cfg.relaxMaxMovePx,
        donut: {
          rowCounts: donut.rowCounts,
          rFracs: donut.rFracs,
          swirlDeg: donut.swirlDeg,
        },
      },
      sizePx,
      scale,
      rMaxUsable,
      rCap,
      relaxStats,
      overlapStats,
    },
  };
}

// ---------- finder exclusion (must match registration marks) ----------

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

// ---------- relax (repel while preserving angular order) ----------

function relaxRepelPreservePolar(input: {
  pts: Array<{ x: number; y: number; baseAng: number; baseR: number }>;
  cx: number;
  cy: number;
  rMax: number;
  minDistPx: number;
  iters: number;
  stepFrac: number;
  maxMovePx: number;

  sizePx: number;
  exclOn: boolean;
  exclMarginFrac: number;

  seed: number;
}) {
  const { pts, cx, cy, rMax, minDistPx, iters, stepFrac, maxMovePx, sizePx, exclOn, exclMarginFrac, seed } = input;

  const cellSize = minDistPx;
  const rng = mulberry32(seed ^ 0x243f6a88);

  let totalMoves = 0;
  let lastPairs = 0;
  let worstOverlapPx = 0;

  for (let it = 0; it < iters; it++) {
    const grid = new Map<string, number[]>();
    const keyOf = (x: number, y: number) => `${Math.floor(x / cellSize)},${Math.floor(y / cellSize)}`;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const k = keyOf(p.x, p.y);
      const arr = grid.get(k);
      if (arr) arr.push(i);
      else grid.set(k, [i]);
    }

    const neighbors = (x: number, y: number) => {
      const gx = Math.floor(x / cellSize);
      const gy = Math.floor(y / cellSize);
      const out: number[] = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const arr = grid.get(`${gx + dx},${gy + dy}`);
          if (arr && arr.length) out.push(...arr);
        }
      }
      return out;
    };

    let pairs = 0;
    worstOverlapPx = 0;

    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const neigh = neighbors(a.x, a.y);

      let pushX = 0;
      let pushY = 0;
      let hits = 0;

      for (const j of neigh) {
        if (j === i) continue;
        const b = pts[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 1e-9) continue;

        const d = Math.sqrt(d2);
        if (d < minDistPx) {
          pairs++;
          const overlap = minDistPx - d;
          if (overlap > worstOverlapPx) worstOverlapPx = overlap;

          const w = overlap / minDistPx;
          pushX += (dx / d) * w;
          pushY += (dy / d) * w;
          hits++;
        }
      }

      if (hits === 0) continue;

      const mag = Math.hypot(pushX, pushY);
      if (mag <= 1e-9) continue;

      let ux = pushX / mag;
      let uy = pushY / mag;

      const n = (rng() * 2 - 1) * 0.02;
      const ux2 = ux * Math.cos(n) - uy * Math.sin(n);
      const uy2 = ux * Math.sin(n) + uy * Math.cos(n);

      const step = Math.min(maxMovePx, minDistPx * clamp01(stepFrac));
      a.x += ux2 * step;
      a.y += uy2 * step;

      clampToDisk(a, cx, cy, rMax);

      // mild angular spring: keeps dots near their intended ring position
      const ax = a.x - cx;
      const ay = a.y - cy;
      let ang = Math.atan2(ay, ax);
      const rr = Math.hypot(ax, ay);

      const dAng = wrapPi(ang - a.baseAng);
      ang = ang - dAng * 0.06;

      a.x = cx + rr * Math.cos(ang);
      a.y = cy + rr * Math.sin(ang);

      // avoid landing inside finders
      if (exclOn) {
        let safety = 0;
        while (safety < 48 && isInFinderExclusion(a.x, a.y, sizePx, exclMarginFrac)) {
          ang += (rng() * 2 - 1) * (Math.PI / 24);
          const rr2 = Math.min(rMax, Math.max(minDistPx * 0.9, rr * 0.995));
          a.x = cx + rr2 * Math.cos(ang);
          a.y = cy + rr2 * Math.sin(ang);
          safety++;
        }
      }

      totalMoves++;
    }

    lastPairs = pairs;
    if (pairs === 0) break;
  }

  return { iters, moves: totalMoves, lastOverlapPairs: lastPairs, worstOverlapPx: worstOverlapPx };
}

function wrapPi(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function clampToDisk(p: { x: number; y: number }, cx: number, cy: number, rMax: number) {
  const vx = p.x - cx;
  const vy = p.y - cy;
  const r = Math.hypot(vx, vy) || 1;
  if (r > rMax) {
    const s = rMax / r;
    p.x = cx + vx * s;
    p.y = cy + vy * s;
  }
}

function computeOverlapStats(centers: Array<{ x: number; y: number }>, minDistPx: number) {
  const minDist2 = minDistPx * minDistPx;
  let pairs = 0;
  let worst = 0;
  let minSeen = Infinity;

  for (let i = 0; i < centers.length; i++) {
    for (let j = i + 1; j < centers.length; j++) {
      const dx = centers[i].x - centers[j].x;
      const dy = centers[i].y - centers[j].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < minSeen) minSeen = d2;
      if (d2 < minDist2) {
        pairs++;
        const d = Math.sqrt(d2);
        const overlap = minDistPx - d;
        if (overlap > worst) worst = overlap;
      }
    }
  }

  return {
    minCenterDistPx: Number.isFinite(minSeen) ? Math.sqrt(minSeen) : null,
    overlapPairs: pairs,
    worstOverlapPx: worst,
    targetMinDistPx: minDistPx,
  };
}

// ---------- utils ----------

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (t >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number) {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp(v: number, lo: number, hi: number) {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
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

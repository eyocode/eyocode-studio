// packages/core/src/style/permutation_v1.ts
//
// EYOCODE-BINARY — Artistic style layer (V1)
// ---------------------------------------------------------
// This module creates an INVERTIBLE permutation π over wedge indices [0..N-1].
// - forward[bitIndex]  = wedgeIndex (where bitIndex gets drawn)
// - inverse[wedgeIndex]= bitIndex   (which bitIndex is drawn in that wedge)
//
// This lets you create "artistic" distributions (landscape / ridges / spiral / snowflake)
// WITHOUT changing the spec framing or the bit payload.
//
// IMPORTANT
// - This MUST remain deterministic from (style, seed, knobs, params, startAngleDeg, usedWedges).
// - Decoder can invert it by applying forward[] to sampled wedge bits.
//
// Styles implemented:
// - none: identity
// - spiral: ring-dependent segment shift (nautilus/galaxy shear)
// - ridges: contour-band sorting based on sinusoid + noise
// - snowflake: N-fold symmetric round-robin distribution
// - landscape: horizon function (fbm over angle) -> ground/sky grouping

import type { V1Params } from "../v1/params";

export type BinaryStyleName = "none" | "spiral" | "ridges" | "snowflake" | "landscape";

export type BuildPermutationInput = {
  style: BinaryStyleName;
  usedWedges: number; // typically 214 (or less for asymmetry experiments)
  params: V1Params;
  startAngleDeg: number; // usually -90
  seed: number;

  // Knobs (all optional; sensible defaults inside)
  knobs?: Record<string, number | string | boolean | undefined>;
};

export type Permutation = {
  style: BinaryStyleName;
  usedWedges: number;
  forward: number[]; // length usedWedges
  inverse: number[]; // length usedWedges
  debug: any;
};

type Cell = {
  wedgeIndex: number; // global sequential index in canonical traversal
  ring: number;
  seg: number;
  nSeg: number;
  thetaDeg: number; // wedge center angle (deg)
  uAngle: number; // normalized angle 0..1
  uRing: number; // normalized ring 0..1
};

// -------------------- utilities --------------------

function clamp(x: number, lo: number, hi: number) {
  return x < lo ? lo : x > hi ? hi : x;
}

function fract(x: number) {
  return x - Math.floor(x);
}

function degNorm0_360(a: number) {
  let x = a % 360;
  if (x < 0) x += 360;
  return x;
}

// Deterministic PRNG (Mulberry32)
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return function rand() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function stableHashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function envStyle(): BinaryStyleName {
  const s = String(process.env.STYLE ?? "none").trim().toLowerCase();
  if (s === "none" || s === "off" || s === "0") return "none";
  if (s === "spiral") return "spiral";
  if (s === "ridges" || s === "ridge") return "ridges";
  if (s === "snowflake" || s === "snow") return "snowflake";
  if (s === "landscape" || s === "land") return "landscape";
  return "none";
}

function envSeed(): number {
  const v = process.env.STYLE_SEED ?? process.env.SEED ?? "";
  if (v === "") return 12345;
  const n = Number(v);
  if (Number.isFinite(n)) return (n | 0) >>> 0;
  return stableHashString(String(v));
}

function envNum(name: string, def: number): number {
  const v = process.env[name];
  if (v == null || v === "") return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

// Build canonical cell list (inner->outer rings, seg 0..n-1)
function buildCells(params: V1Params, usedWedges: number, startAngleDeg: number): Cell[] {
  const ringCount = params.irisRings;
  const segs = params.ringSegments;

  const out: Cell[] = [];
  let wedgeIndex = 0;

  for (let ring = 0; ring < ringCount; ring++) {
    const nSeg = segs[ring]!;
    const stepDeg = 360 / nSeg;

    // normalized ring coordinate: 0..1
    const uRing = ringCount <= 1 ? 0 : ring / (ringCount - 1);

    for (let seg = 0; seg < nSeg; seg++) {
      if (wedgeIndex >= usedWedges) break;

      const theta = startAngleDeg + (seg + 0.5) * stepDeg;
      const theta0 = degNorm0_360(theta);
      const uAngle = theta0 / 360;

      out.push({
        wedgeIndex,
        ring,
        seg,
        nSeg,
        thetaDeg: theta0,
        uAngle,
        uRing,
      });

      wedgeIndex++;
    }
    if (wedgeIndex >= usedWedges) break;
  }

  return out;
}

function identityPermutation(n: number): { forward: number[]; inverse: number[] } {
  const forward = new Array<number>(n);
  const inverse = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    forward[i] = i;
    inverse[i] = i;
  }
  return { forward, inverse };
}

function toPermutationFromWedgeOrder(wedgeOrder: number[], usedWedges: number) {
  // wedgeOrder is a list of wedgeIndex in the order they should receive bitIndex 0..N-1
  // => forward[bitIndex] = wedgeOrder[bitIndex]
  const forward = new Array<number>(usedWedges);
  const inverse = new Array<number>(usedWedges);

  for (let i = 0; i < usedWedges; i++) {
    const w = wedgeOrder[i]!;
    forward[i] = w;
  }
  for (let i = 0; i < usedWedges; i++) {
    inverse[forward[i]!] = i;
  }

  // sanity: must be bijection
  const seen = new Uint8Array(usedWedges);
  for (let i = 0; i < usedWedges; i++) {
    const w = forward[i]!;
    if (w < 0 || w >= usedWedges) throw new Error(`Permutation invalid: forward[${i}]=${w} out of range`);
    if (seen[w]) throw new Error(`Permutation invalid: wedge ${w} repeated`);
    seen[w] = 1;
  }

  return { forward, inverse };
}

// -------------------- style implementations --------------------

// 1) SPIRAL: ring-dependent modular segment shift
function buildSpiralPermutation(cells: Cell[], usedWedges: number, seed: number) {
  const rand = mulberry32(seed);

  const K = envNum("SPIRAL_K", 3.0); // strength
  const P = envNum("SPIRAL_P", 1.35); // exponent
  const NOISE = envNum("SPIRAL_NOISE", 0.35); // 0..1
  const DIR = envNum("SPIRAL_DIR", 1); // +1 or -1

  // We'll map each wedge to another wedge with same ring but shifted seg.
  // Then we convert that mapping to a wedgeOrder by sorting by target wedgeIndex.
  // Easier: build wedgeOrder as "where bit i goes": targetWedgeIndex for canonical cell i.

  const targetByBitIndex: number[] = new Array(usedWedges);
  for (const c of cells) {
    const ringFactor = Math.pow(Math.max(0, c.ring + 1), P);
    const noise = (rand() * 2 - 1) * NOISE; // -NOISE..+NOISE
    const shift = Math.round((K * ringFactor + noise * c.nSeg) * (DIR >= 0 ? 1 : -1));

    const seg2 = ((c.seg + shift) % c.nSeg + c.nSeg) % c.nSeg;

    // Compute target wedgeIndex in canonical traversal for (ring, seg2).
    // Need ring base offset:
    let base = 0;
    for (let r = 0; r < c.ring; r++) base += cells.find((x) => x.ring === r)?.nSeg ?? 0;

    // However usedWedges may truncate mid-ring; safer compute base via params ringSegments:
    // We’ll reconstruct base by summing nSeg of rings < ring within params, but bounded by usedWedges.
    // We'll compute it via a helper outside loop for speed in buildPermutationV1.

    targetByBitIndex[c.wedgeIndex] = { ring: c.ring, seg: seg2 } as any;
  }

  // We stored objects (ring,seg) above; resolve to wedgeIndex with ring offsets:
  const ringOffsets: number[] = [];
  let acc = 0;
  const maxRing = Math.max(...cells.map((c) => c.ring));
  for (let r = 0; r <= maxRing + 1; r++) {
    ringOffsets[r] = acc;
    const nSeg = cells.find((c) => c.ring === r)?.nSeg;
    if (nSeg != null) acc += nSeg;
  }

  const wedgeOrder: number[] = new Array(usedWedges);
  for (let bit = 0; bit < usedWedges; bit++) {
    const t: any = targetByBitIndex[bit];
    const w = ringOffsets[t.ring] + t.seg;
    wedgeOrder[bit] = clamp(w, 0, usedWedges - 1);
  }

  // This may create collisions if truncation or clamping occurs.
  // Fix collisions deterministically: if wedge already taken, fall back to next free wedge.
  const taken = new Uint8Array(usedWedges);
  for (let i = 0; i < usedWedges; i++) {
    let w = wedgeOrder[i]!;
    if (!taken[w]) {
      taken[w] = 1;
      continue;
    }
    // find next free
    let j = 1;
    while (j < usedWedges) {
      const w2 = (w + j) % usedWedges;
      if (!taken[w2]) {
        wedgeOrder[i] = w2;
        taken[w2] = 1;
        break;
      }
      j++;
    }
  }

  return {
    wedgeOrder,
    debug: { K, P, NOISE, DIR },
  };
}

// 2) RIDGES: score each wedge by sinusoid bands + noise; sort by score
function buildRidgesPermutation(cells: Cell[], usedWedges: number, seed: number) {
  const rand = mulberry32(seed);

  const F_R = envNum("RIDGE_FREQ_R", 10.0); // radial frequency
  const F_T = envNum("RIDGE_FREQ_T", 6.0); // angular frequency
  const NOISE = envNum("RIDGE_NOISE", 0.35); // noise amount
  const MODE = String(process.env.RIDGE_MODE ?? "strong_first"); // strong_first / alternate

  // Score function: produces contour-like bands
  const scored = cells.map((c) => {
    const th = c.uAngle * Math.PI * 2;
    const rr = c.uRing * Math.PI * 2;

    const base = Math.sin(F_R * rr + 0.7 * Math.sin(F_T * th));
    const n = (rand() * 2 - 1) * NOISE;
    const score = base + n;

    return { w: c.wedgeIndex, score };
  });

  scored.sort((a, b) => (b.score - a.score) || (a.w - b.w));

  let wedgeOrder = scored.map((x) => x.w);

  if (MODE === "alternate") {
    // interleave high/low to make ridges more “balanced” across the piece
    const hi = wedgeOrder.slice(0);
    const lo = wedgeOrder.slice(0).reverse();
    const out: number[] = [];
    for (let i = 0; i < usedWedges; i++) {
      out.push(i % 2 === 0 ? hi[i / 2 | 0]! : lo[i / 2 | 0]!);
      if (out.length >= usedWedges) break;
    }
    // de-dup (alternate may repeat); fix by stable fill
    const seen = new Uint8Array(usedWedges);
    const fixed: number[] = [];
    for (const w of out) {
      if (!seen[w]) { seen[w] = 1; fixed.push(w); }
    }
    for (let w = 0; w < usedWedges; w++) if (!seen[w]) fixed.push(w);
    wedgeOrder = fixed.slice(0, usedWedges);
  }

  return { wedgeOrder, debug: { F_R, F_T, NOISE, MODE } };
}

// 3) SNOWFLAKE: N-fold symmetry via sector round-robin
function buildSnowflakePermutation(cells: Cell[], usedWedges: number, seed: number) {
  const rand = mulberry32(seed);

  const N = Math.max(3, Math.round(envNum("SYMM_N", 6))); // 6 or 8 are nice
  const JITTER = envNum("SYMM_JITTER", 0.0); // 0..1 small swaps inside sectors

  // bucket by sector
  const sectors: number[][] = new Array(N);
  for (let i = 0; i < N; i++) sectors[i] = [];

  for (const c of cells) {
    const s = Math.floor(c.uAngle * N) % N;
    sectors[s]!.push(c.wedgeIndex);
  }

  // Within each sector, sort by ring then seg (keeps “rays” coherent)
  for (let s = 0; s < N; s++) {
    sectors[s]!.sort((wa, wb) => wa - wb);
    // Optional jitter swaps to break perfect rigidity but keep invertible
    const swaps = Math.round(JITTER * sectors[s]!.length);
    for (let k = 0; k < swaps; k++) {
      const a = Math.floor(rand() * sectors[s]!.length);
      const b = Math.floor(rand() * sectors[s]!.length);
      const tmp = sectors[s]![a]!;
      sectors[s]![a] = sectors[s]![b]!;
      sectors[s]![b] = tmp;
    }
  }

  // Round robin: take one from each sector, then next orbit, etc.
  const wedgeOrder: number[] = [];
  let maxLen = 0;
  for (const arr of sectors) maxLen = Math.max(maxLen, arr.length);

  for (let i = 0; i < maxLen; i++) {
    for (let s = 0; s < N; s++) {
      const w = sectors[s]![i];
      if (w == null) continue;
      wedgeOrder.push(w);
      if (wedgeOrder.length >= usedWedges) break;
    }
    if (wedgeOrder.length >= usedWedges) break;
  }

  // Ensure bijection
  const seen = new Uint8Array(usedWedges);
  const fixed: number[] = [];
  for (const w of wedgeOrder) {
    if (w >= 0 && w < usedWedges && !seen[w]) { seen[w] = 1; fixed.push(w); }
  }
  for (let w = 0; w < usedWedges; w++) if (!seen[w]) fixed.push(w);

  return { wedgeOrder: fixed.slice(0, usedWedges), debug: { N, JITTER } };
}

// 4) LANDSCAPE: horizon function over angle; group ground/sky
function buildLandscapePermutation(cells: Cell[], usedWedges: number, seed: number) {
  const rand = mulberry32(seed);

  // Horizon parameters (0..1 in uRing space)
  const BASE = clamp(envNum("LAND_BASE", 0.55), 0.05, 0.95);  // average horizon height
  const AMP = clamp(envNum("LAND_A", 0.18), 0.0, 0.6);        // amplitude
  const OCT = Math.max(1, Math.round(envNum("LAND_OCT", 4))); // fbm octaves
  const FREQ = clamp(envNum("LAND_FREQ", 1.5), 0.2, 10.0);
  const NOISE = clamp(envNum("LAND_NOISE", 0.10), 0.0, 0.5);

  // simple fbm-like sum of sines (deterministic)
  function fbm(u: number) {
    let a = 1.0;
    let f = FREQ;
    let s = 0;
    let norm = 0;
    for (let i = 0; i < OCT; i++) {
      const phase = (seed % 1000) * 0.001 * (i + 1);
      s += a * Math.sin((u * Math.PI * 2) * f + phase);
      norm += a;
      a *= 0.5;
      f *= 2.0;
    }
    return norm > 0 ? s / norm : 0;
  }

  // Signed distance to horizon: d = uRing - horizon(uAngle)
  // Ground if d >= 0 (below/at horizon), Sky if d < 0
  const scored = cells.map((c) => {
    const h = BASE + AMP * fbm(c.uAngle);
    const d = c.uRing - h;
    const n = (rand() * 2 - 1) * NOISE;
    const score = d + n;
    return { w: c.wedgeIndex, d, score, theta: c.thetaDeg };
  });

  const ground = scored.filter((x) => x.d >= 0);
  const sky = scored.filter((x) => x.d < 0);

  // To emphasize silhouette: near-horizon first, then deeper ground, then sky.
  ground.sort((a, b) => (Math.abs(a.d) - Math.abs(b.d)) || (a.theta - b.theta) || (a.w - b.w));
  sky.sort((a, b) => (Math.abs(a.d) - Math.abs(b.d)) || (a.theta - b.theta) || (a.w - b.w));

  // Combine: near-horizon (ground+sky interleaved), then remaining
  const wedgeOrder: number[] = [];
  const m = Math.max(ground.length, sky.length);

  for (let i = 0; i < m; i++) {
    if (i < ground.length) wedgeOrder.push(ground[i]!.w);
    if (i < sky.length) wedgeOrder.push(sky[i]!.w);
    if (wedgeOrder.length >= usedWedges) break;
  }

  // Ensure bijection
  const seen = new Uint8Array(usedWedges);
  const fixed: number[] = [];
  for (const w of wedgeOrder) {
    if (w >= 0 && w < usedWedges && !seen[w]) { seen[w] = 1; fixed.push(w); }
  }
  for (let w = 0; w < usedWedges; w++) if (!seen[w]) fixed.push(w);

  return {
    wedgeOrder: fixed.slice(0, usedWedges),
    debug: { BASE, AMP, OCT, FREQ, NOISE, ground: ground.length, sky: sky.length },
  };
}

// -------------------- main entry --------------------

export function buildBinaryPermutationV1(input?: Partial<BuildPermutationInput> & { params: V1Params; usedWedges: number; startAngleDeg: number }): Permutation {
  if (!input) throw new Error("buildBinaryPermutationV1: missing input");

  const style: BinaryStyleName = (input.style ?? envStyle()) as any;
  const usedWedges = input.usedWedges | 0;
  const params = input.params;
  const startAngleDeg = Number.isFinite(input.startAngleDeg) ? (input.startAngleDeg as number) : -90;
  const seed = (input.seed ?? envSeed()) >>> 0;

  if (usedWedges <= 0) {
    const { forward, inverse } = identityPermutation(0);
    return { style: "none", usedWedges: 0, forward, inverse, debug: { reason: "usedWedges<=0" } };
  }

  const cells = buildCells(params, usedWedges, startAngleDeg);

  if (style === "none") {
    const { forward, inverse } = identityPermutation(usedWedges);
    return { style, usedWedges, forward, inverse, debug: { style, seed } };
  }

  let wedgeOrder: number[] = [];
  let dbg: any = { style, seed };

  if (style === "spiral") {
    const r = buildSpiralPermutation(cells, usedWedges, seed);
    wedgeOrder = r.wedgeOrder;
    dbg = { ...dbg, ...r.debug };
  } else if (style === "ridges") {
    const r = buildRidgesPermutation(cells, usedWedges, seed);
    wedgeOrder = r.wedgeOrder;
    dbg = { ...dbg, ...r.debug };
  } else if (style === "snowflake") {
    const r = buildSnowflakePermutation(cells, usedWedges, seed);
    wedgeOrder = r.wedgeOrder;
    dbg = { ...dbg, ...r.debug };
  } else if (style === "landscape") {
    const r = buildLandscapePermutation(cells, usedWedges, seed);
    wedgeOrder = r.wedgeOrder;
    dbg = { ...dbg, ...r.debug };
  } else {
    const { forward, inverse } = identityPermutation(usedWedges);
    return { style: "none", usedWedges, forward, inverse, debug: { style, seed, fallback: true } };
  }

  const { forward, inverse } = toPermutationFromWedgeOrder(wedgeOrder, usedWedges);
  return { style, usedWedges, forward, inverse, debug: dbg };
}

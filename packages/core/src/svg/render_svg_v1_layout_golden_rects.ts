// packages/core/src/svg/render_svg_v1_layout_golden_rects.ts
//
// Experimental layout renderer: "golden rects"
// Recursively splits a big payload rectangle by phi and assigns each bit to a leaf cell.
//
// Goal aesthetic: growth / branching / shells / proportion rhythm.
// Keeps 214 canonical bits.

import { binaryV1PackIdToBits214 } from "../spec_v1";

export type RenderBinaryLayoutGoldenRectsInput = {
  size?: number;
  eyocodeId: string;

  background?: string;
  black?: string;
  white?: string;
};

type Rect = { x0: number; y0: number; x1: number; y1: number };

export function renderBinaryLayoutGoldenRectsSvgV1(
  input: RenderBinaryLayoutGoldenRectsInput
): { svg: string; debug: any } {
  const size = input.size ?? 768;

  const background = input.background ?? "#ffffff";
  const black = input.black ?? "#000000";
  const white = input.white ?? "#e6e6e6";

  const packed = binaryV1PackIdToBits214(input.eyocodeId);
  if (!packed.ok || !packed.bits214) throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits = packed.bits214;

  // Env knobs
  const PAD = Number(process.env.GOLD_PAD ?? "0.14");
  const GAP = Number(process.env.GOLD_GAP ?? "2.0");           // px gap between cells
  const ROUND = Number(process.env.GOLD_ROUND ?? "4.0");       // px corner radius
  const SEED = (Number(process.env.GOLD_SEED ?? "12345") >>> 0);
  const J = Number(process.env.GOLD_JITTER ?? "0");            // px edge jitter (small)

  const rng = mulberry32(SEED);

  const parts: string[] = [];
  parts.push(svgHeader(size, background));
  parts.push(registrationMarksV1({ size }));

  // Payload area (avoid marker contamination)
  const xL = size * PAD;
  const xR = size * (1 - PAD);
  const yT = size * PAD;
  const yB = size * (1 - PAD);

  // Build 214 leaf rects by recursive phi splits
  const leaves = splitToN({ x0: xL, y0: yT, x1: xR, y1: yB }, bits.length, rng, J);

  for (let i = 0; i < bits.length; i++) {
    const bit = bits[i] & 1;
    const r = insetRect(leaves[i]!, GAP);

    const w = Math.max(1, r.x1 - r.x0);
    const h = Math.max(1, r.y1 - r.y0);
    const rx = Math.min(ROUND, Math.min(w, h) * 0.35);

    parts.push(
      `<rect x="${r.x0.toFixed(2)}" y="${r.y0.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(
        2
      )}" rx="${rx.toFixed(2)}" ry="${rx.toFixed(2)}" fill="${bit ? black : white}" data-i="${i}" />`
    );
  }

  parts.push(svgFooter());

  return {
    svg: parts.join("\n"),
    debug: {
      mode: "layout:golden_rects",
      size,
      knobs: { PAD, GAP, ROUND, SEED, J },
      pack: packed.debug ?? null,
    },
  };
}

// ---------------- helpers ----------------

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function svgHeader(size: number, background: string) {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">\n` +
    `<rect x="0" y="0" width="${size}" height="${size}" fill="${background}" />`
  );
}

function svgFooter() {
  return `</svg>`;
}

function circle(cx: number, cy: number, r: number, fill: string) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" />`;
}

function rectEl(x: number, y: number, w: number, h: number, fill: string) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" />`;
}

function registrationMarksV1(params: {
  size: number;
  insetPx?: number;
  finderSizePx?: number;
  ringPx?: number;
  calibDotRadiusPx?: number;
}) {
  const size = params.size;

  const insetPx = params.insetPx ?? Math.round(size * 0.07);
  const finderSize = params.finderSizePx ?? Math.round(size * 0.085);
  const ringPx = params.ringPx ?? Math.max(2, Math.round(finderSize * 0.18));
  const rCalib = params.calibDotRadiusPx ?? Math.max(3, Math.round(size * 0.012));

  const xL = insetPx;
  const xR = size - insetPx - finderSize;
  const yT = insetPx;
  const yB = size - insetPx - finderSize;

  const drawFinder = (x: number, y: number) => {
    const outer = rectEl(x, y, finderSize, finderSize, "#000000");
    const inner = rectEl(x + ringPx, y + ringPx, finderSize - 2 * ringPx, finderSize - 2 * ringPx, "#ffffff");
    const coreInset = 2 * ringPx;
    const core = rectEl(x + coreInset, y + coreInset, finderSize - 2 * coreInset, finderSize - 2 * coreInset, "#000000");
    return [outer, inner, core].join("\n");
  };

  const tl = drawFinder(xL, yT);
  const bl = drawFinder(xL, yB);
  const br = drawFinder(xR, yB);

  const trX = size - insetPx;
  const trY = insetPx;
  const trCalib = circle(trX, trY, rCalib, "#ffffff");

  return [tl, bl, br, trCalib].filter(Boolean).join("\n");
}

function insetRect(r: Rect, gap: number): Rect {
  return { x0: r.x0 + gap, y0: r.y0 + gap, x1: r.x1 - gap, y1: r.y1 - gap };
}

function splitToN(root: Rect, n: number, rng: () => number, jitterPx: number): Rect[] {
  const phi = 1.618033988749895;

  // Start with one rect, keep splitting largest rect until we have n leaves
  let leaves: Rect[] = [root];

  while (leaves.length < n) {
    // pick largest by area
    let best = 0;
    let bestArea = -1;
    for (let i = 0; i < leaves.length; i++) {
      const r = leaves[i]!;
      const a = Math.max(1, (r.x1 - r.x0)) * Math.max(1, (r.y1 - r.y0));
      if (a > bestArea) {
        bestArea = a;
        best = i;
      }
    }

    const r = leaves[best]!;
    leaves.splice(best, 1);

    const w = r.x1 - r.x0;
    const h = r.y1 - r.y0;

    // Split direction: mostly along the longer axis, with some randomness
    const splitVertical = w > h ? (rng() < 0.85) : (rng() < 0.15);

    if (splitVertical) {
      const cut = w / phi;
      const xCut = r.x0 + cut + (jitterPx ? (rng() * 2 - 1) * jitterPx : 0);
      leaves.push({ x0: r.x0, y0: r.y0, x1: xCut, y1: r.y1 });
      leaves.push({ x0: xCut, y0: r.y0, x1: r.x1, y1: r.y1 });
    } else {
      const cut = h / phi;
      const yCut = r.y0 + cut + (jitterPx ? (rng() * 2 - 1) * jitterPx : 0);
      leaves.push({ x0: r.x0, y0: r.y0, x1: r.x1, y1: yCut });
      leaves.push({ x0: r.x0, y0: yCut, x1: r.x1, y1: r.y1 });
    }

    // Safety in case of numeric weirdness
    if (leaves.length > n * 4) break;
  }

  // If we overshot, merge extra by slicing
  if (leaves.length > n) leaves = leaves.slice(0, n);

  return leaves;
}

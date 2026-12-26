// packages/core/src/decode/sample_tag10_v1.ts
//
// EYOCODE Binary — Tag10 sampler (canonical-warped space)
//
// Reads the 10 vertical bars left of the BR finder square.
// Sample in CANONICAL space (post-warp) so it is stable.

import type { RGBAImage } from "./align_v1";
import { TAG10_BITS, tag10BarRectsFromSize, splitStylePalette } from "../svg/tag10_inject_v1";

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function getPixel(raw: Uint8Array, width: number, x: number, y: number) {
  const i = (y * width + x) * 4;
  return { r: raw[i], g: raw[i + 1], b: raw[i + 2], a: raw[i + 3] };
}

function luma(r: number, g: number, b: number) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function sampleRectMeanLuma(img: RGBAImage, rect: { x: number; y: number; w: number; h: number }) {
  // Sample a thin vertical slice centered in the bar to avoid edge AA
  const x0 = clamp(Math.round(rect.x + rect.w * 0.35), 0, img.width - 1);
  const x1 = clamp(Math.round(rect.x + rect.w * 0.65), 0, img.width - 1);
  const y0 = clamp(Math.round(rect.y + rect.h * 0.10), 0, img.height - 1);
  const y1 = clamp(Math.round(rect.y + rect.h * 0.90), 0, img.height - 1);

  let sum = 0;
  let n = 0;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = getPixel(img.raw, img.width, x, y);
      if (p.a < 10) continue;
      sum += luma(p.r, p.g, p.b);
      n++;
    }
  }

  return n ? sum / n : 255;
}

export function sampleTag10U10FromWarped(
  warped: RGBAImage,
  opts?: {
    // threshold in luma space (0..255): <= is "black"
    blackMaxLuma?: number; // default 95
    // require some confidence margin
    marginMin?: number; // default 20
  }
):
  | { ok: true; u10: number; bits10: number[]; styleId: number; palette8: number; debug: any }
  | { ok: false; error: string; debug?: any } {
  const size = warped.width; // expected square canonical
  if (warped.width !== warped.height) return { ok: false, error: "warped not square" };

  const blackMax = opts?.blackMaxLuma ?? 95;
  const marginMin = opts?.marginMin ?? 20;

  const rects = tag10BarRectsFromSize(size);

  const bits10: number[] = new Array(TAG10_BITS).fill(0);
  const lumas: number[] = new Array(TAG10_BITS).fill(255);

  let marginSum = 0;

  for (let i = 0; i < TAG10_BITS; i++) {
    const Y = sampleRectMeanLuma(warped, rects[i]!);
    lumas[i] = Y;

    const bit = Y <= blackMax ? 1 : 0;
    bits10[i] = bit;

    // crude confidence: distance from threshold
    marginSum += Math.abs(Y - blackMax);
  }

  const marginAvg = marginSum / TAG10_BITS;

  // Pack bits (LSB-first)
  let u10 = 0;
  for (let i = 0; i < TAG10_BITS; i++) u10 |= (bits10[i]! & 1) << i;

  const sp = splitStylePalette(u10);

  // If it’s basically noise (all white and tiny margin), report not-found.
  // This avoids “random geometry selection” on older tags that didn’t include Tag10.
  const ones = bits10.reduce((a, b) => a + (b & 1), 0);
  const looksEmpty = ones === 0;
  const confidentEnough = marginAvg >= marginMin;

  if (looksEmpty && !confidentEnough) {
    return {
      ok: false,
      error: "tag10 not found",
      debug: { size, rects, lumas, bits10, u10, marginAvg, blackMax, marginMin },
    };
  }

  return {
    ok: true,
    u10,
    bits10,
    styleId: sp.styleId,
    palette8: sp.palette8,
    debug: { size, rects, lumas, bits10, u10, marginAvg, blackMax, marginMin, ones },
  };
}

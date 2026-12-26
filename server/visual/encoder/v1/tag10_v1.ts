// server/visual/encoder/v1/tag10_v1.ts
//
// EYOCODE Binary — 10-bit "tall bar" tag (style/palette selector)
//
// Placement rule (canonical/logical space):
// - Tag sits to the LEFT of the BR locator square.
// - Maintain a fixed GAP_PX between the tag and the BR locator.
// - Bars are vertical, full height matching the BR locator height.
// - 10 bars encode 10 bits: black = 1, empty = 0.
//
// Design goals:
// - Works across multiple geometries by accepting the BR locator rect as input.
// - Decoder is robust-ish by using local background sampling per bit (no global thresholds).
// - Exportable: bits can represent style + palette, etc.

export type Rect = { x: number; y: number; w: number; h: number };

export const TAG10_BITS = 10;

export type Tag10Params = {
  bits: number; // 0..1023
  // Placement relative to BR locator rect:
  gapPx?: number;     // horizontal gap between tag and BR locator
  barGapPx?: number;  // gap between bars
  barWpx?: number;    // width of each bar
  // Rendering:
  onFill?: string;    // fill for "1"
};

export type Tag10Layout = {
  br: Rect;
  tag: Rect;          // bounding rect covering all bars
  bars: Rect[];       // per-bit rects in left-to-right order (bit 0 is leftmost)
};

export function clampInt(n: number, lo: number, hi: number): number {
  n = Math.floor(n);
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}

export function bitsFromU10(u10: number): number[] {
  u10 = clampInt(u10, 0, (1 << TAG10_BITS) - 1);
  const out: number[] = [];
  for (let i = 0; i < TAG10_BITS; i++) {
    out.push((u10 >> i) & 1);
  }
  return out;
}

export function u10FromBitsLSB(bits: number[]): number {
  let v = 0;
  for (let i = 0; i < TAG10_BITS; i++) {
    const b = bits[i] ? 1 : 0;
    v |= (b << i);
  }
  return v >>> 0;
}

/**
 * Compute tag+bar rects from the BR locator rect.
 * By default, bars sit left of BR with:
 *   gap=10px, barW=4px, barGap=2px, height=br.h
 */
export function tag10LayoutFromBR(br: Rect, opts?: Omit<Tag10Params, "bits">): Tag10Layout {
  const gapPx = opts?.gapPx ?? 10;
  const barGapPx = opts?.barGapPx ?? 2;
  const barWpx = opts?.barWpx ?? 4;

  const totalBarsW = TAG10_BITS * barWpx + (TAG10_BITS - 1) * barGapPx;

  const tagW = totalBarsW;
  const tagH = br.h;

  // Tag right edge is (br.x - gap)
  const tagX = br.x - gapPx - tagW;
  const tagY = br.y;

  const tag: Rect = { x: tagX, y: tagY, w: tagW, h: tagH };

  const bars: Rect[] = [];
  for (let i = 0; i < TAG10_BITS; i++) {
    const x = tagX + i * (barWpx + barGapPx);
    bars.push({ x, y: tagY, w: barWpx, h: tagH });
  }

  return { br, tag, bars };
}

/**
 * Render bars as SVG rects. "1" draws a filled rect, "0" draws nothing.
 * This keeps "0" from introducing extra ink.
 */
export function svgTag10Bars(bitsU10: number, brRect: Rect, opts?: Omit<Tag10Params, "bits">): string {
  const fill = opts?.onFill ?? "#000";
  const layout = tag10LayoutFromBR(brRect, opts);
  const bits = bitsFromU10(bitsU10);

  let out = "";
  for (let i = 0; i < TAG10_BITS; i++) {
    if (!bits[i]) continue;
    const r = layout.bars[i];
    out += `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" fill="${fill}"/>`;
  }
  return out;
}

// ---------- Decoder ----------

export type Tag10DecodeResult = {
  ok: boolean;
  bits: number[];      // length 10, LSB-first
  u10: number;         // 0..1023
  confidence: number;  // 0..1
  // Debug: per-bit scores where >0 means "bar darker than local background"
  scores: number[];
};

/**
 * Read average luminance of a rect in an RGBA buffer.
 * Assumes canonical space (no further distortion).
 */
export function meanLumaRGBA(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rect: Rect
): number {
  const x0 = clampInt(rect.x, 0, width - 1);
  const y0 = clampInt(rect.y, 0, height - 1);
  const x1 = clampInt(rect.x + rect.w, 0, width);
  const y1 = clampInt(rect.y + rect.h, 0, height);

  let sum = 0;
  let n = 0;

  // Sample every pixel; if you want faster, stride, but keep simple/robust first.
  for (let y = y0; y < y1; y++) {
    let idx = (y * width + x0) * 4;
    for (let x = x0; x < x1; x++) {
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      // Rec. 709-ish luma
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += l;
      n++;
      idx += 4;
    }
  }

  return n ? sum / n : 255;
}

/**
 * Decode tag by comparing each bar area to a local background area just above it.
 * This avoids relying on a global threshold and survives padFill shifts.
 *
 * For each bar rect:
 * - barL = mean luma in bar rect
 * - bgL  = mean luma in a "background" rect above bar (same width, small height)
 * - score = bgL - barL
 *   if score is big => bar is darker than background => bit = 1
 */
export function decodeTag10FromRGBA(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  brRect: Rect,
  opts?: {
    gapPx?: number;
    barGapPx?: number;
    barWpx?: number;
    // background sampling band:
    bgBandHpx?: number;    // height of the band above bars
    bgOffsetPx?: number;   // how far above the bar top
    // decision:
    scoreThresh?: number;  // minimum (bgL - barL) to count as "on"
  }
): Tag10DecodeResult {
  const layout = tag10LayoutFromBR(brRect, {
    gapPx: opts?.gapPx,
    barGapPx: opts?.barGapPx,
    barWpx: opts?.barWpx,
  });

  const bgBandHpx = opts?.bgBandHpx ?? Math.max(4, Math.floor(brRect.h * 0.18));
  const bgOffsetPx = opts?.bgOffsetPx ?? 4;

  // Threshold in luma units (0..255). This is deliberately modest because we’re
  // comparing against local background; tune if needed after first tests.
  const scoreThresh = opts?.scoreThresh ?? 18;

  const bits: number[] = new Array(TAG10_BITS).fill(0);
  const scores: number[] = new Array(TAG10_BITS).fill(0);

  let strong = 0;

  for (let i = 0; i < TAG10_BITS; i++) {
    const bar = layout.bars[i];

    // Background rect just above the bar (same width).
    const bg: Rect = {
      x: bar.x,
      y: bar.y - bgOffsetPx - bgBandHpx,
      w: bar.w,
      h: bgBandHpx,
    };

    const barL = meanLumaRGBA(rgba, width, height, bar);
    const bgL = meanLumaRGBA(rgba, width, height, bg);

    const score = bgL - barL; // positive means bar is darker than bg
    scores[i] = score;

    const on = score >= scoreThresh ? 1 : 0;
    bits[i] = on;

    // Confidence contribution: how far beyond threshold?
    if (on) strong += Math.min(1, (score - scoreThresh) / 40);
    else strong += Math.min(1, (scoreThresh - score) / 40);
  }

  const confidence = strong / TAG10_BITS;
  const u10 = u10FromBitsLSB(bits);

  // "ok" gate: you can tighten later. For now: require decent confidence.
  const ok = confidence >= 0.55;

  return { ok, bits, u10, confidence, scores };
}

/**
 * Helpers for splitting 10 bits into (styleId, paletteId).
 * Default layout:
 * - styleId: 2 LSBs (0..3)  -> 4 geometries
 * - paletteId: remaining 8 bits (0..255)
 */
export function splitStylePalette(u10: number): { styleId: number; palette8: number } {
  u10 = clampInt(u10, 0, 1023);
  const styleId = u10 & 0b11;
  const palette8 = (u10 >> 2) & 0xff;
  return { styleId, palette8 };
}

export function packStylePalette(styleId: number, palette8: number): number {
  styleId = clampInt(styleId, 0, 3);
  palette8 = clampInt(palette8, 0, 255);
  return (palette8 << 2) | styleId;
}

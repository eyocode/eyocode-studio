// packages/core/src/svg/tag10_inject_v1.ts
//
// EYOCODE Binary — Tag10 injection (10-bit vertical bars)
// -------------------------------------------------------
// Placement is derived from the same defaults used in registrationMarksV1 in your renderers:
//
//   insetPx      = round(size * 0.07)
//   finderSizePx = round(size * 0.085)
//   BR finder top-left = (size - insetPx - finderSizePx, size - insetPx - finderSizePx)
//
// Tag10 bars:
// - 10 vertical bars, height = finderSizePx
// - placed left of BR finder with GAP=10px (default)
// - black means bit=1; absence means bit=0
//
// Bits are rendered MSB-left / LSB-right:
// - leftmost bar = bit9
// - rightmost bar = bit0
//
// (This is a visual-only convention; decode should match the same ordering.)

export const TAG10_BITS = 10;

export type Rect = { x: number; y: number; w: number; h: number };

export type Tag10InjectOpts = {
  // must match registrationMarks defaults unless you intentionally override
  insetPx?: number; // default round(size * 0.07)
  finderSizePx?: number; // default round(size * 0.085)

  // tag geometry
  gapPx?: number; // default 10
  barWpx?: number; // default derived from finderSize
  barGapPx?: number; // default derived from finderSize

  // color
  black?: string; // default #000000
};

function clampInt(v: number, lo: number, hi: number) {
  v = v | 0;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

export function brFinderRectFromSize(size: number, opts?: Pick<Tag10InjectOpts, "insetPx" | "finderSizePx">): Rect {
  const insetPx = opts?.insetPx ?? Math.round(size * 0.07);
  const finderSizePx = opts?.finderSizePx ?? Math.round(size * 0.085);

  const xR = size - insetPx - finderSizePx;
  const yB = size - insetPx - finderSizePx;

  return { x: xR, y: yB, w: finderSizePx, h: finderSizePx };
}

/**
 * Shared rect model (use this for BOTH injection and decode sampling).
 *
 * Default bar sizing is proportional to finder size so it scales.
 */
export function tag10BarRectsFromSize(size: number, opts?: Tag10InjectOpts): Rect[] {
  const br = brFinderRectFromSize(size, opts);

  const gapPx = opts?.gapPx ?? 10;

  // Defaults that scale nicely across 256..2048
  const barWpx = opts?.barWpx ?? Math.max(2, Math.round(br.w * 0.16));
  const barGapPx = opts?.barGapPx ?? Math.max(1, Math.round(barWpx * 0.38));

  const totalW = TAG10_BITS * barWpx + (TAG10_BITS - 1) * barGapPx;

  const x0 = br.x - gapPx - totalW;
  const y0 = br.y;

  const out: Rect[] = [];
  for (let i = 0; i < TAG10_BITS; i++) {
    const x = x0 + i * (barWpx + barGapPx);
    out.push({ x, y: y0, w: barWpx, h: br.h });
  }
  return out;
}

export function bitsU10ToBits10(u10: number): number[] {
  u10 = clampInt(u10, 0, (1 << TAG10_BITS) - 1);
  const out: number[] = [];
  for (let i = 0; i < TAG10_BITS; i++) out.push((u10 >> i) & 1);
  return out;
}

function rectEl(x: number, y: number, w: number, h: number, fill: string) {
  return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${fill}" />`;
}

/**
 * Returns only the <rect> bars markup (no <svg> wrapper).
 */
export function svgTag10BarsFromSize(size: number, bitsU10: number, opts?: Tag10InjectOpts): string {
  const black = opts?.black ?? "#000000";
  const rects = tag10BarRectsFromSize(size, opts);

  // Render MSB-left / LSB-right:
  //   leftmost bar i=0 shows bit9
  //   rightmost bar i=9 shows bit0
  const u10 = clampInt(bitsU10, 0, (1 << TAG10_BITS) - 1);

  const parts: string[] = [];
  for (let i = 0; i < TAG10_BITS; i++) {
    const bitIndex = TAG10_BITS - 1 - i;
    const on = ((u10 >> bitIndex) & 1) === 1;
    if (on) {
      const r = rects[i]!;
      parts.push(rectEl(r.x, r.y, r.w, r.h, black));
    }
  }
  return parts.join("\n");
}

/**
 * Inject Tag10 bars into an existing SVG string.
 * Strategy: insert immediately before </svg>.
 */
export function injectTag10IntoSvg(svg: string, size: number, bitsU10: number, opts?: Tag10InjectOpts): string {
  const tag = svgTag10BarsFromSize(size, bitsU10, opts);
  if (!tag) return svg;

  const idx = svg.lastIndexOf("</svg>");
  if (idx === -1) return svg + "\n" + tag;

  return svg.slice(0, idx) + "\n" + tag + "\n" + svg.slice(idx);
}

/**
 * Pack 2-bit styleId + 8-bit palette8 into a 10-bit integer.
 * styleId is in low 2 bits, palette8 in high 8 bits.
 */
export function packStylePalette(styleId: number, palette8: number): number {
  styleId = clampInt(styleId, 0, 3);
  palette8 = clampInt(palette8, 0, 255);
  return (palette8 << 2) | styleId;
}

export function splitStylePalette(u10: number): { styleId: number; palette8: number } {
  u10 = clampInt(u10, 0, 1023);
  return { styleId: u10 & 0b11, palette8: (u10 >> 2) & 0xff };
}

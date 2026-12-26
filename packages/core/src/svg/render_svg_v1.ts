// packages/core/src/svg/render_svg_v1.ts
//
// EYOCODE Binary SVG renderer (V1 geometry).
//
// Supports two geometries:
// - "ring": canonical wedge/ring symbol (legacy V1 binary)
// - "phyllotaxis": sunflower dots (production default)
//
// IMPORTANT:
// - Geometry selection is explicit (input.geometry) and defaults to "phyllotaxis".
// - Phyllotaxis does NOT go through the styled/gallery renderer.

import type { V1Params } from "../v1/params";
import { V1_DEFAULT_PARAMS } from "../v1/params";
import { binaryV1PackIdToBits214, binaryV1TotalWedges } from "../spec_v1";
import { renderBinaryLayoutPhyllotaxisSvgV1 } from "./render_svg_v1_layout_phyllotaxis";

export type BinaryGeometryV1 = "ring" | "phyllotaxis";

export type RenderBinaryV1Input = {
  size?: number; // px (square)
  params?: V1Params;

  // Geometry selector (default: phyllotaxis)
  geometry?: BinaryGeometryV1;

  // Option A (preferred): supply ID and let spec pack to 214 bits
  eyocodeId?: string;

  // Option B (legacy): supply raw bits
  bits?: Uint8Array; // 0/1 entries
  bitLength?: number;

  // visual controls (ring-only)
  startAngleDeg?: number; // default -90 (matches main eyocode)
  maxWedges?: number; // optional cap to intentionally leave outer capacity unused

  // colors
  background?: string; // default #ffffff (ring), phyllotaxis uses its own default if not provided
  black?: string; // default #000000
  white?: string; // default #ffffff (ring-only)
};

export function renderBinarySvgV1(input: RenderBinaryV1Input): string {
  const geometry: BinaryGeometryV1 = input.geometry ?? "phyllotaxis";

  // ---- PHYLLOTAXIS path (production) ----
  if (geometry === "phyllotaxis") {
    const eyocodeId = input.eyocodeId;
    if (!eyocodeId) {
      throw new Error(`renderBinarySvgV1(phyllotaxis): requires { eyocodeId }`);
    }
    const ret = renderBinaryLayoutPhyllotaxisSvgV1({
      size: input.size,
      eyocodeId,
      background: input.background,
      black: input.black,
    });
    return ret.svg;
  }

  // ---- RING path (legacy wedge renderer) ----
  return renderBinaryRingSvgV1(input);
}

// =====================================================================
// Ring renderer (existing implementation, with correct spec pack handling)
// =====================================================================

function renderBinaryRingSvgV1(input: RenderBinaryV1Input): string {
  const size = input.size ?? 512;
  const params = input.params ?? V1_DEFAULT_PARAMS;

  const background = input.background ?? "#ffffff";
  const black = input.black ?? "#000000";
  const white = input.white ?? "#ffffff";

  const cx = size / 2;
  const cy = size / 2;

  // Match main eyocode’s "symbol radius" convention:
  const R_BASE_FRAC = 0.95;
  const R = (size / 2) * R_BASE_FRAC;

  // radii in px
  const rInnerCore = R * (params as any).innerCoreRadius;
  const rDataInner = R * (params as any).dataRingInnerRadius;
  const rDataOuter = R * (params as any).dataRingOuterRadius;

  const ringCount = (params as any).irisRings as number;
  const segmentsPerRing = (params as any).ringSegments as number[];

  // capacity
  const totalCapacityWedges = segmentsPerRing.reduce((a, b) => a + b, 0);
  const maxWedges = Math.min(input.maxWedges ?? totalCapacityWedges, totalCapacityWedges);

  // Angles
  const startAngle0 = input.startAngleDeg ?? -90;

  // Even ring thickness (matching main encodeV1)
  const ringBand = rDataOuter - rDataInner;
  const ringThickness = ringBand / ringCount;

  // ---- Resolve bitstream source ----
  let bits: Uint8Array;
  let bitLength: number;

  if (typeof input.eyocodeId === "string" && input.eyocodeId.length > 0) {
    // Spec pack -> exactly 214 bits
    const packed = binaryV1PackIdToBits214(input.eyocodeId);
    if (!packed.ok || !packed.bits214) {
      throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
    }
    bitLength = packed.bits214.length;
    bits = Uint8Array.from(packed.bits214.map((b) => b & 1));
  } else {
    // Legacy path
    if (!input.bits || typeof input.bitLength !== "number") {
      throw new Error(`renderBinarySvgV1(ring): provide either { eyocodeId } OR { bits, bitLength }.`);
    }
    bits = input.bits;
    bitLength = input.bitLength;
  }

  // Optional: sanity check if caller is aiming for full capacity usage
  const cap = binaryV1TotalWedges(params as any);
  if (bitLength > cap && (input.maxWedges == null || input.maxWedges >= cap)) {
    // eslint-disable-next-line no-console
    console.warn(
      `[renderBinarySvgV1] bitLength (${bitLength}) exceeds wedge capacity (${cap}). ` +
        `Wedges beyond capacity will be truncated.`
    );
  }

  const parts: string[] = [];
  parts.push(svgHeader(size, background));

  // Finders / registration (monochrome)
  parts.push(registrationMarksV1({ size }));

  // Undercoat disc to reduce AA seams between wedges (same strategy as main)
  parts.push(circle(cx, cy, rDataOuter, white));

  // Emit wedges
  let bitIdx = 0;
  let wedgeEmitted = 0;

  for (let ring = 0; ring < ringCount; ring++) {
    const nSeg = segmentsPerRing[ring]!;
    const step = 360 / nSeg;

    const rInner = rDataInner + ring * ringThickness;
    const rOuter = rInner + ringThickness;

    for (let seg = 0; seg < nSeg; seg++) {
      if (wedgeEmitted >= maxWedges) break;

      const a0 = startAngle0 + seg * step;
      const a1 = startAngle0 + (seg + 1) * step;

      const bit = bitIdx < bitLength ? ((bits[bitIdx] ?? 0) & 1) : 0;
      bitIdx++;
      wedgeEmitted++;

      const fill = bit ? black : white;

      parts.push(
        path(
          annularWedgePath(cx, cy, rOuter, rInner, a0, a1),
          fill,
          `data-wedge="1" data-mode="binary" data-ring="${ring}" data-seg="${seg}" data-bit-index="${bitIdx - 1}"`
        )
      );
    }
    if (wedgeEmitted >= maxWedges) break;
  }

  // Pupil last so it stays on top
  parts.push(circle(cx, cy, rInnerCore, black));

  parts.push(svgFooter());
  return parts.join("\n");
}

// ---------------------------------------------------------------------
// SVG primitives
// ---------------------------------------------------------------------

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

function circle(cx: number, cy: number, r: number, fill: string, stroke?: string, strokeWidth?: number) {
  const s = stroke ? ` stroke="${stroke}"` : "";
  const sw = stroke && strokeWidth ? ` stroke-width="${strokeWidth}"` : "";
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${s}${sw} />`;
}

function rect(x: number, y: number, w: number, h: number, fill: string, stroke?: string, strokeWidth?: number) {
  const s = stroke ? ` stroke="${stroke}"` : "";
  const sw = stroke && strokeWidth ? ` stroke-width="${strokeWidth}"` : "";
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${s}${sw} />`;
}

function path(d: string, fill: string, extra?: string) {
  return `<path d="${d}" fill="${fill}"${extra ? " " + extra : ""} />`;
}

function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const a = degToRad(angleDeg);
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function annularWedgePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngleDeg: number,
  endAngleDeg: number
) {
  const startOuter = polarToCartesian(cx, cy, rOuter, startAngleDeg);
  const endOuter = polarToCartesian(cx, cy, rOuter, endAngleDeg);
  const startInner = polarToCartesian(cx, cy, rInner, startAngleDeg);
  const endInner = polarToCartesian(cx, cy, rInner, endAngleDeg);

  const delta = endAngleDeg - startAngleDeg;
  const largeArcFlag = Math.abs(delta) > 180 ? 1 : 0;
  const sweepFlag = delta >= 0 ? 1 : 0;

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArcFlag} ${sweepFlag} ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${rInner} ${rInner} 0 ${largeArcFlag} ${sweepFlag ? 0 : 1} ${startInner.x} ${startInner.y}`,
    "Z",
  ].join(" ");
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
    const outer = rect(x, y, finderSize, finderSize, "#000000");
    const inner = rect(x + ringPx, y + ringPx, finderSize - 2 * ringPx, finderSize - 2 * ringPx, "#ffffff");
    const coreInset = 2 * ringPx;
    const core = rect(x + coreInset, y + coreInset, finderSize - 2 * coreInset, finderSize - 2 * coreInset, "#000000");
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

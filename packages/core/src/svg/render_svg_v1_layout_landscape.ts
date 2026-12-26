// packages/core/src/svg/render_svg_v1_layout_landscape.ts
//
// Experimental renderer: "Landscape bands" layout for binary V1 bits.
// NEW FILE — does not touch existing circular renderer.
//
// Renders canonical 214 bits into 7 horizontal bands (ring0 bottom -> ring6 top).
// Registration marks remain identical (TL/BL/BR nested squares + TR white dot).

import type { V1Params } from "../v1/params";
import { V1_DEFAULT_PARAMS } from "../v1/params";
import type { LayoutV1Params } from "../layout/params_layout_v1";
import { buildLayoutGeometryV1 } from "../layout/geometry_layout_v1";
import { binaryV1PackIdToBits214 } from "../spec_v1";

export type RenderBinaryLayoutLandscapeInput = {
  size?: number;
  params?: V1Params;

  eyocodeId: string;

  // layout styling
  layout?: Partial<LayoutV1Params>;

  // colors
  background?: string; // default #ffffff
  black?: string;      // default #000000
  white?: string;      // default #e6e6e6 (so "white" reads as paper)
};

export function renderBinaryLayoutLandscapeSvgV1(
  input: RenderBinaryLayoutLandscapeInput
): { svg: string; debug: any } {
  const size = input.size ?? 768;
  const params = input.params ?? V1_DEFAULT_PARAMS;

  const background = input.background ?? "#ffffff";
  const black = input.black ?? "#000000";
  const white = input.white ?? "#e6e6e6";

  const packed = binaryV1PackIdToBits214(input.eyocodeId);
  if (!packed.ok || !packed.bits214) throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits214 = packed.bits214;

  const geom = buildLayoutGeometryV1({
    size,
    v1Params: params,
    layoutParams: input.layout ?? {},
  });

  const parts: string[] = [];
  parts.push(svgHeader(size, background));
  parts.push(registrationMarksV1({ size }));

  // draw a subtle payload backing rect (optional, helps readability)
  // (kept very light to avoid messing with marker contrast)
  parts.push(
    `<rect x="${Math.round(size * 0.10)}" y="${Math.round(size * 0.12)}" width="${Math.round(size * 0.80)}" height="${Math.round(size * 0.76)}" fill="#ffffff" opacity="0.0" />`
  );

  // render cells
  for (const c of geom.cells) {
    const bit = bits214[c.i] & 1;
    const fill = bit ? black : white;

    const w = Math.max(1, c.x1 - c.x0);
    const h = Math.max(1, c.y1 - c.y0);

    // gentle rounding to feel less barcode-ish
    const rx = Math.min(w, h) * 0.18;

    parts.push(
      `<rect x="${c.x0.toFixed(2)}" y="${c.y0.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${rx.toFixed(
        2
      )}" ry="${rx.toFixed(2)}" fill="${fill}" data-wedge-index="${c.i}" data-ring="${c.ringIndex}" data-seg="${c.segIndex}" />`
    );
  }

  parts.push(svgFooter());

  return {
    svg: parts.join("\n"),
    debug: {
      mode: "layout_landscape_bands",
      size,
      layout: geom.layout,
      v1: {
        irisRings: params.irisRings,
        ringSegments: params.ringSegments,
        totalWedges: params.ringSegments.reduce((a, b) => a + b, 0),
      },
      pack: packed.debug ?? null,
    },
  };
}

// ---------------------------------------------------------------------
// SVG helpers (copy from your styled renderer; kept local on purpose)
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

function circle(cx: number, cy: number, r: number, fill: string) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" />`;
}

function rect(x: number, y: number, w: number, h: number, fill: string) {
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

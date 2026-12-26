// packages/core/src/svg/render_bits214_v1.ts
//
// Shared renderer helpers for dot-layout geometries.
//
// Model:
// - bits214 is the canonical packed bit order (length 214)
// - centers214[i] is where bit i is placed in payload space
//
// This file intentionally contains NO geometry logic.
// Geometries provide centers; this renders them.

export type Center214 = { i: number; x: number; y: number };

export type RenderBits214DotsInput = {
  size: number;
  bits214: number[]; // length 214
  centers214: Center214[]; // length 214; centers214[i].i should be i (best-effort)
  dotRPx: number;
  fill: string;

  background?: string; // "none" or CSS color
  includeRegistrationMarks?: boolean;

  /**
   * TEST/DEBUG: emit a circle for every payload index (0..213),
   * even when the corresponding bit is 0.
   *
   * - If false/undefined (default): only 1-bits are drawn (production behavior).
   * - If true: circles are emitted for all indices; 0-bits are made invisible via opacity=0
   *   (unless forceAllBitsOn is true).
   */
  emitAllPayloadDots?: boolean;

  /**
   * TEST/DEBUG: force *all* payload dots ON regardless of bits214.
   * This is the “switch I can throw”.
   *
   * Note: enabling this will effectively ignore bits214 for payload visibility.
   * Registration marks remain unchanged.
   */
  forceAllBitsOn?: boolean;
};

export function renderBits214DotsSvgV1(input: RenderBits214DotsInput): string {
  const size = input.size;
  const background = input.background ?? "none";
  const includeMarks = input.includeRegistrationMarks ?? true;

  const emitAll = input.emitAllPayloadDots ?? false;
  const forceAllOn = input.forceAllBitsOn ?? false;

  const parts: string[] = [];
  parts.push(svgHeader(size, background));
  if (includeMarks) parts.push(registrationMarksV1({ size }));

  const bits = input.bits214 ?? [];
  const centers = input.centers214 ?? [];

  // Robustness: clamp to the min length we actually have.
  const N = Math.min(214, bits.length, centers.length);

  for (let i = 0; i < N; i++) {
    const c = centers[i] as any;
    const x = Number(c?.x);
    const y = Number(c?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    const bitOn = ((bits[i] ?? 0) & 1) === 1;

    // Production default: only emit 1-bits.
    if (!emitAll && !forceAllOn) {
      if (!bitOn) continue;
      parts.push(circle(x, y, input.dotRPx, input.fill, i));
      continue;
    }

    // Debug modes:
    // - If forceAllOn: every payload dot is visible (opacity omitted for clean markup)
    // - Else emitAll: emit every dot, but hide 0-bits via opacity=0
    if (forceAllOn) {
      parts.push(circle(x, y, input.dotRPx, input.fill, i));
    } else {
      // emitAll === true here
      const opacity = bitOn ? null : 0; // omit opacity for ON dots; set opacity=0 for OFF dots
      parts.push(circle(x, y, input.dotRPx, input.fill, i, opacity));
    }
  }

  parts.push(svgFooter());
  return parts.join("\n");
}

// ---------------- SVG helpers ----------------

function svgHeader(size: number, background: string) {
  const bg =
    background === "none" || background === "transparent"
      ? ""
      : `<rect x="0" y="0" width="${size}" height="${size}" fill="${background}" />`;

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">\n` +
    bg
  );
}

function svgFooter() {
  return `</svg>`;
}

function circle(cx: number, cy: number, r: number, fill: string, i: number, opacity?: number | null) {
  const op = typeof opacity === "number" ? ` opacity="${opacity}"` : "";
  return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="${fill}"${op} data-i="${i}" />`;
}

function rect(x: number, y: number, w: number, h: number, fill: string) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" />`;
}

/**
 * Registration marks (finder squares).
 * Must match the exclusion logic used by center generators.
 *
 * Cleanup:
 * - Removed legacy TR calibration dot (old color-system artifact).
 * - Finder inner squares are now TRUE TRANSPARENCY via SVG masks (a real cut-out),
 *   while preserving the exact classic finder geometry.
 */
export function registrationMarksV1(params: {
  size: number;
  insetPx?: number;
  finderSizePx?: number;
  ringPx?: number;
  calibDotRadiusPx?: number; // kept for signature compatibility; unused
}) {
  const size = params.size;

  const insetPx = params.insetPx ?? Math.round(size * 0.07);
  const finderSize = params.finderSizePx ?? Math.round(size * 0.085);
  const ringPx = params.ringPx ?? Math.max(2, Math.round(finderSize * 0.18));

  const xL = insetPx;
  const xR = size - insetPx - finderSize;
  const yT = insetPx;
  const yB = size - insetPx - finderSize;

  // We cut a transparent "hole" (inner square) out of a solid black square,
  // then add back the black core via the mask.
  const drawFinderMasked = (x: number, y: number, id: string) => {
    const coreInset = 2 * ringPx;

    const mask = [
      `<mask id="${id}" maskUnits="userSpaceOnUse">`,
      // Start fully visible within the finder bounds
      rect(x, y, finderSize, finderSize, "#ffffff"),
      // Cut the inner "white" region (transparent hole)
      rect(x + ringPx, y + ringPx, finderSize - 2 * ringPx, finderSize - 2 * ringPx, "#000000"),
      // Re-enable the core square as visible (black fill shows through)
      rect(x + coreInset, y + coreInset, finderSize - 2 * coreInset, finderSize - 2 * coreInset, "#ffffff"),
      `</mask>`,
    ].join("\n");

    const painted = `<rect x="${x}" y="${y}" width="${finderSize}" height="${finderSize}" fill="#000000" mask="url(#${id})" />`;
    return { mask, painted };
  };

  const tl = drawFinderMasked(xL, yT, "eyocode_finder_tl");
  const bl = drawFinderMasked(xL, yB, "eyocode_finder_bl");
  const br = drawFinderMasked(xR, yB, "eyocode_finder_br");

  const defs = `<defs>\n${tl.mask}\n${bl.mask}\n${br.mask}\n</defs>`;

  // NOTE: TR dot intentionally removed.
  return [defs, tl.painted, bl.painted, br.painted].join("\n");
}

// packages/core/src/svg/render_svg_v1_layout_hypotrochoid.ts
//
// Production HYPOTROCHOID renderer (spirograph/orbital).
// Black-only default: bit=1 => black dot, bit=0 => nothing.

import { binaryV1PackIdToBits214 } from "../spec_v1";
import { computeHypotrochoidCenters214 } from "../layout/hypotrochoid_centers_v1";
import { getHypotrochoidConfigV1 } from "../layout/hypotrochoid_config_v1";

import { renderBits214DotsSvgV1 } from "./render_bits214_v1";

export type RenderBinaryLayoutHypotrochoidInput = {
  size?: number;
  eyocodeId: string;

  background?: string;
  black?: string;

  /**
   * TESTING / PREVIEW ONLY
   * If true, ignores payload bits and renders ALL 214 bits as ON.
   * This is NOT decodable and must never be enabled in production paths.
   */
  forceAllBitsOn?: boolean;
};

export function renderBinaryLayoutHypotrochoidSvgV1(
  input: RenderBinaryLayoutHypotrochoidInput
): { svg: string; debug: any } {
  const cfg = getHypotrochoidConfigV1();

  const size = input.size ?? cfg.baseSizePx;
  const black = input.black ?? cfg.black;
  const background = input.background ?? cfg.backgroundDefault;

  const packed = binaryV1PackIdToBits214(input.eyocodeId);
  if (!packed.ok || !packed.bits214) {
    throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  }

  // --- 🔧 bit override (preview/testing only) ---
  const bits = input.forceAllBitsOn
    ? new Array<number>(214).fill(1)
    : packed.bits214;

  const { centers, effective, debug: centersDebug } = computeHypotrochoidCenters214(size);

  const svg = renderBits214DotsSvgV1({
    size,
    bits214: bits,
    centers214: centers as any,
    dotRPx: effective.dotRPx,
    fill: black,
    background,
    includeRegistrationMarks: true,
  });

  return {
    svg,
    debug: {
      mode: "layout:hypotrochoid",
      size,
      blackOnly: true,
      background,
      effective,
      centers: centersDebug,
      pack: packed.debug ?? null,
      forceAllBitsOn: !!input.forceAllBitsOn,
    },
  };
}

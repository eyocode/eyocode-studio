// packages/core/src/svg/render_svg_v1_layout_fibonacci.ts
//
// Production FIBONACCI renderer (golden-angle spiral).
// Black-only payload: bit=1 => black dot, bit=0 => nothing.
//
// Render via web:
//   /api/svg/<EYO1-ID>?geometry=fibonacci&size=768&bg=none
//
// Verified invariant (tools/verify_geometry_mapping.ts):
// - i=0..213 maps 1:1 to packed bits214 index space

import { binaryV1PackIdToBits214 } from "../spec_v1";
import { computeFibonacciCenters214 } from "../layout/fibonacci_centers_v1";
import { getFibonacciConfigV1 } from "../layout/fibonacci_config_v1";

import { renderBits214DotsSvgV1 } from "./render_bits214_v1";

export type RenderBinaryLayoutFibonacciInput = {
  size?: number;
  eyocodeId: string;

  // optional overrides for preview use
  background?: string;
  black?: string;
};

export function renderBinaryLayoutFibonacciSvgV1(input: RenderBinaryLayoutFibonacciInput): { svg: string; debug: any } {
  const cfg = getFibonacciConfigV1();

  const size = input.size ?? cfg.baseSizePx;
  const black = input.black ?? cfg.black;

  const background = input.background ?? cfg.backgroundDefault;

  const packed = binaryV1PackIdToBits214(input.eyocodeId);
  if (!packed.ok || !packed.bits214) throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits = packed.bits214;

  const { centers, effective, debug: centersDebug } = computeFibonacciCenters214(size);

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
      mode: "layout:fibonacci",
      size,
      blackOnly: true,
      background,
      effective,
      centers: centersDebug,
      pack: packed.debug ?? null,
    },
  };
}

// packages/core/src/svg/render_svg_v1_layout_phyllotaxis.ts
//
// Production phyllotaxis renderer (sunflower).
// Black-only is DEFAULT (t-shirt friendly): bit=1 => black dot, bit=0 => nothing.

import { binaryV1PackIdToBits214 } from "../spec_v1";
import { computePhyllotaxisCenters214 } from "../layout/phyllotaxis_centers_v1";
import { getPhyllotaxisConfigV1 } from "../layout/phyllotaxis_config_v1";

import { renderBits214DotsSvgV1 } from "./render_bits214_v1";

export type RenderBinaryLayoutPhyllotaxisInput = {
  size?: number;
  eyocodeId: string;

  // optional overrides for preview use
  background?: string;
  black?: string;
};

export function renderBinaryLayoutPhyllotaxisSvgV1(
  input: RenderBinaryLayoutPhyllotaxisInput
): { svg: string; debug: any } {
  const cfg = getPhyllotaxisConfigV1();

  const size = input.size ?? cfg.baseSizePx;
  const black = input.black ?? cfg.black;

  // Default background comes from config. Can be "none" for transparent.
  const background = input.background ?? cfg.backgroundDefault;

  const packed = binaryV1PackIdToBits214(input.eyocodeId);
  if (!packed.ok || !packed.bits214) throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits = packed.bits214;

  const { centers, effective, debug: centersDebug } = computePhyllotaxisCenters214(size);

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
      mode: "layout:phyllotaxis",
      size,
      blackOnly: true,
      background,
      effective,
      centers: centersDebug,
      pack: packed.debug ?? null,
    },
  };
}

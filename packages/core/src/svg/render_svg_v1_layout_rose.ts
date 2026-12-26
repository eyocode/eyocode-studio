// packages/core/src/svg/render_svg_v1_layout_rose.ts
//
// Production ROSE renderer (graphic concentric arc rings).
// Black-only payload: bit=1 => black dot, bit=0 => nothing.
//
// Render via web:
//   /api/svg/<EYO1-ID>?geometry=rose&size=768&bg=none
//
// Verify mapping invariant:
//   npx tsx packages/core/src/tools/verify_geometry_mapping.ts <EYO1-ID>

import { binaryV1PackIdToBits214 } from "../spec_v1";
import { computeRoseCenters214 } from "../layout/rose_centers_v1";
import { getRoseConfigV1 } from "../layout/rose_config_v1";

import { renderBits214DotsSvgV1 } from "./render_bits214_v1";

export type RenderBinaryLayoutRoseInput = {
  size?: number;
  eyocodeId: string;

  // optional overrides for preview use
  background?: string;
  black?: string;
};

export function renderBinaryLayoutRoseSvgV1(input: RenderBinaryLayoutRoseInput): { svg: string; debug: any } {
  const cfg = getRoseConfigV1();

  const size = input.size ?? cfg.baseSizePx;
  const black = input.black ?? cfg.black;

  // Default background comes from config. Can be "none" for transparent.
  const background = input.background ?? cfg.backgroundDefault;

  const packed = binaryV1PackIdToBits214(input.eyocodeId);
  if (!packed.ok || !packed.bits214) throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits = packed.bits214;

  const { centers, effective, debug: centersDebug } = computeRoseCenters214(size);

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
      mode: "layout:rose",
      size,
      blackOnly: true,
      background,
      effective,
      centers: centersDebug,
      pack: packed.debug ?? null,
    },
  };
}

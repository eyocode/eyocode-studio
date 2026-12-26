// packages/core/src/index.ts
//
// Public API surface for eyocode-binary core.
// Keep this stable for apps/web and apps/cli.

export * from "./v1/params";
export * from "./bit/pack";
export * from "./id/eyocode_id";
export * from "./spec_v1";

// Optional decode entrypoints (handy for CLI/tests)
export { decodeBinaryV1FromRgba } from "./decode/decode_v1";
export { decodeBinaryPhyllotaxisV1FromRgba } from "./decode/decode_phyllotaxis_v1";

// Geometry registry (single routing point for render)
import { DEFAULT_GEOMETRY_V1, getGeometryV1 } from "./geometry_v1/registry";

export type BinaryGeometryV1 = "ring" | "phyllotaxis" | "rose" | "hypotrochoid" | "fibonacci";

export type RenderBinaryV1Input = {
  eyocodeId: string;
  size?: number;

  // Geometry selection
  geometry?: BinaryGeometryV1; // default DEFAULT_GEOMETRY_V1

  // Preview controls
  background?: string;
  black?: string;
  white?: string;

  /**
   * Optional Tag10 selector injection (10-bit bars left of BR finder).
   * This is intended for selecting style + palette without touching payload.
   *
   * If you pass nothing, no tag is injected.
   */
  tag10?: {
    enabled?: boolean;
    bitsU10?: number;    // 0..1023 (wins if provided)
    styleId?: number;    // 0..3 (packed into low 2 bits)
    palette8?: number;   // 0..255 (packed into high 8 bits)
  };
};

export type RenderBinaryV1Output = {
  svg: string;
  debug?: any;
  geometry: BinaryGeometryV1;
};

/**
 * Render a binary EYOCODE in a registered geometry.
 *
 * Defaults to DEFAULT_GEOMETRY_V1 ("phyllotaxis") for eyocode.org,
 * while keeping "ring" available for tools/tests.
 *
 * Verify mapping invariant (all geometries share the same bits214 index space):
 *   npx tsx packages/core/src/tools/verify_geometry_mapping.ts <EYO1-ID>
 */
export function renderBinarySvgV1WithGeometry(input: RenderBinaryV1Input): RenderBinaryV1Output {
  const geometry: BinaryGeometryV1 = input.geometry ?? DEFAULT_GEOMETRY_V1;
  const g = getGeometryV1(geometry);

  const r = g.render({
    eyocodeId: input.eyocodeId,
    size: input.size,
    background: input.background,
    black: input.black,
    white: input.white,
    tag10: input.tag10,
  });

  return { svg: r.svg, debug: r.debug, geometry };
}

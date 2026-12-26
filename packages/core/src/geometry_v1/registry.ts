// packages/core/src/geometry_v1/registry.ts
//
// EYOCODE-BINARY — Geometry registry (V1)
//
// Adding a new geometry MUST require:
//   1) implementing renderer (+ sampler if decoding)
//   2) adding exactly ONE entry here
//
// Verified invariant (see tools/verify_geometry_mapping.ts):
// - All geometries map the SAME packed bits214 index space.
//
// Run verification:
//   npx tsx packages/core/src/tools/verify_geometry_mapping.ts <EYO1-ID>

import type { BinaryGeometryV1 } from "../index";

import {
  ACTIVE_GEOMETRIES_V1,
  DEFAULT_GEOMETRY_V1 as DEFAULT_ACTIVE_GEOMETRY_V1,
  type GeometryRenderInputV1 as BaseGeometryRenderInputV1,
  type GeometryRenderOutputV1,
} from "./types";

import { renderBinaryLayoutPhyllotaxisSvgV1 } from "../svg/render_svg_v1_layout_phyllotaxis";
import { renderBinaryLayoutRoseSvgV1 } from "../svg/render_svg_v1_layout_rose";
import { renderBinaryLayoutHypotrochoidSvgV1 } from "../svg/render_svg_v1_layout_hypotrochoid";
import { renderBinaryLayoutFibonacciSvgV1 } from "../svg/render_svg_v1_layout_fibonacci";

// Legacy ring renderer (kept for compatibility; do not surface in listGeometriesV1)
import { renderBinarySvgV1 as renderRingSvg } from "../svg/render_svg_v1";

import { injectTag10IntoSvg, packStylePalette } from "../svg/tag10_inject_v1";

/**
 * Registry render input = base input + optional Tag10 injection.
 * (Kept here because Tag10 is a render concern, not a geometry definition concern.)
 */
export type GeometryRenderInputV1 = BaseGeometryRenderInputV1 & {
  /**
   * TEST-ONLY: Force all payload bits to render as "on"/black.
   * - Intended ONLY for visual probes (density, aesthetics).
   * - Not decodable; do NOT use for production outputs.
   */
  forceAllBitsOn?: boolean;

  /**
   * Optional Tag10 selector injection (10-bit bars left of BR finder).
   * Intended for selecting style + palette without touching payload.
   */
  tag10?: {
    enabled?: boolean;
    bitsU10?: number; // 0..1023 (wins if provided)
    styleId?: number; // 0..3 (packed into low 2 bits)
    palette8?: number; // 0..255 (packed into high 8 bits)
  };
};

export type GeometryV1RegistryEntry = {
  id: BinaryGeometryV1;
  render: (input: GeometryRenderInputV1) => GeometryRenderOutputV1;
};

function applyTag10IfNeeded(svg: string, size: number, tag10?: GeometryRenderInputV1["tag10"]) {
  if (!tag10) return { svg, tag10U10: null as number | null };

  const enabled = tag10.enabled ?? false;
  if (!enabled) return { svg, tag10U10: null as number | null };

  let u10: number;

  if (typeof tag10.bitsU10 === "number" && Number.isFinite(tag10.bitsU10)) {
    u10 = tag10.bitsU10 | 0;
  } else {
    const styleId = (tag10.styleId ?? 0) | 0;
    const palette8 = (tag10.palette8 ?? 0) | 0;
    u10 = packStylePalette(styleId, palette8);
  }

  const svg2 = injectTag10IntoSvg(svg, size, u10);
  return { svg: svg2, tag10U10: u10 };
}

const PHYLLOTAXIS: GeometryV1RegistryEntry = {
  id: "phyllotaxis",
  render(input) {
    const r = renderBinaryLayoutPhyllotaxisSvgV1({
      size: input.size,
      eyocodeId: input.eyocodeId,
      background: input.background,
      black: input.black,
      // forwarded (no-op unless renderer supports it)
      forceAllBitsOn: input.forceAllBitsOn,
    } as any);

    const size = input.size ?? 512;
    const tagged = applyTag10IfNeeded(r.svg, size, input.tag10);

    return {
      svg: tagged.svg,
      debug: { ...(r.debug ?? null), tag10U10: tagged.tag10U10 },
    };
  },
};

const ROSE: GeometryV1RegistryEntry = {
  id: "rose",
  render(input) {
    const r = renderBinaryLayoutRoseSvgV1({
      size: input.size,
      eyocodeId: input.eyocodeId,
      background: input.background,
      black: input.black,
      // forwarded (no-op unless renderer supports it)
      forceAllBitsOn: input.forceAllBitsOn,
    } as any);

    const size = input.size ?? 512;
    const tagged = applyTag10IfNeeded(r.svg, size, input.tag10);

    return {
      svg: tagged.svg,
      debug: { ...(r.debug ?? null), tag10U10: tagged.tag10U10 },
    };
  },
};

const HYPOTROCHOID: GeometryV1RegistryEntry = {
  id: "hypotrochoid",
  render(input) {
    const r = renderBinaryLayoutHypotrochoidSvgV1({
      size: input.size,
      eyocodeId: input.eyocodeId,
      background: input.background,
      black: input.black,
      // forwarded (you already added support in the hypotrochoid renderer)
      forceAllBitsOn: input.forceAllBitsOn,
    } as any);

    const size = input.size ?? 512;
    const tagged = applyTag10IfNeeded(r.svg, size, input.tag10);

    return {
      svg: tagged.svg,
      debug: { ...(r.debug ?? null), tag10U10: tagged.tag10U10 },
    };
  },
};

const FIBONACCI: GeometryV1RegistryEntry = {
  id: "fibonacci",
  render(input) {
    const r = renderBinaryLayoutFibonacciSvgV1({
      size: input.size,
      eyocodeId: input.eyocodeId,
      background: input.background,
      black: input.black,
      // forwarded (no-op unless renderer supports it)
      forceAllBitsOn: input.forceAllBitsOn,
    } as any);

    const size = input.size ?? 512;
    const tagged = applyTag10IfNeeded(r.svg, size, input.tag10);

    return {
      svg: tagged.svg,
      debug: { ...(r.debug ?? null), tag10U10: tagged.tag10U10 },
    };
  },
};

/**
 * LEGACY — ring geometry.
 * Kept for compatibility only (older scripts / routes).
 * Not returned by listGeometriesV1().
 */
const RING: GeometryV1RegistryEntry = {
  id: "ring",
  render(input) {
    const size = input.size ?? 512;

    const svg = renderRingSvg({
      geometry: "ring",
      size,
      eyocodeId: input.eyocodeId,
      background: input.background,
      black: input.black,
      white: input.white,
    } as any);

    const baseSvg = typeof svg === "string" ? svg : (svg as any).svg ?? String(svg);
    const tagged = applyTag10IfNeeded(baseSvg, size, input.tag10);

    return {
      svg: tagged.svg,
      debug: { tag10U10: tagged.tag10U10 },
    };
  },
};

const REGISTRY: Record<BinaryGeometryV1, GeometryV1RegistryEntry> = {
  phyllotaxis: PHYLLOTAXIS,
  rose: ROSE,
  hypotrochoid: HYPOTROCHOID,
  fibonacci: FIBONACCI,
  ring: RING,
};

export const DEFAULT_GEOMETRY_V1: BinaryGeometryV1 = DEFAULT_ACTIVE_GEOMETRY_V1;

export function getGeometryV1(id: BinaryGeometryV1): GeometryV1RegistryEntry {
  const g = (REGISTRY as any)[id] as GeometryV1RegistryEntry | undefined;
  if (!g) throw new Error(`Unknown geometry: ${id}`);
  return g;
}

/**
 * List geometries intended for UI / normal usage.
 * (Legacy "ring" is intentionally excluded.)
 */
export function listGeometriesV1(): BinaryGeometryV1[] {
  return [...ACTIVE_GEOMETRIES_V1] as BinaryGeometryV1[];
}

// packages/core/src/v1/geometry.ts
//
// V1 geometry + canonical wedge traversal for EYOCODE Binary.
//
// Key principle: lock ONE canonical ordering so encoder+decoder always agree.
// - Ring order: inner -> outer (ringIndex 0..irisRings-1)
// - Wedge order within ring: wedgeIndex 0..segments-1
// - Angle system: DEGREES, increasing CCW, 0deg at +X axis (SVG polar convention)
//
// NOTE: start angle / rotation bias is NOT baked in here.
// Callers can add a startAngleDeg offset if needed to match your main eyocode renderer.

import type { V1Params } from "./params";
import { V1_DEFAULT_PARAMS } from "./params";

export type RingGeom = {
  ringIndex: number;
  segments: number;

  // normalized radii (0..1)
  rInnerNorm: number;
  rOuterNorm: number;

  // pixel radii for a given size (computed via helpers)
  // (we store norms; px is derived)
};

export type WedgeAddr = {
  // global wedge index in canonical traversal order
  i: number;

  ringIndex: number;
  wedgeIndex: number;

  segments: number;

  // angles in degrees for this wedge WITHOUT any external rotation offset
  a0Deg: number;
  a1Deg: number;
};

export type V1Geometry = {
  params: V1Params;
  rings: RingGeom[];
  totalWedges: number;
};

/**
 * Build normalized ring radii and segment counts from V1 params.
 * Rings are evenly spaced radially between dataRingInnerRadius..dataRingOuterRadius.
 */
export function buildV1Geometry(params: V1Params = V1_DEFAULT_PARAMS): V1Geometry {
  const n = params.irisRings;
  const r0 = params.dataRingInnerRadius;
  const r1 = params.dataRingOuterRadius;
  const span = r1 - r0;

  const rings: RingGeom[] = [];
  let total = 0;

  for (let ringIndex = 0; ringIndex < n; ringIndex++) {
    const segments = params.ringSegments[ringIndex] ?? 0;
    const rInnerNorm = r0 + (span * ringIndex) / n;
    const rOuterNorm = r0 + (span * (ringIndex + 1)) / n;

    rings.push({ ringIndex, segments, rInnerNorm, rOuterNorm });
    total += segments;
  }

  return { params, rings, totalWedges: total };
}

/**
 * Convert normalized radius (0..1) to pixels for a given square size.
 * Convention: radius is relative to half-size (center to edge).
 */
export function rNormToPx(rNorm: number, sizePx: number): number {
  return rNorm * (sizePx / 2);
}

/**
 * Wedge angle step in degrees.
 */
export function wedgeStepDeg(segments: number): number {
  return 360 / segments;
}

/**
 * Angles for a wedge in a ring, in degrees.
 * - wedgeIndex 0 => [0, step)
 * - wedgeIndex 1 => [step, 2*step)
 */
export function wedgeAnglesDeg(segments: number, wedgeIndex: number): { a0Deg: number; a1Deg: number } {
  const step = wedgeStepDeg(segments);
  const a0Deg = wedgeIndex * step;
  const a1Deg = a0Deg + step;
  return { a0Deg, a1Deg };
}

/**
 * Canonical global traversal of all wedges.
 * Ordering:
 * - ring 0 (inner) wedges 0..segments-1
 * - ring 1 wedges ...
 * - ...
 *
 * This is what the encoder uses to place bits, and the decoder uses to sample bits.
 */
export function enumerateWedgesV1(params: V1Params = V1_DEFAULT_PARAMS): WedgeAddr[] {
  const geom = buildV1Geometry(params);
  const out: WedgeAddr[] = new Array(geom.totalWedges);

  let k = 0;
  for (const ring of geom.rings) {
    const segments = ring.segments;
    for (let w = 0; w < segments; w++) {
      const { a0Deg, a1Deg } = wedgeAnglesDeg(segments, w);
      out[k] = {
        i: k,
        ringIndex: ring.ringIndex,
        wedgeIndex: w,
        segments,
        a0Deg,
        a1Deg
      };
      k++;
    }
  }

  return out;
}

/**
 * Convenience: compute ring radii in pixels for a given SVG size.
 * Returns arrays aligned with ringIndex.
 */
export function ringRadiiPxV1(sizePx: number, params: V1Params = V1_DEFAULT_PARAMS): Array<{ rInnerPx: number; rOuterPx: number }> {
  const geom = buildV1Geometry(params);
  return geom.rings.map((r) => ({
    rInnerPx: rNormToPx(r.rInnerNorm, sizePx),
    rOuterPx: rNormToPx(r.rOuterNorm, sizePx)
  }));
}

/**
 * Capacity helper: total wedges (bits) available.
 */
export function v1CapacityBits(params: V1Params = V1_DEFAULT_PARAMS): number {
  return buildV1Geometry(params).totalWedges;
}

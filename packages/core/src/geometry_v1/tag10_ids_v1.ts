// packages/core/src/geometry_v1/tag10_ids_v1.ts
//
// EYOCODE-BINARY — Tag10 IDs (V1)
//
// Tag10 is a 10-bit side-channel used to select style/palette/etc without
// touching payload bits. We also use it to identify the *active* geometry.
//
// Important:
// - We intentionally do NOT include legacy geometries (e.g. "ring") here.
// - Tag10 geometry IDs must remain stable over time for existing printed codes.

import type { ActiveBinaryGeometryIdV1 } from "./types";

/**
 * Stable Tag10 u10 codes for ACTIVE geometries only.
 *
 * Keep these values stable once published.
 */
export const TAG10_GEOMETRY_U10: Record<ActiveBinaryGeometryIdV1, number> = {
  phyllotaxis: 1,
  rose: 2,
  hypotrochoid: 3,
  fibonacci: 4,
} as const;

/**
 * Reverse lookup: u10 -> geometry id
 */
export const TAG10_U10_TO_GEOMETRY: Readonly<Record<number, ActiveBinaryGeometryIdV1>> = Object.freeze({
  1: "phyllotaxis",
  2: "rose",
  3: "hypotrochoid",
  4: "fibonacci",
});

/**
 * Returns Tag10 u10 for an active geometry.
 */
export function tag10U10ForGeometry(id: ActiveBinaryGeometryIdV1): number {
  const u10 = TAG10_GEOMETRY_U10[id];
  if (typeof u10 !== "number") throw new Error(`Missing Tag10 u10 for geometry: ${id}`);
  return u10;
}

/**
 * Returns active geometry for Tag10 u10 (or null if unknown).
 */
export function geometryForTag10U10(u10: number): ActiveBinaryGeometryIdV1 | null {
  return TAG10_U10_TO_GEOMETRY[u10] ?? null;
}

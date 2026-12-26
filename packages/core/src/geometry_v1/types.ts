// packages/core/src/geometry_v1/types.ts
//
// EYOCODE-BINARY — Geometry types (V1)
//
// Model:
// - All geometries share the SAME packed bits214 index space.
// - A geometry is primarily a deterministic mapping from bit index i=0..213
//   to a payload location.
//
// We maintain a strict separation between ACTIVE geometries (used by the web app)
// and any legacy/experimental geometries.

export const ACTIVE_GEOMETRIES_V1 = ["phyllotaxis", "rose", "hypotrochoid", "fibonacci"] as const;
export type ActiveBinaryGeometryIdV1 = (typeof ACTIVE_GEOMETRIES_V1)[number];

// Default geometry for the web + API when none is specified.
export const DEFAULT_GEOMETRY_V1: ActiveBinaryGeometryIdV1 = "phyllotaxis";

// If you ever reintroduce legacy geometries, keep them OUT of ACTIVE_GEOMETRIES_V1.
export type LegacyBinaryGeometryIdV1 = "ring";

// Superset type for internal tooling that may still mention legacy names.
// Prefer ActiveBinaryGeometryIdV1 everywhere in the web app.
export type BinaryGeometryV1 = ActiveBinaryGeometryIdV1 | LegacyBinaryGeometryIdV1;

export type GeometryRenderInputV1 = {
  eyocodeId: string;
  size?: number;

  // preview controls
  background?: string;
  black?: string;
  white?: string; // legacy ring used it; dot layouts can ignore
};

export type GeometryRenderOutputV1 = { svg: string; debug?: any };

export type WarpedRgbaInput = {
  raw: Uint8Array; // RGBA
  width: number;
  height: number;
};

export type GeometrySampleOutputV1 =
  | { ok: true; bits214: number[]; debug?: any }
  | { ok: false; error: string; debug?: any };

export type GeometryV1 = Readonly<{
  id: BinaryGeometryV1;

  // Render directly from ID (geometry decides how to pack/draw)
  render: (input: GeometryRenderInputV1) => GeometryRenderOutputV1;

  // Sample bits from an ALREADY-aligned canonical image
  sampleWarped?: (input: WarpedRgbaInput) => GeometrySampleOutputV1;
}>;

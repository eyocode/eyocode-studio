// packages/core/src/decode/decode_v1.ts
//
// EYOCODE Binary — Unified decode entrypoint (V1)
// ------------------------------------------------
// rgba -> align -> (sample tag10) -> choose geometry -> sample 214 bits -> unpack -> id
//
// NOTE:
// - Currently only phyllotaxis sampling is implemented in this repo.
// - Other geometries (rose/hypotrochoid/fibonacci) can be added later by
//   creating samplers and wiring them into the switch below.

import { alignByRegistrationMarks } from "./align_v1";
import { binaryV1UnpackBits214ToId } from "../spec_v1";

import { samplePhyllotaxisBits214FromWarped } from "./sample_phyllotaxis_v1";
import { sampleTag10U10FromWarped } from "./sample_tag10_v1";

import type { BinaryGeometryV1 } from "../index";

const GEOM_FROM_STYLEID: BinaryGeometryV1[] = ["phyllotaxis", "rose", "hypotrochoid", "fibonacci"];

function pickGeometryFromTag10(styleId: number): BinaryGeometryV1 {
  const idx = (styleId | 0) & 3;
  return GEOM_FROM_STYLEID[idx] ?? "phyllotaxis";
}

export function decodeBinaryV1FromRgba(input: {
  raw: Uint8Array;
  width: number;
  height: number;
  canonSize?: number; // default 512

  // Optional override: force a geometry regardless of tag10
  geometryHint?: BinaryGeometryV1;

  // If true, ignore tag10 even if present
  ignoreTag10?: boolean;
}):
  | { ok: true; id: string; geometry: BinaryGeometryV1; debug: any }
  | { ok: false; error: string; debug?: any } {
  const canon = input.canonSize ?? 512;

  const aligned = alignByRegistrationMarks({ raw: input.raw, width: input.width, height: input.height }, canon);
  if (!aligned.ok) {
    return { ok: false, error: "align failed", debug: { align: aligned.det?.debug ?? null } };
  }

  // --- Tag10 phase (geometry/style/palette routing) ---
  const tag10 = !input.ignoreTag10 ? sampleTag10U10FromWarped(aligned.warped) : ({ ok: false, error: "ignored" } as any);

  let geometry: BinaryGeometryV1 = input.geometryHint ?? "phyllotaxis";
  if (!input.geometryHint && tag10.ok) {
    geometry = pickGeometryFromTag10(tag10.styleId);
  }

  // --- Sample bits214 ---
  // IMPORTANT: Only phyllotaxis sampling is implemented right now.
  if (geometry !== "phyllotaxis") {
    return {
      ok: false,
      error: `geometry sampler not implemented: ${geometry}`,
      debug: {
        align: aligned.det?.debug ?? null,
        tag10: tag10.ok ? tag10.debug : tag10,
        geometry,
        note: "Add sample_*_v1.ts samplers for other geometries, then route here.",
      },
    };
  }

  const sampled = samplePhyllotaxisBits214FromWarped(aligned.warped);
  if (!sampled.ok) {
    return {
      ok: false,
      error: sampled.error,
      debug: { align: aligned.det?.debug ?? null, tag10: tag10.ok ? tag10.debug : tag10, sample: sampled.debug ?? null },
    };
  }

  const unpack = binaryV1UnpackBits214ToId(sampled.bits214);
  if (!unpack.ok) {
    return {
      ok: false,
      error: unpack.error ?? "unpack failed",
      debug: {
        align: aligned.det?.debug ?? null,
        tag10: tag10.ok ? tag10.debug : tag10,
        geometry,
        sample: sampled.debug ?? null,
        unpack: unpack.debug ?? null,
      },
    };
  }

  return {
    ok: true,
    id: unpack.id!,
    geometry,
    debug: {
      align: aligned.det?.debug ?? null,
      tag10: tag10.ok ? { u10: tag10.u10, styleId: tag10.styleId, palette8: tag10.palette8, ...tag10.debug } : tag10,
      geometry,
      sample: sampled.debug ?? null,
      unpack: unpack.debug ?? null,
    },
  };
}

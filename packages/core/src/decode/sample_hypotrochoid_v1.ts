// packages/core/src/decode/sample_hypotrochoid_v1.ts
//
// Sample 214 bits at deterministic hypotrochoid centers.
// Black-only assumption: non-dark => 0 (white).

import { computeHypotrochoidCenters214 } from "../layout/hypotrochoid_centers_v1";
import { getHypotrochoidConfigV1 } from "../layout/hypotrochoid_config_v1";
import { sampleBits214FromCenters } from "./sample_centers_bits214_v1";

export function sampleHypotrochoidBits214FromWarped(input: {
  raw: Uint8Array; // RGBA
  width: number;
  height: number;
}): { ok: true; bits214: number[]; debug: any } | { ok: false; error: string; debug?: any } {
  try {
    const { raw, width, height } = input;
    if (!raw || width <= 0 || height <= 0) return { ok: false, error: "bad image" };
    if (raw.length !== width * height * 4) return { ok: false, error: "raw size mismatch" };

    const cfg = getHypotrochoidConfigV1();
    const { centers, effective, debug: centersDebug } = computeHypotrochoidCenters214(width);

    const r = sampleBits214FromCenters({
      raw,
      width,
      height,
      centers,
      lumaThresh: cfg.lumaThresh,
      dotRPx: effective.dotRPx,
      sampleRFracOfDotR: cfg.sampleRFracOfDotR,
      sampleRMinPx: cfg.sampleRMinPx,
    });

    if (!r.ok) return r;

    return {
      ok: true,
      bits214: r.bits214,
      debug: {
        ...r.debug,
        effective,
        centers: centersDebug,
      },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

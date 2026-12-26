// packages/core/src/decode/sample_fibonacci_v1.ts
//
// Sample 214 bits at deterministic FIBONACCI centers.
// Black-only assumption: non-dark => 0 (white).
//
// Mirrors other geometry samplers (shared helper), but keeps tolerant config
// parsing so config shape can evolve without breaking decode.

import { computeFibonacciCenters214 } from "../layout/fibonacci_centers_v1";
import { getFibonacciConfigV1 } from "../layout/fibonacci_config_v1";
import { sampleBits214FromCenters } from "./sample_centers_bits214_v1";

export function sampleFibonacciBits214FromWarped(input: {
  raw: Uint8Array; // RGBA
  width: number;
  height: number;
}): { ok: true; bits214: number[]; debug: any } | { ok: false; error: string; debug?: any } {
  try {
    const { raw, width, height } = input;
    if (!raw || width <= 0 || height <= 0) return { ok: false, error: "bad image" };
    if (raw.length !== width * height * 4) return { ok: false, error: "raw size mismatch" };

    // Keep tolerant: config shape can evolve; we fall back safely.
    const cfg: any = getFibonacciConfigV1();

    const { centers, effective, debug: centersDebug } = computeFibonacciCenters214(width);

    const THRESH = Number(cfg?.lumaThresh ?? 170);
    const sampleRMinPx = Number(cfg?.sampleRMinPx ?? 1);
    const sampleRFracOfDotR = Number(cfg?.sampleRFracOfDotR ?? 0.65);

    const r = sampleBits214FromCenters({
      raw,
      width,
      height,
      centers,
      lumaThresh: THRESH,
      dotRPx: Number(effective?.dotRPx ?? 3),
      sampleRFracOfDotR,
      sampleRMinPx,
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

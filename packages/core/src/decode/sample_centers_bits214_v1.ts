// packages/core/src/decode/sample_centers_bits214_v1.ts
//
// Shared helper: sample 214 bits at deterministic centers.
//
// Black-only assumption: non-dark => 0 (white).
// Uses mean luma inside a circular radius.
//
// This file exists to consolidate geometry samplers that differ only by how
// they produce centers + effective dot radius.

export type SampleCentersInput = {
  raw: Uint8Array; // RGBA
  width: number;
  height: number;

  centers: Array<{ x: number; y: number }>; // length >= 214
  lumaThresh: number;

  // pick sampling radius:
  dotRPx: number;
  sampleRFracOfDotR: number;
  sampleRMinPx: number;
};

export function sampleBits214FromCenters(input: SampleCentersInput):
  | { ok: true; bits214: number[]; debug: any }
  | { ok: false; error: string; debug?: any } {
  try {
    const { raw, width, height, centers } = input;
    if (!raw || width <= 0 || height <= 0) return { ok: false, error: "bad image" };
    if (raw.length !== width * height * 4) return { ok: false, error: "raw size mismatch" };
    if (!centers || centers.length < 214) return { ok: false, error: "centers length < 214" };

    const THRESH = input.lumaThresh;
    const SAMPLE_R = Math.max(
      input.sampleRMinPx,
      Math.round(input.dotRPx * input.sampleRFracOfDotR)
    );

    const bits214: number[] = new Array(214).fill(0);

    for (let i = 0; i < 214; i++) {
      const c = centers[i]!;
      const l = sampleMeanLuma(raw, width, height, c.x, c.y, SAMPLE_R);
      bits214[i] = l <= THRESH ? 1 : 0;
    }

    return {
      ok: true,
      bits214,
      debug: { THRESH, SAMPLE_R },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

function sampleMeanLuma(raw: Uint8Array, w: number, h: number, cx: number, cy: number, r: number): number {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));

  let sum = 0;
  let n = 0;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > r * r) continue;

      const k = (y * w + x) * 4;
      const R = raw[k] ?? 255;
      const G = raw[k + 1] ?? 255;
      const B = raw[k + 2] ?? 255;
      const l = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      sum += l;
      n++;
    }
  }

  return n ? sum / n : 255;
}

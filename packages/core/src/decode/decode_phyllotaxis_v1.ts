// packages/core/src/decode/decode_phyllotaxis_v1.ts
//
// End-to-end decode for phyllotaxis geometry:
// rgba -> align -> sample 214 bits -> unpack -> id

import { alignByRegistrationMarks } from "./align_v1";
import { binaryV1UnpackBits214ToId } from "../spec_v1";
import { samplePhyllotaxisBits214FromWarped } from "./sample_phyllotaxis_v1";

export function decodeBinaryPhyllotaxisV1FromRgba(input: {
  raw: Uint8Array;
  width: number;
  height: number;
  canonSize?: number; // default 512
}): { ok: true; id: string; debug: any } | { ok: false; error: string; debug?: any } {
  const canon = input.canonSize ?? 512;

  const aligned = alignByRegistrationMarks({ raw: input.raw, width: input.width, height: input.height }, canon);
  if (!aligned.ok) {
    return { ok: false, error: "align failed", debug: { align: aligned.det?.debug ?? null } };
  }

  const sampled = samplePhyllotaxisBits214FromWarped(aligned.warped);
  if (!sampled.ok) {
    return {
      ok: false,
      error: sampled.error,
      debug: { align: aligned.det?.debug ?? null, sample: sampled.debug ?? null },
    };
  }

  const unpack = binaryV1UnpackBits214ToId(sampled.bits214);
  if (!unpack.ok) {
    return {
      ok: false,
      error: unpack.error ?? "unpack failed",
      debug: { align: aligned.det?.debug ?? null, sample: sampled.debug, unpack: unpack.debug ?? null },
    };
  }

  return {
    ok: true,
    id: unpack.id!,
    debug: { align: aligned.det?.debug ?? null, sample: sampled.debug, unpack: unpack.debug ?? null },
  };
}

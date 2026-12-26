// packages/core/src/spec_v1.ts
//
// EYOCODE Binary — Spec V1 (Open Source)
//
// PURPOSE
// - Lock the public-facing, stable binary (black/white) encoding rules.
// - Keep geometry + marker conventions compatible with the main EYOCODE scanner.
// - Avoid palette-id / color families: ONE monochrome system.
//
// STATUS
// - Encoder: implemented (id -> bits -> wedges -> SVG).
// - Decoder: implemented (bits -> bytes -> id) for the binary harness.
//   (Camera decode still needs locate/align/sample; that lives under decode/*.ts)
//
// IMPORTANT CONVENTIONS (LOCKED)
// - Geometry: uses V1_DEFAULT_PARAMS (7 rings, segments [12,18,24,30,36,40,54]) => 214 wedges
// - Wedge traversal order: inner ring -> outer ring; within each ring: seg 0..n-1
// - Start angle: -90deg (top), CCW positive
// - Bit order inside bytes: MSB-first
// - Wedge payload mapping: 1 wedge = 1 bit (1=black, 0=white)
// - Padding: remaining wedges after payload bits are 0 (white)
//
// RESERVED / MARKERS
// - Finder marks: TL/BL/BR nested squares; TR white calibration dot
// - No palette tag dots in binary build.
//
// PAYLOAD (V0.1, LOCKED FOR NOW)
// - Payload bytes are UTF-8 of the resolver ID string: "EYO1-<TOKEN>"
// - This is intentionally debug-friendly and fits in 214 wedges.
// - Later versions may introduce a compact binary payload, but MUST bump version.

import { V1_DEFAULT_PARAMS, type V1Params } from "./v1/params";
import { parseEyocodeId } from "./id/eyocode_id";

export type EyocodeBinarySpecV1 = {
  version: 1;

  // Geometry
  params: V1Params;

  // Capacity
  capacity: {
    wedgesTotal: number; // 214
    bitsTotal: number; // 214 (1 bit per wedge)
  };

  // Wedge traversal
  traversal: {
    ringOrder: "inner_to_outer";
    segOrder: "increasing";
    globalIndex: "sequential";
  };

  // Angular conventions
  angles: {
    units: "deg";
    startAngleDeg: number; // -90
    direction: "ccw_positive";
    zeroDegDirection: "+x";
  };

  // Bit packing
  bits: {
    wedgeBit: {
      on: 1; // black
      off: 0; // white
    };
    byteOrder: "msb_first";
    paddingBit: 0; // white
  };

  // Markers / registration
  markers: {
    registration: "v1_mono_findings";
    tl: "nested_square";
    bl: "nested_square";
    br: "nested_square";
    tr: "calibration_dot_white";
    paletteTag: "none";
  };

  // Payload format (v0.1)
  payload: {
    kind: "utf8_id_string";
    idPrefix: "EYO1-";
    notes: string;
  };
};

export const EYOCODE_BINARY_V1: EyocodeBinarySpecV1 = {
  version: 1,

  params: V1_DEFAULT_PARAMS,

  capacity: {
    wedgesTotal: V1_DEFAULT_PARAMS.ringSegments.reduce((a, b) => a + b, 0),
    bitsTotal: V1_DEFAULT_PARAMS.ringSegments.reduce((a, b) => a + b, 0),
  },

  traversal: {
    ringOrder: "inner_to_outer",
    segOrder: "increasing",
    globalIndex: "sequential",
  },

  angles: {
    units: "deg",
    startAngleDeg: -90,
    direction: "ccw_positive",
    zeroDegDirection: "+x",
  },

  bits: {
    wedgeBit: {
      on: 1,
      off: 0,
    },
    byteOrder: "msb_first",
    paddingBit: 0,
  },

  markers: {
    registration: "v1_mono_findings",
    tl: "nested_square",
    bl: "nested_square",
    br: "nested_square",
    tr: "calibration_dot_white",
    paletteTag: "none",
  },

  payload: {
    kind: "utf8_id_string",
    idPrefix: "EYO1-",
    notes:
      "V0.1 payload encodes the ASCII/UTF-8 bytes of the resolver ID string (EYO1-...). " +
      "This is intentionally debug-friendly. A future compact payload MUST bump the spec version.",
  },
};

// ---------------------------------------------------------------------
// Spec-derived constants / helpers
// ---------------------------------------------------------------------

export function binaryV1TotalWedges(params: V1Params = EYOCODE_BINARY_V1.params): number {
  return params.ringSegments.reduce((a, b) => a + b, 0);
}

export function binaryV1StartAngleDeg(): number {
  return EYOCODE_BINARY_V1.angles.startAngleDeg;
}

export function binaryV1PaddingBit(): 0 {
  return 0;
}

// Fixed ID length in characters (EYO1- + 16 chars) — helpful for expectations.
// NOTE: unpack does NOT rely on this (it stops at first 0x00 padding byte).
export const EYOCODE_ID_TEXT_LEN = 21;

// Max payload bytes available from 214 bits (MSB-first packed) => ceil(214/8)=27 bytes
export const BINARY_V1_MAX_PAYLOAD_BYTES = Math.ceil(EYOCODE_BINARY_V1.capacity.bitsTotal / 8);

// ---------------------------------------------------------------------
// Payload pack/unpack (V0.1)
// ---------------------------------------------------------------------

export type PackBitsResult = {
  ok: boolean;
  bits214?: number[]; // length 214, entries 0/1
  payloadBytes?: Uint8Array;
  payloadByteLen?: number;
  error?: string;
  debug?: any;
};

export type UnpackBitsResult = {
  ok: boolean;
  id?: string;
  payloadBytes?: Uint8Array;
  payloadByteLen?: number;
  error?: string;
  debug?: any;
};

/**
 * Pack UTF-8 bytes of the ID string into 214 bits (MSB-first per byte), pad with 0 bits.
 */
export function binaryV1PackIdToBits214(id: string): PackBitsResult {
  try {
    const s = String(id ?? "");
    const parsed = parseEyocodeId(s);
    if (!parsed.ok) {
      return { ok: false, error: `parseEyocodeId failed: ${parsed.error ?? "invalid id"}` };
    }

    const enc = new TextEncoder();
    const payload = enc.encode(s);

    if (payload.length > BINARY_V1_MAX_PAYLOAD_BYTES) {
      return {
        ok: false,
        error: `ID too long for V1 payload: ${payload.length} bytes > max ${BINARY_V1_MAX_PAYLOAD_BYTES}`,
        debug: { byteLen: payload.length, maxBytes: BINARY_V1_MAX_PAYLOAD_BYTES, id: s },
      };
    }

    const bitsTotal = EYOCODE_BINARY_V1.capacity.bitsTotal; // 214
    const bits214 = new Array<number>(bitsTotal).fill(0);

    let k = 0;
    for (let i = 0; i < payload.length; i++) {
      const b = payload[i]!;
      for (let bit = 7; bit >= 0; bit--) {
        if (k >= bitsTotal) break;
        bits214[k++] = (b >> bit) & 1;
      }
      if (k >= bitsTotal) break;
    }

    // remaining bits already 0 padding
    return {
      ok: true,
      bits214,
      payloadBytes: payload,
      payloadByteLen: payload.length,
      debug: {
        id: s,
        expectedTextLen: EYOCODE_ID_TEXT_LEN,
        payloadByteLen: payload.length,
        maxPayloadBytes: BINARY_V1_MAX_PAYLOAD_BYTES,
        bitsWritten: k,
        bitsTotal,
      },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

/**
 * Unpack 214 bits into bytes (MSB-first), stop at first 0x00 padding byte, decode as UTF-8,
 * then validate with parseEyocodeId.
 */
export function binaryV1UnpackBits214ToId(bits214: ArrayLike<number>): UnpackBitsResult {
  try {
    const bitsTotal = EYOCODE_BINARY_V1.capacity.bitsTotal;

    if (!bits214 || (bits214 as any).length == null) {
      return { ok: false, error: "bits214 missing" };
    }

    const n = Math.min(bitsTotal, (bits214 as any).length | 0);
    if (n < bitsTotal) {
      return { ok: false, error: `bits214 too short: got ${n}, need ${bitsTotal}` };
    }

    const nBytes = Math.ceil(bitsTotal / 8); // 27
    const bytes = new Uint8Array(nBytes);

    let k = 0;
    for (let i = 0; i < nBytes; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) {
        const bit = k < bitsTotal ? (Number(bits214[k]) & 1) : 0;
        b = (b << 1) | bit;
        k++;
      }
      bytes[i] = b & 0xff;
    }

    // trim at first 0x00 (padding)
    let end = bytes.length;
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] === 0x00) {
        end = i;
        break;
      }
    }

    const payload = bytes.slice(0, end);
    const dec = new TextDecoder();
    const s = dec.decode(payload);

    const parsed = parseEyocodeId(s);
    if (!parsed.ok) {
      return {
        ok: false,
        error: `parseEyocodeId failed after decode: ${parsed.error ?? "invalid id"}`,
        payloadBytes: payload,
        payloadByteLen: payload.length,
        debug: { decodedText: s, expectedTextLen: EYOCODE_ID_TEXT_LEN },
      };
    }

    return {
      ok: true,
      id: s,
      payloadBytes: payload,
      payloadByteLen: payload.length,
      debug: { decodedTextLen: s.length, payloadByteLen: payload.length },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

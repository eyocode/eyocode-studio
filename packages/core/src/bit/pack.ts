// packages/core/src/bit/pack.ts
//
// Binary payload packing utilities (MSB-first).
// One wedge = one bit (0/1).
//
// Design goals:
// - Deterministic, simple, debug-friendly.
// - Matches PETCODE's MSB-first approach.
// - Keeps us flexible: later we can swap payload format without changing geometry.

export type PackedBits = {
  bits: Uint8Array;   // each entry is 0 or 1
  bitLength: number;  // number of valid bits in `bits`
};

/**
 * Convert bytes to bits (MSB-first per byte).
 * Example: 0xA0 -> [1,0,1,0,0,0,0,0]
 */
export function bytesToBitsMSB(bytes: Uint8Array): PackedBits {
  const bitLength = bytes.length * 8;
  const bits = new Uint8Array(bitLength);

  let k = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]!;
    for (let j = 7; j >= 0; j--) {
      bits[k++] = (b >> j) & 1;
    }
  }

  return { bits, bitLength };
}

/**
 * Convert bits back to bytes (MSB-first).
 * `bitLength` must be a multiple of 8; any extra bits beyond bitLength are ignored.
 */
export function bitsToBytesMSB(bits: Uint8Array, bitLength: number): Uint8Array {
  if (bitLength % 8 !== 0) {
    throw new Error(`bitsToBytesMSB: bitLength must be multiple of 8 (got ${bitLength})`);
  }

  const nBytes = bitLength / 8;
  const out = new Uint8Array(nBytes);

  let k = 0;
  for (let i = 0; i < nBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | (bits[k++]! & 1);
    }
    out[i] = b & 0xff;
  }

  return out;
}

/**
 * Encode a UTF-8 string as bytes then bits (MSB-first).
 */
export function utf8ToBitsMSB(s: string): PackedBits {
  const bytes = new TextEncoder().encode(s);
  return bytesToBitsMSB(bytes);
}

/**
 * Decode UTF-8 bytes from bits (MSB-first) to string.
 */
export function bitsToUtf8MSB(bits: Uint8Array, bitLength: number): string {
  const bytes = bitsToBytesMSB(bits, bitLength);
  return new TextDecoder().decode(bytes);
}

/**
 * Utility: pad/truncate bits array to a fixed wedge capacity.
 * - If bitLength < capacity, pad with 0 bits.
 * - If bitLength > capacity, throws (caller must choose a shorter payload or use fewer rings).
 */
export function fitBitsToCapacity(bits: Uint8Array, bitLength: number, capacity: number): Uint8Array {
  if (bitLength > capacity) {
    throw new Error(`Payload too large: bitLength=${bitLength} capacity=${capacity}`);
  }
  const out = new Uint8Array(capacity);
  out.set(bits.subarray(0, bitLength), 0);
  // remaining bits are 0 by default
  return out;
}

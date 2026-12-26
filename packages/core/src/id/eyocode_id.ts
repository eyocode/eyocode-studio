// packages/core/src/id/eyocode_id.ts
//
// EYOCODE Binary (OSS) — ID format + checksum + token encoding.
//
// OSS prefix:
//   EYO1-<TOKEN>
//
// TOKEN is Crockford Base32 of:
//   [8 random bytes] + [CRC16-CCITT of those 8 bytes (2 bytes)]
//
// Why 8 bytes?
// - 8 + 2 = 10 bytes total
// - Crockford Base32 encodes 10 bytes -> 16 chars exactly (ceil(80/5)=16)
// - So IDs are ALWAYS: "EYO1-" + 16 chars

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford Base32 (no I/L/O/U)
const ALPHA_MAP: Record<string, number> = Object.fromEntries([...ALPHABET].map((c, i) => [c, i]));

export type EyocodeId = `EYO1-${string}`;

export const EYOCODE_OSS_PREFIX = "EYO1-" as const;
export const EYOCODE_OSS_TOKEN_LEN = 16 as const;

/**
 * CRC16-CCITT (CCITT-FALSE): poly 0x1021, init 0xFFFF.
 */
export function crc16ccitt(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc & 0xffff;
}

/**
 * Base32 encode (Crockford alphabet). No separators.
 */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";

  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;

    while (bits >= 5) {
      out += ALPHABET[(value >> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/**
 * Base32 decode (Crockford). Accepts '-' and '_' which are ignored.
 */
export function base32Decode(s: string): Uint8Array {
  const clean = s.toUpperCase().replace(/[-_]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (const ch of clean) {
    const v = ALPHA_MAP[ch];
    if (v === undefined) throw new Error(`Invalid base32 char: ${ch}`);
    value = (value << 5) | v;
    bits += 5;

    if (bits >= 8) {
      out.push((value >> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return new Uint8Array(out);
}

/**
 * Create an ID from exactly 8 random bytes.
 */
export function makeEyocodeId(random8: Uint8Array): EyocodeId {
  if (random8.length !== 8) {
    throw new Error(`makeEyocodeId expects 8 bytes (got ${random8.length})`);
  }

  const crc = crc16ccitt(random8);

  // total 10 bytes => 16 base32 chars
  const full = new Uint8Array(10);
  full.set(random8, 0);
  full[8] = (crc >> 8) & 0xff;
  full[9] = crc & 0xff;

  const token = base32Encode(full);

  // token should already be exactly 16 chars; enforce anyway
  const tok = token.padStart(EYOCODE_OSS_TOKEN_LEN, "0").slice(0, EYOCODE_OSS_TOKEN_LEN);

  return `${EYOCODE_OSS_PREFIX}${tok}` as EyocodeId;
}

/**
 * Validate and parse an OSS EYOCODE id. Returns the 8 random bytes if OK.
 */
export function parseEyocodeId(id: string):
  | { ok: true; bytes8: Uint8Array }
  | { ok: false; error: string } {
  const s = String(id ?? "").toUpperCase().trim();
  const m = new RegExp(`^${EYOCODE_OSS_PREFIX}([0-9A-Z_-]+)$`).exec(s);
  if (!m) return { ok: false, error: "Bad format" };

  const token = m[1]!.replace(/[-_]/g, "");
  if (token.length !== EYOCODE_OSS_TOKEN_LEN) {
    return { ok: false, error: `Bad token length (expected ${EYOCODE_OSS_TOKEN_LEN})` };
  }

  try {
    const full = base32Decode(token);

    // we expect 10 bytes (8 + 2 crc)
    if (full.length < 10) return { ok: false, error: "Too short" };

    const bytes8 = full.slice(0, 8);
    const crcGot = ((full[8]! << 8) | full[9]!) & 0xffff;
    const crcExp = crc16ccitt(bytes8);

    if (crcGot !== crcExp) return { ok: false, error: "Checksum mismatch" };
    return { ok: true, bytes8 };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Decode error" };
  }
}

/**
 * For binary V0.1 we encode the ID string as UTF-8 bytes.
 */
export function idToPayloadBytes(id: EyocodeId): Uint8Array {
  return new TextEncoder().encode(id);
}

export function payloadBytesToId(bytes: Uint8Array): EyocodeId {
  const s = new TextDecoder().decode(bytes);
  if (!new RegExp(`^${EYOCODE_OSS_PREFIX}[0-9A-Z_-]+$`, "i").test(s)) {
    throw new Error(`Payload is not an ${EYOCODE_OSS_PREFIX}* id string`);
  }
  return s as EyocodeId;
}

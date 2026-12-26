// apps/cli/src/index.ts
//
// Minimal CLI for eyocode-binary (OSS).
//
// Usage:
//   npx tsx apps/cli/src/index.ts encode
//   npx tsx apps/cli/src/index.ts encode --id EYO1-... --out tmp/out.svg --size 512 --maxWedges 214
//
// Notes:
// - This CLI intentionally avoids any build tooling; it runs via tsx.
// - It encodes the ID string as UTF-8 bytes -> bits (MSB-first) -> wedges.
// - Decoder not implemented yet; this is for visual + pipeline verification.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// ✅ FIXED PATHS: ../../../packages/... (not ../../packages/...)
import { makeEyocodeId, parseEyocodeId, type EyocodeId } from "../../../packages/core/src/id/eyocode_id";
import { bytesToBitsMSB, fitBitsToCapacity } from "../../../packages/core/src/bit/pack";
import { renderBinarySvgV1 } from "../../../packages/core/src/svg/render_svg_v1";
import { v1CapacityBits } from "../../../packages/core/src/v1/geometry";
import { V1_DEFAULT_PARAMS } from "../../../packages/core/src/v1/params";

function usage(exitCode = 1): never {
  console.log(`
eyocode-binary CLI

Commands:
  encode               Generate an EYOCODE Binary SVG for an ID (random if not provided)

Options:
  --id <EYO1-...>      Encode this ID (otherwise random)
  --out <file.svg>     Output path (default: tmp/eyocode_binary.svg)
  --size <px>          SVG size in pixels (default: 512)
  --maxWedges <n>      Limit wedges used (default: full capacity)
  --printId            Print the ID to stdout
  --help               Show help

Examples:
  npx tsx apps/cli/src/index.ts encode --printId
  npx tsx apps/cli/src/index.ts encode --id EYO1-ABC... --out tmp/test.svg --size 768
  npx tsx apps/cli/src/index.ts encode --maxWedges 180
`.trim());
  process.exit(exitCode);
}

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  if (i === -1) return undefined;
  return process.argv[i + 1];
}

function hasFlag(name: string): boolean {
  return process.argv.includes(name);
}

function toInt(s: string | undefined, def: number): number {
  if (!s) return def;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : def;
}

function ensureDirForFile(filePath: string) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

async function cmdEncode() {
  const size = toInt(argValue("--size"), 512);
  const outPath = argValue("--out") ?? "tmp/eyocode_binary.svg";
  const maxWedgesOpt = argValue("--maxWedges");
  const maxWedges = maxWedgesOpt ? toInt(maxWedgesOpt, 0) : undefined;

  const idArg = argValue("--id");
  let id: EyocodeId;

  if (idArg) {
    const parsed = parseEyocodeId(idArg);
    if (!parsed.ok) {
      console.error(`Bad --id: ${parsed.error}`);
      process.exit(2);
    }
    id = idArg.toUpperCase() as EyocodeId;
  } else {
    id = makeEyocodeId(crypto.randomBytes(8));
  }

  const payloadBytes = new TextEncoder().encode(id);
  const packed = bytesToBitsMSB(payloadBytes);

  const capacity = v1CapacityBits(V1_DEFAULT_PARAMS);
  const useWedges = Math.min(maxWedges ?? capacity, capacity);

  // Pad to wedge capacity so renderer can simply consume sequentially.
  const bitsPadded = fitBitsToCapacity(packed.bits, packed.bitLength, useWedges);

  const svg = renderBinarySvgV1({
    geometry: "ring",
    size,
    bits: bitsPadded,
    bitLength: useWedges,
    maxWedges: useWedges
  });

  ensureDirForFile(outPath);
  fs.writeFileSync(outPath, svg, "utf8");

  if (hasFlag("--printId")) {
    console.log(id);
  }

  console.log(`Wrote: ${outPath}`);
  console.log(`ID: ${id}`);
  console.log(`Payload bytes: ${payloadBytes.length}  Bits used: ${packed.bitLength}  Wedges available: ${useWedges}/${capacity}`);
}

async function main() {
  const cmd = process.argv[2];

  if (!cmd || hasFlag("--help") || hasFlag("-h")) usage(0);

  if (cmd === "encode") {
    await cmdEncode();
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  usage(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

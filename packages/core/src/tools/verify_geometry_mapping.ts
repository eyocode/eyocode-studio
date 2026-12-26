// packages/core/src/tools/verify_geometry_mapping.ts
//
// EYOCODE-BINARY — Verify geometry mapping invariants (ACTIVE dot geometries)
//
// This verifies that ALL active geometries consume the SAME packed bits214 index space,
// without relying on rasterization/sampling.
//
// It inspects SVG attributes emitted by dot-layout renderers:
//
// - Dot layouts: <circle ... data-i="i" fill="...">
//   Dots only exist for 1-bits.
//
// Therefore the invariant is:
//   set({ i | <circle data-i="i" fill==BLACK> }) == set({ i | bits214[i]==1 })
//
// Run:
//   npx tsx packages/core/src/tools/verify_geometry_mapping.ts EYO1-...
//
// Optional env:
//   SIZE=768 BLACK=#000000 BG=none
//
// Notes:
// - Pure string inspection. No sharp/canvas required.
// - This is the guardrail for adding new geometry layouts.

import { binaryV1PackIdToBits214 } from "../spec_v1";

import { getGeometryV1 } from "../geometry_v1/registry";
import { ACTIVE_GEOMETRIES_V1, type ActiveBinaryGeometryIdV1 } from "../geometry_v1/types";

function envStr(name: string, def: string) {
  const v = process.env[name];
  return v ? String(v) : def;
}
function envInt(name: string, def: number) {
  const v = process.env[name];
  if (!v) return def;
  const n = Number(v);
  return Number.isFinite(n) ? (n | 0) : def;
}

function die(msg: string): never {
  // eslint-disable-next-line no-console
  console.error(msg);
  process.exit(1);
}

function verifyExactOnesSet(name: string, onesFromSvg: Set<number>, bits214: number[]) {
  const expected = new Set<number>();
  for (let i = 0; i < 214; i++) if (((bits214[i] ?? 0) & 1) === 1) expected.add(i);

  const missing: number[] = [];
  const extra: number[] = [];

  for (const i of expected) if (!onesFromSvg.has(i)) missing.push(i);
  for (const i of onesFromSvg) if (!expected.has(i)) extra.push(i);

  if (missing.length || extra.length) {
    const preview = (arr: number[]) => arr.slice(0, 24).join(", ") + (arr.length > 24 ? ` …(+${arr.length - 24})` : "");
    die(
      [
        `❌ ${name} mapping mismatch`,
        `expected ones: ${expected.size}`,
        `found ones:    ${onesFromSvg.size}`,
        missing.length ? `missing indices (${missing.length}): ${preview(missing)}` : "",
        extra.length ? `extra indices (${extra.length}): ${preview(extra)}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    );
  }

  // eslint-disable-next-line no-console
  console.log(`✅ ${name}: ones-set matches packed bits (count=${expected.size})`);
}

function attr(tag: string, name: string): string | null {
  // supports name="..." and name='...'
  const re = new RegExp(`${name}=("([^"]*)"|'([^']*)')`);
  const m = re.exec(tag);
  if (!m) return null;
  return m[2] ?? m[3] ?? null;
}

/**
 * Extract indices i such that the element tag:
 * - contains data-i="i"
 * - AND has fill exactly matching `black`
 *
 * This is tag-local (no cross-tag regex).
 * Registration marks are ignored because they don't carry data-i.
 */
function extractBlackDots(svg: string, black: string): Set<number> {
  const out = new Set<number>();

  // Match individual tags only (we only care about those that have data-i)
  const tagRe = /<([a-zA-Z]+)\b[^>]*>/g;

  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(svg))) {
    const tag = m[0];

    const idxStr = attr(tag, "data-i");
    if (idxStr == null) continue;

    const fill = attr(tag, "fill") ?? "";
    if (fill !== black) continue;

    const n = Number(idxStr);
    if (Number.isFinite(n)) out.add(n | 0);
  }

  return out;
}

function main() {
  const id = (process.argv[2] ?? "").trim();
  if (!id) {
    die(`Usage: npx tsx packages/core/src/tools/verify_geometry_mapping.ts <EYO1-...>`);
  }

  const size = envInt("SIZE", 768);
  const black = envStr("BLACK", "#000000");
  const bg = envStr("BG", "none");

  const packed = binaryV1PackIdToBits214(id);
  if (!packed.ok || !packed.bits214) die(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits214 = packed.bits214;

  // Verify each ACTIVE geometry.
  const geoms = ACTIVE_GEOMETRIES_V1 as readonly ActiveBinaryGeometryIdV1[];

  for (const geometry of geoms) {
    const g = getGeometryV1(geometry);

    const out = g.render({
      eyocodeId: id,
      size,
      background: bg,
      black,
      // no tag10 injection here; we only care about payload dots
    });

    const svg = out.svg ?? "";
    if (!svg || typeof svg !== "string") die(`❌ ${geometry}: render returned empty/non-string svg`);

    const ones = extractBlackDots(svg, black);
    verifyExactOnesSet(String(geometry), ones, bits214);
  }

  // eslint-disable-next-line no-console
  console.log("✅ OK: all active geometries map packed bits214 indices identically.");
}

main();

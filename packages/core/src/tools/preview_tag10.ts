// packages/core/src/tools/preview_tag10.ts
//
// Visual sanity tool: render any geometry SVG, inject Tag10 bars, write to tmp/
//
// Run:
//   npx tsx packages/core/src/tools/preview_tag10.ts <EYO1-ID> [geometry] [size] [u10]
//
// Examples:
//   npx tsx packages/core/src/tools/preview_tag10.ts EYO1-... phyllotaxis 768 777
//   npx tsx packages/core/src/tools/preview_tag10.ts EYO1-... hypotrochoid 768 1023
//   npx tsx packages/core/src/tools/preview_tag10.ts EYO1-... fibonacci 768 1
//
// Output:
//   tmp/tag10_preview_<geometry>_<u10>.svg

import fs from "node:fs";
import path from "node:path";

import { getGeometryV1, DEFAULT_GEOMETRY_V1 } from "../geometry_v1/registry";
import { injectTag10IntoSvg, splitStylePalette } from "../svg/tag10_inject_v1";

function clampInt(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n | 0));
}

function main() {
  const id = String(process.argv[2] ?? "").trim();
  if (!id) {
    console.error("Usage: npx tsx .../preview_tag10.ts <EYO1-ID> [geometry] [size] [u10]");
    process.exit(1);
  }

  const geometry = (String(process.argv[3] ?? DEFAULT_GEOMETRY_V1).trim() || DEFAULT_GEOMETRY_V1) as any;
  const size = clampInt(Number(process.argv[4] ?? "768"), 128, 2048);

  // u10 = 10-bit value 0..1023
  const u10raw = Number(process.argv[5] ?? "777");
  const u10 = clampInt(Number.isFinite(u10raw) ? u10raw : 777, 0, 1023);

  const g = getGeometryV1(geometry);

  // render base svg (no tag10 involvement)
  const base = g.render({
    eyocodeId: id,
    size,
    background: "transparent",
    black: "#000000",
    white: "#ffffff",
  });

  // inject tag10 into the already-rendered SVG
  const injected = injectTag10IntoSvg(base.svg, size, u10);

  const sp = splitStylePalette(u10);

  const outDir = path.join(process.cwd(), "tmp");
  fs.mkdirSync(outDir, { recursive: true });

  const outPath = path.join(outDir, `tag10_preview_${String(geometry)}_${u10}.svg`);
  fs.writeFileSync(outPath, injected, "utf8");

  console.log(`Wrote: ${outPath}`);
  console.log(`u10=${u10} (styleId=${sp.styleId} palette8=${sp.palette8})`);
  console.log(`Open it: open ${outPath}`);
}

main();

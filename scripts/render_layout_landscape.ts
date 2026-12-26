// scripts/render_layout_landscape.ts
//
// Renders ONE ID using the experimental "landscape bands" layout.
// Outputs SVG + PNG + meta.json for inspection.
//
// Run:
//   npm i -D sharp
//   ID=EYO1-... SIZE=768 OUT_DIR=tmp/eyocode_binary_layout npx tsx scripts/render_layout_landscape.ts
//

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

import { makeEyocodeId } from "../packages/core/src/id/eyocode_id";
import { renderBinaryLayoutLandscapeSvgV1 } from "../packages/core/src/svg/render_svg_v1_layout_landscape";

function envInt(name: string, def: number) {
  const v = process.env[name];
  if (!v) return def;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

async function main() {
  const size = envInt("SIZE", 768);
  const outDir = process.env.OUT_DIR ?? "tmp/eyocode_binary_layout";
  fs.mkdirSync(outDir, { recursive: true });

  const id =
    process.env.ID ??
    makeEyocodeId(crypto.randomBytes(8));

  // Start conservative: strict grid, no wobble/jitter yet
  const { svg, debug } = renderBinaryLayoutLandscapeSvgV1({
    size,
    eyocodeId: id,
    layout: {
      seed: envInt("SEED", 12345),
      bandWobbleAmp: Number(process.env.BAND_WOBBLE_AMP ?? "0"),
      bandWobbleFreq: Number(process.env.BAND_WOBBLE_FREQ ?? "1.5"),
      cellJitterAmp: Number(process.env.CELL_JITTER_AMP ?? "0"),
    },
    white: "#e6e6e6",
  });

  const svgPath = path.join(outDir, "code.svg");
  const pngPath = path.join(outDir, "code.png");
  const metaPath = path.join(outDir, "meta.json");

  fs.writeFileSync(svgPath, svg, "utf8");

  await sharp(Buffer.from(svg))
    .png()
    .toFile(pngPath);

  fs.writeFileSync(
    metaPath,
    JSON.stringify({ id, debug }, null, 2),
    "utf8"
  );

  console.log("Wrote:");
  console.log(" ", svgPath);
  console.log(" ", pngPath);
  console.log(" ", metaPath);
  console.log("ID:", id);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

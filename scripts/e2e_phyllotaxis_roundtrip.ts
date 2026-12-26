// scripts/e2e_phyllotaxis_roundtrip.ts
//
// E2E: id -> phyllotaxis svg -> png -> align -> sample -> unpack -> id

import crypto from "node:crypto";
import sharp from "sharp";

import { makeEyocodeId, type EyocodeId } from "../packages/core/src/id/eyocode_id";
import { renderBinaryLayoutPhyllotaxisSvgV1 } from "../packages/core/src/svg/render_svg_v1_layout_phyllotaxis";
import { decodeBinaryPhyllotaxisV1FromRgba } from "../packages/core/src/decode/decode_phyllotaxis_v1";

async function svgToPng(svg: string, size: number): Promise<Buffer> {
  return sharp(Buffer.from(svg, "utf8")).resize(size, size, { fit: "fill" }).png().toBuffer();
}

async function pngToRgba(png: Buffer): Promise<{ rgba: Uint8Array; width: number; height: number }> {
  const img = sharp(png);
  const meta = await img.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const rgba = (await img.ensureAlpha().raw().toBuffer()) as Buffer;
  return { rgba: new Uint8Array(rgba), width, height };
}

async function main() {
  const SIZE = Number(process.env.SIZE ?? "768");
  const CANON = Number(process.env.CANON ?? "512");
  const TRIALS = Number(process.env.TRIALS ?? "25");

  let ok = 0;

  for (let t = 0; t < TRIALS; t++) {
    const id = (process.env.ID as EyocodeId) ?? makeEyocodeId(crypto.randomBytes(8));

    const r = renderBinaryLayoutPhyllotaxisSvgV1({
      size: SIZE,
      eyocodeId: id,
      background: "#ffffff",
      black: "#000000",
      white: "#e6e6e6",
    });

    const png = await svgToPng(r.svg, SIZE);
    const { rgba, width, height } = await pngToRgba(png);

    const dec = decodeBinaryPhyllotaxisV1FromRgba({ raw: rgba, width, height, canonSize: CANON });

    const pass = dec.ok && dec.id === id;
    if (pass) ok++;

    if (!pass) {
      console.log(`FAIL trial=${t + 1}/${TRIALS}`);
      console.log(`  expected=${id}`);
      console.log(`  got=${dec.ok ? dec.id : "(decode fail)"}`);
      if (!dec.ok) console.log(`  error=${dec.error}`);
      process.exit(1);
    }
  }

  console.log(`OK ${ok}/${TRIALS}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

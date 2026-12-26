// scripts/e2e_id_roundtrip.ts
//
// EYOCODE-BINARY — End-to-end ID roundtrip (no DB)
// encode(ID) -> SVG -> PNG -> align -> sample wedges -> UNPERMUTE -> spec unpack -> verify
//
// HOW TO RUN (examples)
//   STYLE=none TRIALS=5 SIZE=768 CANON=512 npx tsx scripts/e2e_id_roundtrip.ts
//   STYLE=spiral STYLE_SEED=123 TRIALS=5 npx tsx scripts/e2e_id_roundtrip.ts
//   STYLE=ridges RIDGE_MODE=alternate TRIALS=5 npx tsx scripts/e2e_id_roundtrip.ts
//   STYLE=snowflake SYMM_N=6 TRIALS=5 npx tsx scripts/e2e_id_roundtrip.ts
//   STYLE=landscape LAND_BASE=0.55 LAND_A=0.22 LAND_OCT=4 TRIALS=5 npx tsx scripts/e2e_id_roundtrip.ts

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

import { makeEyocodeId, parseEyocodeId, type EyocodeId } from "../packages/core/src/id/eyocode_id";
import { V1_DEFAULT_PARAMS } from "../packages/core/src/v1/params";
import { alignByRegistrationMarks, type RGBAImage } from "../packages/core/src/decode/align_v1";
import { buildBinaryPermutationV1 } from "../packages/core/src/style/permutation_v1";
import { renderBinaryStyledSvgV1 } from "../packages/core/src/svg/render_svg_v1_styled";
import { binaryV1TotalWedges, binaryV1UnpackBits214ToId } from "../packages/core/src/spec_v1";

function mkdirp(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(file: string, obj: unknown) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), "utf8");
}

async function svgToPng(svg: string, size: number): Promise<Buffer> {
  return sharp(Buffer.from(svg, "utf8")).resize(size, size, { fit: "fill" }).png().toBuffer();
}

async function pngToRgba(png: Buffer): Promise<{ rgba: Uint8Array; width: number; height: number }> {
  const img = sharp(png);
  const meta = await img.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (!width || !height) throw new Error("Could not read PNG dimensions.");

  const rgba = (await img.ensureAlpha().raw().toBuffer()) as Buffer;
  return { rgba: new Uint8Array(rgba), width, height };
}

async function rgbaToPng(raw: Uint8Array, width: number, height: number): Promise<Buffer> {
  return sharp(Buffer.from(raw), { raw: { width, height, channels: 4 } }).png().toBuffer();
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function luma(r: number, g: number, b: number) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function sampleLumaNN(img: RGBAImage, x: number, y: number): number {
  const xi = clamp(Math.round(x), 0, img.width - 1);
  const yi = clamp(Math.round(y), 0, img.height - 1);
  const i = (yi * img.width + xi) * 4;
  const d = img.raw;
  return luma(d[i] ?? 255, d[i + 1] ?? 255, d[i + 2] ?? 255);
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const a = xs.slice().sort((p, q) => p - q);
  const mid = (a.length / 2) | 0;
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

function autoThreshold(img: RGBAImage, pupilR: number, canvasR: number): number {
  const cx = img.width / 2;
  const cy = img.height / 2;

  const black: number[] = [];
  for (const ang of [0, 90, 180, 270]) {
    const p = polar(cx, cy, pupilR * 0.6, ang);
    black.push(sampleLumaNN(img, p.x, p.y));
  }

  const white: number[] = [];
  for (const ang of [45, 135, 225, 315]) {
    const p = polar(cx, cy, canvasR * 0.98, ang);
    white.push(sampleLumaNN(img, p.x, p.y));
  }

  const b = black.reduce((s, x) => s + x, 0) / Math.max(1, black.length);
  const w = white.reduce((s, x) => s + x, 0) / Math.max(1, white.length);

  if (!Number.isFinite(b) || !Number.isFinite(w)) return 140;
  return (b + w) / 2;
}

function sampleWedgeBit(params: {
  img: RGBAImage;
  cx: number;
  cy: number;
  angleDeg: number;
  rInner: number;
  rOuter: number;
  threshold: number;
  samples: number;
}): number {
  const { img, cx, cy, angleDeg, rInner, rOuter, threshold, samples } = params;

  const span = rOuter - rInner;
  const eps = span * 0.18;
  const r0 = rInner + eps;
  const r1 = rOuter - eps;

  const ls: number[] = [];
  for (let i = 0; i < samples; i++) {
    const t = samples === 1 ? 0.5 : i / (samples - 1);
    const r = r0 + (r1 - r0) * t;
    const p = polar(cx, cy, r, angleDeg);
    ls.push(sampleLumaNN(img, p.x, p.y));
  }

  const L = median(ls);
  return L < threshold ? 1 : 0;
}

function computeRadiiPx(size: number) {
  const R_BASE_FRAC = 0.95;
  const R = (size / 2) * R_BASE_FRAC;

  const p = V1_DEFAULT_PARAMS as any;

  const rInnerCore = R * p.innerCoreRadius;
  const rDataInner = R * p.dataRingInnerRadius;
  const rDataOuter = R * p.dataRingOuterRadius;

  return { R, rInnerCore, rDataInner, rDataOuter };
}

async function main() {
  const OUT_ROOT = path.join(process.cwd(), "tmp", "eyocode_binary_e2e");
  mkdirp(OUT_ROOT);

  const TRIALS = Number(process.env.TRIALS ?? "5");
  const SIZE = Number(process.env.SIZE ?? "768");
  const CANON = Number(process.env.CANON ?? "512");

  const total = binaryV1TotalWedges(V1_DEFAULT_PARAMS); // 214
  const maxWedges = Number(process.env.MAX_WEDGES ?? String(total));
  const usedWedges = Math.min(Math.max(1, maxWedges | 0), total);

  const startAngleDeg = -90;

  // Build permutation ONCE per run (style is global)
  const perm = buildBinaryPermutationV1({
    style: (process.env.STYLE as any) ?? "none",
    seed: (process.env.STYLE_SEED ? Number(process.env.STYLE_SEED) : 12345) >>> 0,
    usedWedges,
    params: V1_DEFAULT_PARAMS,
    startAngleDeg,
  });

  const report: any = {
    startedAt: new Date().toISOString(),
    trials: TRIALS,
    sizePng: SIZE,
    sizeCanonical: CANON,
    style: perm.style,
    usedWedges,
    totalWedges: total,
    permDebug: perm.debug,
    results: [] as any[],
  };

  for (let t = 0; t < TRIALS; t++) {
    const dir = path.join(OUT_ROOT, String(t).padStart(2, "0"));
    mkdirp(dir);

    const id: EyocodeId = makeEyocodeId(crypto.randomBytes(8));
    const idCheck = parseEyocodeId(id);
    if (!idCheck.ok) throw new Error(`Generated ID failed parseEyocodeId: ${idCheck.error}`);

    const enc = renderBinaryStyledSvgV1({
      size: SIZE,
      eyocodeId: id,
      maxWedges: usedWedges,
      style: perm.style,
      styleSeed: (perm.debug?.seed ?? 12345) >>> 0,
      startAngleDeg,
    });

    fs.writeFileSync(path.join(dir, "code.svg"), enc.svg, "utf8");

    const png = await svgToPng(enc.svg, SIZE);
    fs.writeFileSync(path.join(dir, "code.png"), png);

    const { rgba, width, height } = await pngToRgba(png);
    const aligned = alignByRegistrationMarks({ raw: rgba, width, height }, CANON);

    const meta: any = {
      ok: false,
      idExpected: id,
      idDecoded: null as string | null,
      style: perm.style,
      usedWedges,
      align: { ok: aligned.ok, debug: aligned.det?.debug ?? null },
      decode: {
        threshold: null as number | null,
        samplesPerWedge: 3,
        bitsWedgeLen: null as number | null,
        bitsRecoveredLen: null as number | null,
        unpack: null as any,
      },
      errors: [] as string[],
    };

    try {
      if (!aligned.ok) throw new Error("alignByRegistrationMarks failed");

      const warped = aligned.warped;
      const warpedPng = await rgbaToPng(warped.raw, warped.width, warped.height);
      fs.writeFileSync(path.join(dir, "warped.png"), warpedPng);

      const { rInnerCore, rDataInner, rDataOuter } = computeRadiiPx(CANON);

      const cx = CANON / 2;
      const cy = CANON / 2;

      const threshold = autoThreshold(warped, rInnerCore, CANON / 2);
      meta.decode.threshold = threshold;

      const ringCount = V1_DEFAULT_PARAMS.irisRings;
      const segs = V1_DEFAULT_PARAMS.ringSegments;
      const ringBand = rDataOuter - rDataInner;
      const ringThickness = ringBand / ringCount;

      const bitsWedge: number[] = [];

      for (let ring = 0; ring < ringCount; ring++) {
        const rInner = rDataInner + ring * ringThickness;
        const rOuter = rInner + ringThickness;

        const nSeg = segs[ring]!;
        const stepDeg = 360 / nSeg;

        for (let seg = 0; seg < nSeg; seg++) {
          if (bitsWedge.length >= usedWedges) break;

          const angleCenter = startAngleDeg + (seg + 0.5) * stepDeg;

          const bit = sampleWedgeBit({
            img: warped,
            cx,
            cy,
            angleDeg: angleCenter,
            rInner,
            rOuter,
            threshold,
            samples: meta.decode.samplesPerWedge,
          });

          bitsWedge.push(bit);
        }
      }

      meta.decode.bitsWedgeLen = bitsWedge.length;

      // Un-permute back to canonical bit order (bitIndex i is at wedgeIndex forward[i])
      const bitsRecovered: number[] = new Array(total).fill(0);
      for (let i = 0; i < total; i++) {
        if (i < usedWedges) {
          const w = perm.forward[i]!;
          bitsRecovered[i] = bitsWedge[w] ?? 0;
        } else {
          bitsRecovered[i] = 0;
        }
      }

      meta.decode.bitsRecoveredLen = bitsRecovered.length;

      const unpack = binaryV1UnpackBits214ToId(bitsRecovered);
      meta.decode.unpack = unpack;

      if (!unpack.ok || !unpack.id) {
        throw new Error(`binaryV1UnpackBits214ToId failed: ${unpack.error ?? "unknown error"}`);
      }

      meta.idDecoded = unpack.id;
      meta.ok = unpack.id === id;

      writeJson(path.join(dir, "meta.json"), meta);

      // eslint-disable-next-line no-console
      console.log(`[${t + 1}/${TRIALS}] ok=${meta.ok ? "YES" : "NO "} expected=${id} decoded=${meta.idDecoded}`);

      report.results.push(meta);
    } catch (e: any) {
      meta.errors.push(e?.stack ?? String(e));
      writeJson(path.join(dir, "meta.json"), meta);
      // eslint-disable-next-line no-console
      console.log(`[${t + 1}/${TRIALS}] FAIL expected=${id} err=${String(e?.message ?? e)}`);
      report.results.push(meta);
    }
  }

  report.finishedAt = new Date().toISOString();
  writeJson(path.join(OUT_ROOT, "report.json"), report);

  // eslint-disable-next-line no-console
  console.log(`\nDone. Report: ${path.join(OUT_ROOT, "report.json")}`);
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});

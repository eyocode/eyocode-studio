// packages/core/src/tools/render_geometry_preview.ts
//
// Visual preview tool for geometry iteration.
//
// Renders:
// - payload dots (214) with ON/OFF colors
// - registration marks (finder squares)
// - Tag10 bars forced ALL ON (u10=1023)
// - optional outlines for Tag10 rects (shows exact exclusion)
//
// Usage:
//   npx tsx packages/core/src/tools/render_geometry_preview.ts <EYO1-ID> rose
//
// Env:
//   SIZE=768
//   BG="#ffffff" | "none"
//   ON="#333333"
//   OFF="#cccccc"        (set OFF="none" to hide 0-bits)
//   OUT_DIR="tmp/geometry_preview"
//   SHOW_INDEX=0
//   SHOW_MARKS=1
//   SHOW_TAG10=1
//   SHOW_TAG10_RECTS=1
//   TAG10_COLOR="#ff3366"
//   TAG10_RECTS_STROKE="#ff3366"

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

import { binaryV1PackIdToBits214 } from "../spec_v1";
import { registrationMarksV1 } from "../svg/render_bits214_v1";
import { injectTag10IntoSvg } from "../svg/tag10_inject_v1";
import { computeBinary10CentersV1 } from "../layout/binary10_centers_v1";

type Geometry = "rose";

function reqEnv(name: string, def: string) {
  const v = process.env[name];
  return v == null || v === "" ? def : v;
}

function slugify(s: string) {
  return (s || "x").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 120);
}

function escapeXml(s: string) {
  return (s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(`"`, "&quot;")
    .replaceAll("'", "&apos;");
}

function svgHeader(size: number) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;
}

function rectOutline(x: number, y: number, w: number, h: number, stroke: string) {
  return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="2" opacity="0.9"/>`;
}

function textSvg(x: number, y: number, s: string, fill: string) {
  return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-family="ui-monospace, Menlo, monospace" font-size="10" fill="${fill}" opacity="0.9">${escapeXml(
    s
  )}</text>`;
}

async function loadLayout(geom: Geometry, size: number) {
  if (geom === "rose") {
    const mod = await import("../layout/rose_centers_v1");
    return (mod as any).computeRoseCenters214(size);
  }
  throw new Error(`Unsupported geometry: ${geom}`);
}

async function main() {
  const eyocodeId = process.argv[2]?.trim();
  const geom = (process.argv[3]?.trim() || "rose") as Geometry;

  if (!eyocodeId) {
    console.error("Usage: npx tsx packages/core/src/tools/render_geometry_preview.ts <EYO1-ID> rose");
    process.exit(1);
  }

  const size = Number(reqEnv("SIZE", "768"));
  const bg = reqEnv("BG", "#ffffff");
  const on = reqEnv("ON", "#333333");
  const off = reqEnv("OFF", "#cccccc");
  const outRoot = reqEnv("OUT_DIR", "tmp/geometry_preview");

  const showIndex = reqEnv("SHOW_INDEX", "0") === "1";
  const showMarks = reqEnv("SHOW_MARKS", "1") === "1";

  const showTag10 = reqEnv("SHOW_TAG10", "1") === "1";
  const showTag10Rects = reqEnv("SHOW_TAG10_RECTS", "1") === "1";
  const tag10Color = reqEnv("TAG10_COLOR", "#ff3366");
  const tag10RectsStroke = reqEnv("TAG10_RECTS_STROKE", "#ff3366");

  const packed = binaryV1PackIdToBits214(eyocodeId);
  if (!packed.ok || !packed.bits214) throw new Error(`binaryV1PackIdToBits214 failed: ${packed.error ?? "unknown"}`);
  const bits = packed.bits214;

  const layout = await loadLayout(geom, size);
  const { centers, effective, debug } = layout;

  const parts: string[] = [];
  parts.push(svgHeader(size));

  if (bg !== "none") {
    parts.push(`<rect x="0" y="0" width="${size}" height="${size}" fill="${escapeXml(bg)}"/>`);
  }

  if (showMarks) {
    parts.push(registrationMarksV1({ size }));
  }

  const tag10Info = showTag10 || showTag10Rects ? computeBinary10CentersV1(size) : null;

  if (showTag10Rects && tag10Info) {
    parts.push(rectOutline(tag10Info.brFinder.x, tag10Info.brFinder.y, tag10Info.brFinder.w, tag10Info.brFinder.h, tag10RectsStroke));
    for (const r of tag10Info.rects10) parts.push(rectOutline(r.x, r.y, r.w, r.h, tag10RectsStroke));
  }

  const r = effective.dotRPx;

  if (off !== "none") {
    for (let i = 0; i < 214; i++) {
      if ((bits[i] ?? 0) === 0) {
        const c = centers[i];
        parts.push(`<circle cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${r.toFixed(2)}" fill="${escapeXml(off)}" />`);
        if (showIndex) parts.push(textSvg(c.x + r + 2, c.y + 3, String(i), "#666666"));
      }
    }
  }

  for (let i = 0; i < 214; i++) {
    if (((bits[i] ?? 0) & 1) === 1) {
      const c = centers[i];
      parts.push(`<circle cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${r.toFixed(2)}" fill="${escapeXml(on)}" />`);
      if (showIndex) parts.push(textSvg(c.x + r + 2, c.y + 3, String(i), "#111111"));
    }
  }

  parts.push(`</svg>`);
  let svg = parts.join("\n");

  if (showTag10) {
    // Force all tag bits ON: u10 = 1023
    svg = injectTag10IntoSvg(svg, size, 1023, { black: tag10Color });
  }

  const dir = path.join(outRoot, geom, slugify(eyocodeId));
  fs.mkdirSync(dir, { recursive: true });

  const svgPath = path.join(dir, `preview_${geom}_${size}.svg`);
  const pngPath = path.join(dir, `preview_${geom}_${size}.png`);
  const metaPath = path.join(dir, `preview_${geom}_${size}.json`);

  fs.writeFileSync(svgPath, svg, "utf8");
  const pngBuf = await sharp(Buffer.from(svg)).png().toBuffer();
  fs.writeFileSync(pngPath, pngBuf);

  fs.writeFileSync(
    metaPath,
    JSON.stringify(
      {
        eyocodeId,
        geom,
        size,
        colors: { bg, on, off, tag10Color, tag10RectsStroke },
        effective,
        debug,
        tag10: tag10Info ? tag10Info.debug : null,
        out: { svgPath, pngPath },
      },
      null,
      2
    ),
    "utf8"
  );

  console.log(`Wrote:\n- ${svgPath}\n- ${pngPath}\n- ${metaPath}`);
}

main().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});

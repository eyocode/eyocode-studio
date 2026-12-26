// scripts/render_styles_gallery.ts
//
// EYOCODE-BINARY — Style gallery renderer (NO top-level await)
//
// Renders one ID across all styles so you can visually inspect.
// Produces:
//   tmp/eyocode_binary_styles/<style>/code.svg
//   tmp/eyocode_binary_styles/<style>/code.png
//   tmp/eyocode_binary_styles/<style>/warped.png (aligned/canonical preview)
//   tmp/eyocode_binary_styles/<style>/meta.json
//   tmp/eyocode_binary_styles/gallery.html
//
// Run:
//   npm i -D sharp
//   npx tsx scripts/render_styles_gallery.ts
//   open tmp/eyocode_binary_styles/gallery.html
//
// Env:
//   SIZE=768 CANON=512
//   ID=EYO1-...          (optional; otherwise random valid ID)
//   STYLES=spiral,snowflake,landscape,woodgrain  (optional)
//   LAYOUTS=bands,phyllotaxis,golden_rects        (optional; adds layout cards)
//   OUT_DIR=tmp/eyocode_binary_styles
//
// NOTE (IMPORTANT):
// - styled renderer returns { svg, debug }, not a string.
// - this script normalizes both styled + plain renderers to (svg, debug).
// - layout cards currently skip align; warped.png == code.png.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

import { makeEyocodeId, parseEyocodeId, type EyocodeId } from "../packages/core/src/id/eyocode_id";
import { alignByRegistrationMarks } from "../packages/core/src/decode/align_v1";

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

function withEnv<T>(vars: Record<string, string>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, old] of Object.entries(prev)) {
      if (old === undefined) delete process.env[k];
      else process.env[k] = old;
    }
  }
}

function sanitizeDirName(s: string) {
  return String(s ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 64);
}

function pickId(): EyocodeId {
  const fromEnv = process.env.ID;
  if (fromEnv) {
    const p = parseEyocodeId(fromEnv);
    if (!p.ok) throw new Error(`ID env provided but invalid: ${p.error}`);
    return fromEnv as EyocodeId;
  }
  const id = makeEyocodeId(crypto.randomBytes(8));
  const p = parseEyocodeId(id);
  if (!p.ok) throw new Error(`Generated ID invalid: ${p.error}`);
  return id;
}

function defaultStyles(): string[] {
  return ["spiral", "snowflake", "landscape", "woodgrain"];
}

function defaultLayouts(): string[] {
  return ["bands", "phyllotaxis", "golden_rects"];
}

function buildGalleryHtml(
  rows: Array<{ style: string; dir: string; ok: boolean }>,
  meta: { id: string; size: number; canon: number }
) {
  const items = rows
    .map((r) => {
      const rel = r.dir.replace(/\\/g, "/");
      const badge = r.ok ? "OK" : "FAIL";
      return `
        <div class="card">
          <div class="title">${r.style} <span class="badge ${r.ok ? "ok" : "fail"}">${badge}</span></div>
          <div class="imgs">
            <div>
              <div class="lbl">code.png</div>
              <img src="${rel}/code.png" />
            </div>
            <div>
              <div class="lbl">warped.png</div>
              <img src="${rel}/warped.png" />
            </div>
          </div>
          <div class="links">
            <a href="${rel}/code.svg">code.svg</a>
            <span>·</span>
            <a href="${rel}/meta.json">meta.json</a>
          </div>
        </div>
      `;
    })
    .join("\n");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>EYOCODE Binary Style Gallery</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; margin: 20px; background:#0b0b0c; color:#f2f2f2; }
    .meta { opacity:0.85; margin-bottom: 16px; line-height:1.35; }
    .grid { display: grid; grid-template-columns: 1fr; gap: 18px; }
    .card { background:#141417; border:1px solid #2a2a2f; border-radius: 14px; padding: 14px; }
    .title { font-weight: 700; font-size: 18px; margin-bottom: 10px; display:flex; align-items:center; gap:10px; }
    .badge { font-size: 11px; padding: 2px 8px; border-radius: 999px; border:1px solid #2a2a2f; opacity:0.95; }
    .badge.ok { background:#102214; border-color:#214d2c; color:#c8ffd5; }
    .badge.fail { background:#2a1010; border-color:#5a2323; color:#ffd2d2; }
    .imgs { display:grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    img { width: 100%; height: auto; border-radius: 10px; background:#fff; }
    .lbl { font-size: 12px; opacity:0.75; margin: 4px 0 6px; }
    .links { margin-top: 10px; font-size: 12px; opacity:0.9; }
    a { color:#8ab4ff; text-decoration:none; }
    a:hover { text-decoration:underline; }
    .links span { opacity:0.6; margin: 0 6px; }
  </style>
</head>
<body>
  <div class="meta">
    <div><b>ID</b>: ${meta.id}</div>
    <div><b>SIZE</b>: ${meta.size} &nbsp; <b>CANON</b>: ${meta.canon}</div>
    <div>Each card shows the raw render and the aligned (warped) preview (layout cards currently skip align).</div>
    <div>Gallery colors: white bits = <code>#e6e6e6</code>, black bits = <code>#000000</code>.</div>
  </div>
  <div class="grid">
    ${items}
  </div>
</body>
</html>`;
}

type RendererPick =
  | { kind: "styled"; render: (args: any) => { svg: string; debug?: any } }
  | { kind: "plain"; render: (args: any) => string };

async function pickRenderer(): Promise<RendererPick> {
  try {
    const mod: any = await import("../packages/core/src/svg/render_svg_v1_styled");
    if (typeof mod.renderBinaryStyledSvgV1 === "function") {
      return { kind: "styled", render: mod.renderBinaryStyledSvgV1 };
    }
  } catch {
    // ignore
  }

  const mod2: any = await import("../packages/core/src/svg/render_svg_v1");
  if (typeof mod2.renderBinarySvgV1 !== "function") {
    throw new Error("Could not find renderer: renderBinarySvgV1");
  }
  return { kind: "plain", render: mod2.renderBinarySvgV1 };
}

type LayoutRenderers = {
  bands?: (args: any) => { svg: string; debug?: any };
  phyllotaxis?: (args: any) => { svg: string; debug?: any };
  golden_rects?: (args: any) => { svg: string; debug?: any };
};

async function pickLayoutRenderers(): Promise<LayoutRenderers> {
  const out: LayoutRenderers = {};

  try {
    const mod: any = await import("../packages/core/src/svg/render_svg_v1_layout_landscape");
    if (typeof mod.renderBinaryLayoutLandscapeSvgV1 === "function") out.bands = mod.renderBinaryLayoutLandscapeSvgV1;
  } catch {}

  try {
    const mod: any = await import("../packages/core/src/svg/render_svg_v1_layout_phyllotaxis");
    if (typeof mod.renderBinaryLayoutPhyllotaxisSvgV1 === "function") out.phyllotaxis = mod.renderBinaryLayoutPhyllotaxisSvgV1;
  } catch {}

  try {
    const mod: any = await import("../packages/core/src/svg/render_svg_v1_layout_golden_rects");
    if (typeof mod.renderBinaryLayoutGoldenRectsSvgV1 === "function") out.golden_rects = mod.renderBinaryLayoutGoldenRectsSvgV1;
  } catch {}

  return out;
}

async function main() {
  const SIZE = Number(process.env.SIZE ?? "768");
  const CANON = Number(process.env.CANON ?? "512");

  const OUT_DIR = process.env.OUT_DIR ?? path.join("tmp", "eyocode_binary_styles");
  mkdirp(OUT_DIR);

  const styles = process.env.STYLES
    ? process.env.STYLES.split(",").map((s) => s.trim()).filter(Boolean)
    : defaultStyles();

  const layouts = process.env.LAYOUTS
    ? process.env.LAYOUTS.split(",").map((s) => s.trim()).filter(Boolean)
    : defaultLayouts();

  const id = pickId();
  const renderer = await pickRenderer();
  const layoutRenderers = await pickLayoutRenderers();

  console.log(`[gallery] renderer=${renderer.kind} id=${id} styles=${styles.join(", ")} layouts=${layouts.join(", ")}`);

  const rows: Array<{ style: string; dir: string; ok: boolean }> = [];

  // Gallery-only colors (avoid white-on-white)
  const G_BG = "#ffffff";
  const G_WHITE = "#e6e6e6";
  const G_BLACK = "#000000";

  // -----------------------------
  // 1) Styled circular renders
  // -----------------------------
  for (const style of styles) {
    const styleDirName = sanitizeDirName(style);
    const out = path.join(OUT_DIR, styleDirName);
    mkdirp(out);

    const meta: any = {
      kind: "styled",
      style,
      rendererKind: renderer.kind,
      id,
      sizePng: SIZE,
      sizeCanonical: CANON,
      ok: false,
      alignOk: false,
      alignDebug: null as any,
      renderDebug: null as any,
      error: null as string | null,
      galleryColors: { background: G_BG, white: G_WHITE, black: G_BLACK },
      envSnapshot: {
        STYLE: style,
        EYOCODE: id,
        EYO: id,
        STYLE_SEED: process.env.STYLE_SEED ?? null,
        SPIRAL_K: process.env.SPIRAL_K ?? null,
        SPIRAL_P: process.env.SPIRAL_P ?? null,
        SPIRAL_NOISE: process.env.SPIRAL_NOISE ?? null,
      },
    };

    try {
      const { svg, debug } = withEnv({ STYLE: style, EYOCODE: id, EYO: id }, () => {
        if (renderer.kind === "styled") {
          const r = renderer.render({
            size: SIZE,
            eyocodeId: id,
            style,
            styleSeed: process.env.STYLE_SEED ? Number(process.env.STYLE_SEED) : undefined,
            background: G_BG,
            white: G_WHITE,
            black: G_BLACK,
          });
          return { svg: r.svg, debug: r.debug ?? null };
        }

        const svgPlain = renderer.render({
          size: SIZE,
          bits: new Uint8Array(0),
          bitLength: 0,
          background: G_BG,
          white: G_WHITE,
          black: G_BLACK,
        });
        return { svg: svgPlain, debug: null };
      });

      meta.renderDebug = debug;

      fs.writeFileSync(path.join(out, "code.svg"), svg, "utf8");
      const png = await svgToPng(svg, SIZE);
      fs.writeFileSync(path.join(out, "code.png"), png);

      const { rgba, width, height } = await pngToRgba(png);
      const aligned = alignByRegistrationMarks({ raw: rgba, width, height }, CANON);
      meta.alignOk = aligned.ok;
      meta.alignDebug = aligned.det?.debug ?? null;

      if (aligned.ok) {
        const warped = aligned.warped;
        const warpedPng = await rgbaToPng(warped.raw, warped.width, warped.height);
        fs.writeFileSync(path.join(out, "warped.png"), warpedPng);
      } else {
        fs.writeFileSync(path.join(out, "warped.png"), png);
      }

      meta.ok = true;
      writeJson(path.join(out, "meta.json"), meta);

      rows.push({ style, dir: styleDirName, ok: true });
      console.log(`  ✓ ${style} -> ${out}`);
    } catch (e: any) {
      meta.error = e?.stack ?? String(e);
      writeJson(path.join(out, "meta.json"), meta);

      if (!fs.existsSync(path.join(out, "code.png"))) {
        const placeholder = await sharp({
          create: { width: 16, height: 16, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
        }).png().toBuffer();
        fs.writeFileSync(path.join(out, "code.png"), placeholder);
        fs.writeFileSync(path.join(out, "warped.png"), placeholder);
        fs.writeFileSync(path.join(out, "code.svg"), "<!-- render failed; see meta.json -->", "utf8");
      }

      rows.push({ style, dir: styleDirName, ok: false });
      console.log(`  ✗ ${style} FAIL -> ${out}`);
    }
  }

  // -----------------------------
  // 2) Alternative geometry layouts
  // -----------------------------
  for (const layoutName of layouts) {
    const label = `layout:${layoutName}`;
    const dirName = sanitizeDirName(label);
    const out = path.join(OUT_DIR, dirName);
    mkdirp(out);

    const meta: any = {
      kind: "layout",
      layout: layoutName,
      id,
      sizePng: SIZE,
      ok: false,
      renderDebug: null as any,
      error: null as string | null,
      galleryColors: { background: G_BG, white: G_WHITE, black: G_BLACK },
      envSnapshot: { ...process.env },
    };

    try {
      let renderFn: ((args: any) => { svg: string; debug?: any }) | undefined;

      if (layoutName === "bands") renderFn = layoutRenderers.bands;
      else if (layoutName === "phyllotaxis") renderFn = layoutRenderers.phyllotaxis;
      else if (layoutName === "golden_rects") renderFn = layoutRenderers.golden_rects;

      if (!renderFn) {
        throw new Error(`Layout renderer not available for "${layoutName}". Check file exists + export name.`);
      }

      const r = renderFn({
        size: SIZE,
        eyocodeId: id,
        background: G_BG,
        white: G_WHITE,
        black: G_BLACK,
      });

      const svg = r.svg;
      meta.renderDebug = r.debug ?? null;

      if (typeof svg !== "string" || !svg.includes("<svg")) {
        throw new Error(`Layout renderer did not return an SVG string.`);
      }

      fs.writeFileSync(path.join(out, "code.svg"), svg, "utf8");
      const png = await svgToPng(svg, SIZE);
      fs.writeFileSync(path.join(out, "code.png"), png);

      // For now: layouts skip alignment preview (warped == code)
      fs.writeFileSync(path.join(out, "warped.png"), png);

      meta.ok = true;
      writeJson(path.join(out, "meta.json"), meta);

      rows.push({ style: label, dir: dirName, ok: true });
      console.log(`  ✓ ${label} -> ${out}`);
    } catch (e: any) {
      meta.error = e?.stack ?? String(e);
      writeJson(path.join(out, "meta.json"), meta);

      const placeholder = await sharp({
        create: { width: 16, height: 16, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
      }).png().toBuffer();

      if (!fs.existsSync(path.join(out, "code.png"))) fs.writeFileSync(path.join(out, "code.png"), placeholder);
      if (!fs.existsSync(path.join(out, "warped.png"))) fs.writeFileSync(path.join(out, "warped.png"), placeholder);
      if (!fs.existsSync(path.join(out, "code.svg"))) fs.writeFileSync(path.join(out, "code.svg"), "<!-- render failed; see meta.json -->", "utf8");

      rows.push({ style: label, dir: dirName, ok: false });
      console.log(`  ✗ ${label} FAIL -> ${out}`);
    }
  }

  const html = buildGalleryHtml(rows, { id, size: SIZE, canon: CANON });
  fs.writeFileSync(path.join(OUT_DIR, "gallery.html"), html, "utf8");

  console.log(`\nDone.`);
  console.log(`Open: ${path.join(OUT_DIR, "gallery.html")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// scripts/simulate_black_series.ts
//
// Black Series simulation (no core changes):
// - Generate many valid EYO1 IDs
// - Render SVG
// - Score density from SVG markup
// - Keep the densest few
// - Build an INLINE gallery.html (works from file://)
//
// EXTRA (preview mode):
// - FORCE_ON=N rewrites the SVG after render so the first N circles are ON,
//   and the rest are OFF. This is purely a visual probe (NOT decodable).
//
// Run:
//   npx tsx scripts/simulate_black_series.ts
//   open tmp/black_series_sim/phyllotaxis/gallery.html
//
// Env:
//   GEOMETRY=phyllotaxis|rose|hypotrochoid|fibonacci
//   SIZE=768
//   ATTEMPTS=20000
//   P_ON=0.5        (0.5 = normal random; higher => more "on"/black bits)
//   FORCE_ON=0      (set to e.g. 200 to preview “200 on dots”)
//

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { makeEyocodeId, parseEyocodeId } from "../packages/core/src/id/eyocode_id";
import { getGeometryV1 } from "../packages/core/src/geometry_v1/registry";

const GEOMETRY = (process.env.GEOMETRY ?? "phyllotaxis").trim();
const SIZE = Number(process.env.SIZE ?? 768);
const ATTEMPTS = Number(process.env.ATTEMPTS ?? 20000);

// Probability each bit is set in the seed bytes used to generate an ID.
// 0.5 = unbiased; 0.75/0.85/0.92 => progressively "blacker".
const P_ON_RAW = Number(process.env.P_ON ?? 0.5);
const P_ON = Number.isFinite(P_ON_RAW) ? Math.max(0, Math.min(1, P_ON_RAW)) : 0.5;

// Preview-only: force first N circles ON, rest OFF (NOT decodable).
const FORCE_ON_RAW = Number(process.env.FORCE_ON ?? 0);
const FORCE_ON = Number.isFinite(FORCE_ON_RAW) ? Math.max(0, Math.floor(FORCE_ON_RAW)) : 0;

type Candidate = {
  id: string;
  circles: number;
  score: number;
  svg: string;
};

function slugify(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 140);
}

function countMatches(s: string, re: RegExp): number {
  const m = s.match(re);
  return m ? m.length : 0;
}

function countCircles(svg: string): number {
  return countMatches(svg, /<circle\b/gi);
}

/**
 * Heuristic density scoring from markup:
 * - If your renderer keeps circle count fixed and toggles opacity/fill,
 *   this will still vary.
 *
 * Score components:
 * - +1 per circle
 * - +3 per "black-ish" fill (fill="#000", "black", "currentColor")
 * - -2 per "fill='none'"
 * - -2 per "opacity='0'" or "opacity:0"
 * - -1 per "fill-opacity='0'" or "fill-opacity:0"
 */
function scoreSvg(svg: string): { circles: number; score: number } {
  const circles = countCircles(svg);

  const blackish =
    countMatches(svg, /fill\s*=\s*"(#000000|#000|black|currentColor)"/gi) +
    countMatches(svg, /style\s*=\s*"[^"]*fill:\s*(#000000|#000|black)[^"]*"/gi);

  const noneFill = countMatches(svg, /fill\s*=\s*"(none|transparent)"/gi);
  const opacityZero =
    countMatches(svg, /\sopacity\s*=\s*"(0|0\.0+)"\s*/gi) +
    countMatches(svg, /opacity\s*:\s*0(\.0+)?\b/gi);

  const fillOpacityZero =
    countMatches(svg, /\sfill-opacity\s*=\s*"(0|0\.0+)"\s*/gi) +
    countMatches(svg, /fill-opacity\s*:\s*0(\.0+)?\b/gi);

  const score = circles * 1 + blackish * 3 - noneFill * 2 - opacityZero * 2 - fillOpacityZero * 1;

  return { circles, score };
}

function insertTopK(list: Candidate[], cand: Candidate, k: number) {
  list.push(cand);
  list.sort((a, b) => b.score - a.score);
  if (list.length > k) list.length = k;
}

function stripXmlDoctype(svg: string) {
  return String(svg)
    .replace(/<\?xml[^>]*\?>/gi, "")
    .replace(/<!doctype[^>]*>/gi, "")
    .trim();
}

/**
 * Generate seed bytes where each bit is 1 with probability pOn.
 * This biases the ID-space search toward denser "on" patterns.
 */
function biasedBytes(len: number, pOn: number): Buffer {
  const out = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) {
    let b = 0;
    for (let bit = 0; bit < 8; bit++) {
      if (Math.random() < pOn) b |= 1 << bit;
    }
    out[i] = b;
  }
  return out;
}

/**
 * PREVIEW-ONLY postprocess:
 * Force the first N <circle> elements to be ON, and the rest OFF.
 * This ignores which circles are payload/finder/etc — it’s just for visual feel.
 *
 * If your geometry only emits ~85 circles total, forcing 200 will just cap at total circles.
 */
function forceCirclesOn(svg: string, nOn: number): string {
  if (!svg || nOn <= 0) return svg;

  let idx = 0;

  return svg.replace(/<circle\b[^>]*\/?>/gi, (m) => {
    idx++;
    const on = idx <= nOn;

    // strip any existing opacity / fill-opacity / fill settings
    let out = m
      .replace(/\sopacity="[^"]*"/gi, "")
      .replace(/\sfill-opacity="[^"]*"/gi, "")
      .replace(/\sfill="[^"]*"/gi, "")
      .replace(/\sstroke="[^"]*"/gi, "")
      .replace(/\sstyle="[^"]*"/gi, "");

    if (on) {
      // force visible black dot
      // (keep it simple: fill black, opacity 1)
      if (out.endsWith("/>")) {
        out = out.slice(0, -2) + ` fill="#000000" opacity="1" />`;
      } else if (out.endsWith(">")) {
        out = out.slice(0, -1) + ` fill="#000000" opacity="1">`;
      } else {
        out = out + ` fill="#000000" opacity="1"`;
      }
      return out;
    }

    // force off
    if (out.endsWith("/>")) {
      out = out.slice(0, -2) + ` fill="#000000" opacity="0" />`;
    } else if (out.endsWith(">")) {
      out = out.slice(0, -1) + ` fill="#000000" opacity="0">`;
    } else {
      out = out + ` fill="#000000" opacity="0"`;
    }
    return out;
  });
}

function makeGalleryHtml(items: Candidate[]) {
  const esc = (s: string) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>EYOCODE Black Series Simulation (${esc(GEOMETRY)})</title>
  <style>
    :root { color-scheme: light; }
    body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; background:#fff; color:#111; }
    header { padding: 18px 22px; border-bottom: 1px solid #eee; position: sticky; top: 0; background: rgba(255,255,255,0.92); backdrop-filter: blur(8px); }
    h1 { margin: 0; font-size: 16px; font-weight: 800; }
    .meta { margin-top: 6px; font-size: 12px; color: #666; line-height: 1.4; }
    .wrap { padding: 18px 22px 34px; max-width: 1100px; margin: 0 auto; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .card { border: 1px solid #eee; border-radius: 16px; padding: 12px; overflow:hidden; }
    .thumb { aspect-ratio: 1 / 1; border-radius: 12px; overflow: hidden; border: 1px solid #f0f0f0; background: #fff; display:flex; align-items:stretch; justify-content:stretch; }
    .thumb .svgWrap { width:100%; height:100%; }
    .thumb svg { width:100%; height:100%; display:block; }
    .id { margin-top: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace; font-size: 12px; word-break: break-all; }
    .stats { margin-top: 6px; font-size: 12px; color: #555; display:flex; gap: 10px; flex-wrap: wrap; }
    .pill { display: inline-flex; align-items:center; padding: 2px 8px; border-radius: 999px; background: #f6f6f6; border: 1px solid #eee; }
    a { color: inherit; }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header>
    <h1>EYOCODE “Black Series” Simulation</h1>
    <div class="meta">
      geometry=<b>${esc(GEOMETRY)}</b> • size=<b>${esc(String(SIZE))}</b> • attempts=<b>${esc(String(ATTEMPTS))}</b> • p_on=<b>${esc(String(P_ON))}</b> • force_on=<b>${esc(String(FORCE_ON))}</b><br/>
      selection metric: <b>heuristic density score</b> (works even if circle count is constant)
    </div>
  </header>

  <div class="wrap">
    <div class="grid">
      ${items
        .map((it, idx) => {
          const file = slugify(`black_${idx + 1}_score${it.score}_c${it.circles}_${it.id}.svg`);
          const inline = stripXmlDoctype(it.svg);

          return `<div class="card">
            <div class="thumb">
              <div class="svgWrap">
                ${inline}
              </div>
            </div>
            <div class="id">${esc(it.id)}</div>
            <div class="stats">
              <span class="pill">score: <b style="margin-left:6px">${esc(String(it.score))}</b></span>
              <span class="pill">circles: <b style="margin-left:6px">${esc(String(it.circles))}</b></span>
              <span class="pill"><a href="./${encodeURIComponent(file)}" download>download svg</a></span>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  const outDir = path.join("tmp", "black_series_sim", GEOMETRY);
  fs.mkdirSync(outDir, { recursive: true });

  const g = getGeometryV1(GEOMETRY as any);

  const top: Candidate[] = [];
  const KEEP = 9;

  let best: Candidate | null = null;

  for (let i = 0; i < ATTEMPTS; i++) {
    // generate valid ID
    let id: string | null = null;
    for (let tries = 0; tries < 40; tries++) {
      const seed = P_ON === 0.5 ? crypto.randomBytes(8) : biasedBytes(8, P_ON);
      const cand = makeEyocodeId(seed);
      const p = parseEyocodeId(cand);
      if (p.ok) {
        id = cand;
        break;
      }
    }
    if (!id) continue;

    let svg = g.render({
      eyocodeId: id,
      size: SIZE,
      background: "none",
      black: "#000000",
      tag10: { enabled: false },

      // 🔥 OPTION A SWITCH
      forceAllBitsOn: true,
    } as any).svg;

    // PREVIEW ONLY: force N circles ON
    if (FORCE_ON > 0) {
      svg = forceCirclesOn(svg, FORCE_ON);
    }

    const { circles, score } = scoreSvg(svg);
    const candObj: Candidate = { id, circles, score, svg };

    if (!best || candObj.score > best.score) best = candObj;
    insertTopK(top, candObj, KEEP);

    if ((i + 1) % 1000 === 0) {
      const b = best ? `score=${best.score} circles=${best.circles} (${best.id})` : "n/a";
      console.log(`[${i + 1}/${ATTEMPTS}] best so far: ${b}`);
    }
  }

  // Write SVGs
  top.sort((a, b) => b.score - a.score);
  for (let i = 0; i < top.length; i++) {
    const it = top[i];
    const filename = slugify(`black_${i + 1}_score${it.score}_c${it.circles}_${it.id}.svg`);
    fs.writeFileSync(path.join(outDir, filename), it.svg, "utf8");
  }

  // Gallery
  const gallery = makeGalleryHtml(top);
  fs.writeFileSync(path.join(outDir, "gallery.html"), gallery, "utf8");

  console.log(`\n✅ Done.`);
  console.log(`Open: ${path.join(outDir, "gallery.html")}`);
  if (best) console.log(`Best overall: score=${best.score} circles=${best.circles} id=${best.id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

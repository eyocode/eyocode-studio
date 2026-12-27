import { resolverUrl } from "../../../../lib/resolver";
// apps/web/app/api/svg/[id]/route.ts
import { NextResponse } from "next/server";

// NOTE: this file lives at: apps/web/app/api/svg/[id]/route.ts
// To reach repo root: ../../../../../../
// Then packages/core/src/...

import { parseEyocodeId } from "../../../../../../packages/core/src/id/eyocode_id";

import { getGeometryV1 } from "../../../../../../packages/core/src/geometry_v1/registry";
import { ACTIVE_GEOMETRIES_V1, DEFAULT_GEOMETRY_V1, type ActiveBinaryGeometryIdV1 } from "../../../../../../packages/core/src/geometry_v1/types";

import { tag10U10ForGeometry } from "../../../../../../packages/core/src/geometry_v1/tag10_ids_v1";

function numParam(u: URL, key: string, def: number) {
  const v = u.searchParams.get(key);
  if (!v) return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function strParam(u: URL, key: string, def: string) {
  const v = u.searchParams.get(key);
  return v == null || v === "" ? def : v;
}

function geometryParam(u: URL): ActiveBinaryGeometryIdV1 {
  const g = (u.searchParams.get("geometry") ?? "").trim().toLowerCase();
  const active = ACTIVE_GEOMETRIES_V1 as readonly string[];
  if (active.includes(g)) return g as ActiveBinaryGeometryIdV1;
  return DEFAULT_GEOMETRY_V1;
}

// --- SVG metadata injection (invisible) ---

function escapeXml(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function injectEyocodeSvgMeta(
  svg: string,
  meta: Record<string, any>,
  dataAttrs: Record<string, string>
) {
  if (!svg || !svg.includes("<svg")) return svg;

  const metaJson = JSON.stringify(meta);

  return svg.replace(/<svg\b([^>]*)>/i, (_m, attrsRaw) => {
    const attrs = String(attrsRaw);

    // Build data-* attributes, but don't double-insert if already present.
    let data = "";
    for (const [k, v] of Object.entries(dataAttrs)) {
      const attrName = `data-${k}`;
      const hasAttr = new RegExp(`\\s${attrName}\\s*=`, "i").test(attrs);
      if (!hasAttr) data += ` ${attrName}="${escapeXml(v)}"`;
    }

    const openTag = `<svg${attrs}${data}>`;

    // Insert meta right after <svg ...>
    const metaBlock =
      `\n  <metadata id="eyocode-metadata" data-format="application/json">${escapeXml(metaJson)}</metadata>` +
      `\n  <desc id="eyocode-desc">${escapeXml(
        `EYOCODE ${meta.eyocodeId ?? ""} (${meta.geometry ?? ""})`
      )}</desc>\n`;

    return openTag + metaBlock;
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;

    // Validate ID format, but keep original string for rendering.
    const parsed = parseEyocodeId(id);
    if (!parsed.ok) {
      return new NextResponse(`Bad ID: ${parsed.error}`, { status: 400 });
    }

    const eyocodeId = id;
    const url = new URL(req.url);

    const size = numParam(url, "size", 768);
    const background = strParam(url, "bg", "none");
    const black = strParam(url, "black", "#000000");

    // Clamp to ACTIVE geometries only (prevents legacy "ring" from ever being used here)
    if (!Number.isInteger(size) || size<128 || size>4096 ||
      ![background,black].every(c=>/^(none|black|white|#[a-f0-9]{6})$/i.test(c)))
      return new NextResponse("Invalid render options",{status:400})
    const geometry = geometryParam(url);

    // Tag10 geometry indicator for preview verification
    const u10 = tag10U10ForGeometry(geometry);

    const g = getGeometryV1(geometry);

    const out = g.render({
      eyocodeId,
      size,
      background,
      black,
      tag10: {
        enabled: true,
        bitsU10: u10,
      },
    });

    // --- inject metadata into the rendered SVG ---
    // include origin so metadata can contain a full resolver URL
    const origin = process.env.EYOCODE_ORIGIN || url.origin;
    const generatedAt = new Date().toISOString();

    const meta = {
      spec: "eyocode-binary-v1",
      eyocodeId,
      geometry,
      size,
      bg: background,
      black,
      tag10: { enabled: true, bitsU10: u10 },
      resolverUrl: resolverUrl(eyocodeId, origin),
      generatedAt,
    };

    const svgWithMeta = injectEyocodeSvgMeta(out.svg, meta, {
      "eyocode-spec": meta.spec,
      "eyocode-id": eyocodeId,
      "eyocode-geometry": geometry,
      "eyocode-size": String(size),
      "eyocode-bg": background,
      "eyocode-black": black,
      "eyocode-tag10-u10": String(u10),
      "eyocode-generated-at": generatedAt,
    });

    return new NextResponse(svgWithMeta, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'",
        "Cache-Control": "no-store",
      },
    });
  } catch (e: any) {
    return new NextResponse("Rendering failed", { status: 500 });
  }
}

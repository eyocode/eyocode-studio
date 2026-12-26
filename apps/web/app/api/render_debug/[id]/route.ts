// apps/web/app/api/render_debug/[id]/route.ts
import { NextResponse } from "next/server";

import { parseEyocodeId, type EyocodeId } from "../../../../../../packages/core/src/id/eyocode_id";
import { renderBinarySvgV1WithGeometry, type BinaryGeometryV1 } from "../../../../../../packages/core/src";

function clampInt(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n | 0));
}

function parseGeometry(s: string | null): BinaryGeometryV1 {
  const v = String(s ?? "").toLowerCase().trim();
  if (v === "rose") return "rose";
  if (v === "hypotrochoid") return "hypotrochoid";
  if (v === "fibonacci") return "fibonacci";
  if (v === "ring") return "ring";
  return "phyllotaxis";
}

function parseBoolDefaultOn(s: string | null): boolean {
  const v = String(s ?? "").toLowerCase().trim();
  if (v === "" || v === "1" || v === "true" || v === "yes" || v === "on") return true;
  if (v === "0" || v === "false" || v === "no" || v === "off") return false;
  return true;
}

function parseU10(s: string | null): number | undefined {
  if (s == null) return undefined;
  const v = String(s).trim();
  if (!v) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return clampInt(n, 0, 1023);
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if(process.env.NODE_ENV==="production") return new NextResponse(null,{status:404});
  const { id } = await ctx.params;
  const eyocode = decodeURIComponent(String(id ?? "")).trim();

  if (!eyocode) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });

  const p = parseEyocodeId(eyocode);
  if (!p.ok) return NextResponse.json({ ok: false, error: `Invalid id: ${p.error}` }, { status: 400 });

  const url = new URL(req.url);
  const geometry = parseGeometry(url.searchParams.get("geometry"));
  const size = clampInt(Number(url.searchParams.get("size") ?? "768"), 128, 2048);

  const tag10Enabled = parseBoolDefaultOn(url.searchParams.get("tag10"));
  const u10 = parseU10(url.searchParams.get("u10"));

  const out = renderBinarySvgV1WithGeometry({
    size,
    eyocodeId: eyocode as EyocodeId,
    geometry,
    background: "transparent",
    black: "#000000",
    white: "#ffffff",
    tag10: tag10Enabled
      ? { enabled: true, ...(typeof u10 === "number" ? { bitsU10: u10 } : null) }
      : undefined,
  });

  return NextResponse.json(
    {
      ok: true,
      geometry: out.geometry,
      debug: out.debug ?? null, // should include debug.tag10 if injected
      // keep svg out of debug endpoint to avoid huge JSON
    },
    {
      status: 200,
      headers: { "cache-control": "no-store" },
    }
  );
}

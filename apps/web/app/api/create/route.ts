import { createLink } from "../../../lib/store";
function fail(error: string, status = 400) {
  return Response.json({ ok: false, error }, { status });
}

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Expected JSON", 415);
  if (Number(req.headers.get("content-length")) > 16384)
    return fail("Request too large", 413);
  const body = await req.json().catch(() => null);
  const raw = typeof body?.url === "string" ? body.url.trim() : "";
  const url = URL.parse(raw);
  if (
    !url ||
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.href.length > 4096
  )
    return fail(
      "Enter a full http:// or https:// link without credentials (up to 4096 characters).",
    );
  try {
    const eyocode = createLink(url.href);
    if (!eyocode) return fail("This link is disabled.", 403);
    return Response.json({
      ok: true,
      eyocode,
      canonicalUrl: url.href,
      resolverPath: "/r/" + eyocode,
    });
  } catch {
    return fail("Storage is unavailable. Please try again.", 503);
  }
}

// apps/web/app/r/[id]/route.ts
import { NextResponse } from "next/server";
import { storeGetUrlById } from "../../../lib/store";

function htmlPage(title: string, body: string) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
    <style>
      body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; padding: 40px; max-width: 720px; margin: 0 auto; }
      code { background: #f5f5f5; padding: 2px 6px; border-radius: 6px; }
    </style>
  </head>
  <body>
    <h1>${title}</h1>
    <p>${body}</p>
    <p><a href="/">Back to EYOCODE Binary</a></p>
  </body>
</html>`;
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const value = String(id ?? "").trim();

  if (!value) {
    return new NextResponse(htmlPage("Not Found", "Missing EYOCODE."), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  const url = storeGetUrlById(value);
  if (!url || !/^https?:\/\//i.test(url)) {
    return new NextResponse(htmlPage("Not Found", "No resolver entry found for this ID."), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  return NextResponse.redirect(url, { status: 302, headers: {"Cache-Control":"no-store"} });
}

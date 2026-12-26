import { ready } from "../../../lib/store";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    ready();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}

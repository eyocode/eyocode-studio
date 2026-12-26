// apps/web/app/actions/binary.ts
"use server";

import crypto from "node:crypto";
import { makeEyocodeId, parseEyocodeId, type EyocodeId } from "../../../../packages/core/src/id/eyocode_id";

export type CreateBinaryActionState =
  | { ok: true; eyocode: EyocodeId }
  | { ok: false; error: string };

export async function createBinaryAction(
  _prevState: CreateBinaryActionState | null,
  _formData: FormData
): Promise<CreateBinaryActionState> {
  try {
    const id = makeEyocodeId(crypto.randomBytes(8));
    const p = parseEyocodeId(id);
    if (!p.ok) return { ok: false, error: `Generated ID invalid: ${p.error}` };
    return { ok: true, eyocode: id };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Unexpected error." };
  }
}

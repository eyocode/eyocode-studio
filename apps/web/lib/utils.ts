// apps/web/lib/utils.ts
//
// Minimal shadcn-compatible utilities.
// Provides `cn()` used by components/ui/*
//
// If you already have a different utils file elsewhere, delete this and
// update imports accordingly.

import type { ClassValue } from "clsx";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

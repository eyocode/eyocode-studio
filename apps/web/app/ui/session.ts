import { createContext } from "react";
export const geometries = [
  "phyllotaxis",
  "rose",
  "hypotrochoid",
  "fibonacci",
] as const;
export type Geometry = (typeof geometries)[number];
export type Entry = {
  geometry: Geometry;
  eyocode: string;
  canonicalUrl: string;
};
export const key = "eyocode_saved_v1";
export function readSaved(): Entry[] {
  return JSON.parse(localStorage.getItem(key) || "[]").filter(
    (e: Entry) =>
      /^EYO1-[A-Z0-9]{16}$/.test(e.eyocode) &&
      geometries.includes(e.geometry) &&
      typeof e.canonicalUrl === "string",
  );
}
export const Studio = createContext<{
  current: Entry | null;
  setCurrent: (e: Entry | null) => void;
}>({ current: null, setCurrent: () => {} });

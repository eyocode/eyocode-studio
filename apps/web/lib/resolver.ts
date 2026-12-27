export function resolverUrl(id: string, origin: string) {
  const base = origin === "https://studio.eyocode.id" ? "https://eyocode.id" : origin;
  return base + "/r/" + encodeURIComponent(id);
}

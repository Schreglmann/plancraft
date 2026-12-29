import { palette, short } from "./core/registry";

export const paletteIds = Object.keys(palette).map((id) => `minecraft:${id}`);
const supported = new Set(paletteIds);
const key = "plancraft-palette-v1";
const recentLimit = 8;
export type PalettePrefs = { favorites: string[]; recent: string[] };

function ids(input: unknown, limit: number): string[] {
  if (!Array.isArray(input)) return [];
  return [
    ...new Set(
      input.filter((id) => typeof id === "string" && supported.has(id)),
    ),
  ].slice(0, limit);
}

export function readPalettePrefs(): PalettePrefs {
  try {
    const raw = localStorage.getItem(key);
    if (raw && raw.length <= 16384) {
      const data = JSON.parse(raw);
      if (data && typeof data === "object")
        return {
          favorites: ids(data.favorites, paletteIds.length),
          recent: ids(data.recent, recentLimit),
        };
    }
  } catch {
    // Storage can be blocked; use an in-memory palette for this session.
  }
  return { favorites: [], recent: [] };
}

export function writePalettePrefs(value: PalettePrefs) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The preference is still usable in the current editor.
  }
}

export function rememberBrush(prefs: PalettePrefs, id: string): PalettePrefs {
  if (!supported.has(id) || prefs.recent[0] === id) return prefs;
  return {
    ...prefs,
    recent: [id, ...prefs.recent.filter((old) => old !== id)].slice(
      0,
      recentLimit,
    ),
  };
}

export function toggleFavorite(prefs: PalettePrefs, id: string): PalettePrefs {
  if (!supported.has(id)) return prefs;
  return {
    ...prefs,
    favorites: prefs.favorites.includes(id)
      ? prefs.favorites.filter((old) => old !== id)
      : [...prefs.favorites, id],
  };
}

export function matchesPalette(id: string, query: string) {
  return short(id).includes(query);
}

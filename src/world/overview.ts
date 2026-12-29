import { maps, tileAxis, worldLimit, type Tile } from "./tiles.ts";

export const overviewPixels = 500;
export type OverviewLod = 1 | 2 | 3;
export type OverviewTile = Tile & { lod: OverviewLod };
export function overviewLod(value: number): OverviewLod {
  if (value !== 1 && value !== 2 && value !== 3)
    throw Error("Unbekannte Kartenstufe");
  return value;
}
export function overviewSpan(lod: OverviewLod) {
  return overviewPixels * 5 ** (overviewLod(lod) - 1);
}
export const maxOverview = 2 * 1024 * 1024;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

export function overviewPath({ map, x, z, lod }: OverviewTile) {
  if (
    !maps.includes(map) ||
    Math.max(Math.abs(x), Math.abs(z)) > worldLimit / overviewSpan(lod)
  )
    throw Error("Kartenkachel außerhalb des Unterstützungsbereichs");
  return `/maps/${map}/tiles/${lod}/x${tileAxis(x)}/z${tileAxis(z)}.png`;
}

export function overviewTile(
  map: string,
  x: number,
  z: number,
  lod: OverviewLod = 1,
): OverviewTile {
  if (
    ![x, z].every(Number.isSafeInteger) ||
    Math.max(Math.abs(x), Math.abs(z)) > worldLimit
  )
    throw Error("Ganzzahlige X/Z-Koordinaten erforderlich");
  const span = overviewSpan(lod);
  return { map, x: Math.floor(x / span), z: Math.floor(z / span), lod };
}

export function overviewPoint(tile: OverviewTile, u: number, v: number) {
  const span = overviewSpan(tile.lod);
  const offset = (n: number) => Math.min(span - 1, Math.floor(n * span));
  if (![u, v].every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
    throw Error("Koordinaten außerhalb der Kartenkachel");
  const x = tile.x * span + offset(u),
    z = tile.z * span + offset(v);
  overviewTile(tile.map, x, z, tile.lod);
  return { x, z };
}

export function validateOverview(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (
    data.length < 33 ||
    data.length > maxOverview ||
    !pngSignature.every((b, i) => data[i] === b) ||
    view.getUint32(8) !== 13 ||
    view.getUint32(12) !== 0x49484452 ||
    view.getUint32(16) !== overviewPixels + 1 ||
    view.getUint32(20) !== (overviewPixels + 1) * 2
  )
    throw Error("Nicht unterstütztes BlueMap-Vorschaubild");
}

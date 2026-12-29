import { maps, tileAxis, worldLimit, type Tile } from "./tiles.ts";

export const overviewSpan = 500;
export const maxOverview = 2 * 1024 * 1024;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

export function overviewPath({ map, x, z }: Tile) {
  if (
    !maps.includes(map) ||
    Math.max(Math.abs(x), Math.abs(z)) > worldLimit / overviewSpan
  )
    throw Error("Kartenkachel außerhalb des Unterstützungsbereichs");
  return `/maps/${map}/tiles/1/x${tileAxis(x)}/z${tileAxis(z)}.png`;
}

export function overviewTile(map: string, x: number, z: number): Tile {
  if (
    ![x, z].every(Number.isSafeInteger) ||
    Math.max(Math.abs(x), Math.abs(z)) > worldLimit
  )
    throw Error("Ganzzahlige X/Z-Koordinaten erforderlich");
  return {
    map,
    x: Math.floor(x / overviewSpan),
    z: Math.floor(z / overviewSpan),
  };
}

export function overviewPoint(tile: Tile, u: number, v: number) {
  const offset = (n: number) =>
    Math.min(overviewSpan - 1, Math.floor(n * overviewSpan));
  if (![u, v].every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
    throw Error("Koordinaten außerhalb der Kartenkachel");
  const x = tile.x * overviewSpan + offset(u),
    z = tile.z * overviewSpan + offset(v);
  overviewTile(tile.map, x, z);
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
    view.getUint32(16) !== overviewSpan + 1 ||
    view.getUint32(20) !== (overviewSpan + 1) * 2
  )
    throw Error("Nicht unterstütztes BlueMap-Vorschaubild");
}

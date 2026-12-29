import { expect, test } from "vitest";
import { defaultPixels } from "./defaultPixels";
import { grassGeometry } from "./logFaces";

const pixel = (tile: Uint8ClampedArray, x: number, y: number) => [
  ...tile.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 4),
];
const colors = (tile: Uint8ClampedArray) =>
  new Set(
    Array.from({ length: 256 }, (_, i) =>
      pixel(tile, i % 16, i >> 4).join(","),
    ),
  );
const sum = (p: number[]) => p[0] + p[1] + p[2];

test("built-in tiles are deterministic 16px textures with material-specific contrast", () => {
  const names = [
    "stone",
    "cobblestone",
    "bricks",
    "deepslate_tiles",
    "oak_planks",
    "spruce_planks",
    "oak_leaves",
  ];
  const tiles = names.map((name) => defaultPixels(`minecraft:${name}`));
  expect(new Set(tiles.map((tile) => tile.join(","))).size).toBe(names.length);
  for (const [i, tile] of tiles.entries()) {
    expect(tile.length).toBe(16 * 16 * 4);
    expect(colors(tile).size).toBeGreaterThan(8);
    expect(defaultPixels(`minecraft:${names[i]}`)).toEqual(tile);
  }
  const oak = tiles[4];
  expect(sum(pixel(oak, 10, 4))).toBeLessThan(sum(pixel(oak, 10, 5)));
  const unknown = pixel(defaultPixels("mod:oak_planks"), 7, 7);
  expect(unknown[2]).toBeGreaterThan(unknown[1] + 35);
});

test("grass has a green top, green-fringed dirt sides and a dirt base", () => {
  const top = defaultPixels("minecraft:grass_block|top");
  const side = defaultPixels("minecraft:grass_block");
  const base = defaultPixels("minecraft:dirt");
  expect(pixel(top, 6, 12)[1]).toBeGreaterThan(pixel(top, 6, 12)[0]);
  expect(pixel(side, 6, 0)[1]).toBeGreaterThan(pixel(side, 6, 0)[0]);
  expect(pixel(side, 6, 12)).toEqual(pixel(base, 6, 12));
  expect(pixel(base, 6, 12)[0]).toBeGreaterThan(pixel(base, 6, 12)[1]);
  const geo = grassGeometry();
  const uv = geo.getAttribute("uv"),
    normal = geo.getAttribute("normal");
  for (let i = 0; i < uv.count; i++) {
    const y = normal.getY(i);
    expect(Math.floor(uv.getX(i) * 3)).toBe(y > 0 ? 1 : y < 0 ? 2 : 0);
  }
  geo.dispose();
});

test("log rings and door panels differ from their matching side or lower tile", () => {
  const bark = defaultPixels("minecraft:spruce_log");
  const ring = defaultPixels("minecraft:spruce_log|end");
  expect(ring).not.toEqual(bark);
  expect(sum(pixel(ring, 8, 8))).toBeGreaterThan(sum(pixel(bark, 8, 8)));
  const upper = defaultPixels("minecraft:oak_door|upper");
  const lower = defaultPixels("minecraft:oak_door|lower");
  expect(pixel(upper, 4, 6)[3]).toBe(0);
  expect(pixel(lower, 4, 6)[3]).toBe(255);
});

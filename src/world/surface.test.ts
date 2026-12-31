import { expect, it } from "vitest";
import { decodeTile } from "./tiles";
import * as surface from "./surface";
import { terrainMaterials } from "./decorations";

it("defaults all sites to all visible and preserves explicit filter choices", () => {
  expect(surface.hiddenTerrainCategories({})).toEqual([]);
  expect(
    surface.hiddenTerrainCategories({ hiddenCategories: ["plants"] }),
  ).toEqual(["plants"]);
});
it("filters plant, light, and tree categories independently", () => {
  const triangle = (x: number) => [x, 70, 0, x, 70, 1, x + 1, 70, 0];
  const tile = {
    positions: Float32Array.from([
      ...triangle(0),
      ...triangle(2),
      ...triangle(4),
      ...triangle(6),
    ]),
    groups: [
      { material: 0, start: 0, count: 3 },
      { material: 1, start: 3, count: 3 },
      { material: 2, start: 6, count: 3 },
      { material: 3, start: 9, count: 3 },
    ],
  };
  const materials = ["plant", "light", "leaves", "stone"] as const;
  const visible = surface.surfaceBatches(tile, materials, false, []);
  expect(
    [...visible.values()].reduce((n, batch) => n + batch.positions.length, 0),
  ).toBe(36);
  expect([
    ...surface.surfaceBatches(tile, materials, false, ["plants"]).keys(),
  ]).toEqual(["wood", "leaves", "stone"]);
  expect([
    ...surface.surfaceBatches(tile, materials, false, ["lights"]).keys(),
  ]).toEqual(["leaves", "stone"]);
  expect([
    ...surface.surfaceBatches(tile, materials, false, ["trees"]).keys(),
  ]).toEqual(["leaves", "wood", "stone"]);
});
it("retains the BlueMap per-vertex skylight attribute", () => {
  const data = new Uint8Array(72);
  data.set([1, 2, 3]);
  data.set(new TextEncoder().encode("position"), 8);
  data[17] = 33;
  data.set(new TextEncoder().encode("sunlight"), 56);
  data[65] = 3;
  data.set([15, 0, 7], 68);
  expect(decodeTile(data.buffer)).toHaveProperty(
    "sunlight",
    Uint8Array.of(15, 0, 7),
  );
});

it("renders the sunny ground instead of cave triangles and canopy, keeping unmarked timber", () => {
  const triangle = (y: number, x = 0) => [x, y, 0, x, y, 1, x + 1, y, 0];
  const positions = Float32Array.from([
    ...[70, 32, 75, 74, 73].flatMap((y) => triangle(y)),
    ...triangle(73, 7),
  ]);
  const sunlight = Uint8Array.from([
    15, 15, 14, 0, 2, 1, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15,
  ]);
  const materials = terrainMaterials(
    ["grass_block_top", "stone", "oak_leaves", "soul_torch", "oak_log"].map(
      (resource) => ({ resourcePath: `minecraft:block/${resource}` }),
    ),
  );
  const tile = {
    positions,
    sunlight,
    groups: materials.map((_, material) => ({
      material,
      start: material * 3,
      count: material === 4 ? 6 : 3,
    })),
  };
  const batches = surface.surfaceBatches(tile, materials, true, [
    "plants",
    "lights",
    "trees",
  ]);
  expect([...batches.keys()]).toEqual(["grass", "wood"]);
  expect([...batches.get("grass")!.positions]).toEqual(triangle(70));
  expect([...batches.get("grass")!.uv]).toEqual([0, 0, 0, 1, 1, 0]);
  expect([...batches.get("wood")!.positions]).toEqual(triangle(73, 7));
  expect([
    ...surface.surfaceBatches(tile, materials, false, []).keys(),
  ]).toEqual(["grass", "stone", "leaves", "wood"]);
});

it("keeps exact per-face textures and native UVs when batching terrain", () => {
  const tile = {
    positions: Float32Array.of(
      0,
      70,
      0,
      0,
      70,
      1,
      1,
      70,
      0,
      1,
      70,
      0,
      1,
      70,
      1,
      2,
      70,
      0,
    ),
    uv: Float32Array.of(0.25, 1, 0, 0.125, 0.5, 1, 1, 0.5, 1, 0, 0.5, 0),
    groups: [
      { material: 0, start: 0, count: 3 },
      { material: 1, start: 3, count: 3 },
    ],
  };
  const batches = surface.surfaceBatches(
    tile,
    ["stone", "stone"],
    false,
    [],
    ["minecraft:cobblestone", "minecraft:andesite"],
  );
  expect([...batches.keys()]).toEqual([
    "minecraft:cobblestone",
    "minecraft:andesite",
  ]);
  expect([...batches.get("minecraft:andesite")!.uv]).toEqual([
    1, 0.5, 1, 1, 0.5, 1,
  ]);
});

it("keeps exposed water despite zero BlueMap skylight, but not water under rock", () => {
  const positions = Float32Array.of(
    0,
    62,
    0,
    0,
    62,
    1,
    1,
    62,
    0,
    2,
    20,
    0,
    2,
    20,
    1,
    3,
    20,
    0,
    2,
    70,
    0,
    2,
    70,
    1,
    3,
    70,
    0,
  );
  const groups = [
    { material: 0, start: 0, count: 6 },
    { material: 1, start: 6, count: 3 },
  ];
  const sunlight = Uint8Array.of(0, 0, 0, 0, 0, 0, 15, 15, 15);
  const batches = surface.surfaceBatches(
    { positions, groups, sunlight },
    ["water", "stone"],
    true,
    [],
  );
  expect([...batches.get("water")!.positions]).toEqual([
    ...positions.slice(0, 9),
  ]);
});

it("deduplicates coplanar PRBM faces across material groups", () => {
  const positions = Float32Array.of(
    2,
    70,
    2,
    10,
    70,
    2,
    2,
    70,
    10,
    2,
    70,
    2,
    2,
    70,
    10,
    10,
    70,
    2,
  );
  const batches = surface.surfaceBatches(
    {
      positions,
      groups: [
        { material: 0, start: 0, count: 3 },
        { material: 1, start: 3, count: 3 },
      ],
    },
    ["grass", "stone"],
    true,
    [],
  );
  expect(
    [...batches.values()].reduce(
      (sum, batch) => sum + batch.positions.length,
      0,
    ),
  ).toBe(9);
});

it("keeps the upper surface and omits covered cave triangles without skylight data", () => {
  const positions = Float32Array.of(
    0,
    20,
    0,
    0,
    20,
    1,
    1,
    20,
    0,
    0,
    70,
    0,
    0,
    70,
    1,
    1,
    70,
    0,
  );
  expect([
    ...surface.surfaceBatches({ positions }, [], true, []).get("stone")!
      .positions,
  ]).toEqual([...positions.slice(9)]);
  expect([
    ...surface
      .surfaceBatches({ positions }, [], false, ["plants", "lights", "trees"])
      .get("stone")!.positions,
  ]).toEqual([...positions]);
});

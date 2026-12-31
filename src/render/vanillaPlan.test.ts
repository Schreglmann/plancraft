import { expect, test } from "vitest";
import {
  decodeModelCatalogue,
  vanillaPlanSource,
  vanillaPlanStates,
} from "./vanillaPlan";

const blockstates = [
  [
    "minecraft:furnace",
    JSON.stringify({
      variants: { "facing=east": { model: "minecraft:block/furnace", y: 90 } },
    }),
  ],
];
const models = [
  [
    "minecraft:block/furnace",
    JSON.stringify({
      textures: {
        front: "minecraft:block/furnace_front",
        side: "minecraft:block/furnace_side",
      },
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 16, 16],
          faces: { north: { texture: "#front" }, south: { texture: "#side" } },
        },
      ],
    }),
  ],
];
test("prepares independent original face textures for the planned furnace state", () => {
  const catalogue = decodeModelCatalogue(
    JSON.stringify({ version: 1, blockstates, models }),
  );
  const source = vanillaPlanSource(catalogue);
  const result = source({
    x: 0,
    y: 0,
    z: 0,
    id: "minecraft:furnace",
    states: { facing: "east" },
  });
  expect(result.parts[0].model.y).toBe(90);
  expect(result.parts[0].model.elements[0].faces.north?.texture).toBe(
    "minecraft:block/furnace_front",
  );
  expect(result.parts[0].model.elements[0].faces.south?.texture).toBe(
    "minecraft:block/furnace_side",
  );
});

test("infers a missing wall connection but preserves provided block states", () => {
  const b = {
    x: 0,
    y: 0,
    z: 0,
    id: "minecraft:andesite_wall",
    states: { west: "tall" },
  };
  const block = { ...b, x: 1, id: "minecraft:stone", states: {} };
  expect(vanillaPlanStates(b, new Map([["1,0,0", block]]))).toMatchObject({
    east: "low",
    west: "tall",
    north: "none",
    up: "true",
  });
});

test("rejects malformed or duplicate registry entries", () => {
  expect(() =>
    decodeModelCatalogue(
      JSON.stringify({
        version: 1,
        blockstates: [...blockstates, ...blockstates],
        models,
      }),
    ),
  ).toThrow();
  expect(() =>
    decodeModelCatalogue(
      JSON.stringify({
        version: 1,
        blockstates,
        models: [["minecraft:block/../test", "{}"]],
      }),
    ),
  ).toThrow();
});

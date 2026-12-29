import { expect, test } from "vitest";
import { parseLocalModel } from "./localModels";

const faces = Object.fromEntries(
  ["down", "up", "north", "south", "west", "east"].map((face) => [
    face,
    { texture: "#all" },
  ]),
);
const model = {
  textures: { all: "minecraft:block/stone" },
  elements: [{ from: [0, 0, 0], to: [16, 8, 16], faces }],
};
const bytes = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).buffer;

test("converts bounded same-material elements from voxel coordinates to instance boxes", () => {
  expect(parseLocalModel("minecraft:stone", bytes(model))).toEqual([
    [1, 0.5, 1, 0, -0.25, 0],
  ]);
});

test.each(["block/cube_all", "minecraft:block/cube_all"])(
  "renders the vanilla shorthand %s without loading a parent file",
  (parent) => {
    expect(
      parseLocalModel(
        "minecraft:stone",
        bytes({ parent, textures: model.textures }),
      ),
    ).toEqual([[1, 1, 1, 0, 0, 0]]);
  },
);

test.each([
  { ...model, parent: "minecraft:block/cube_all" },
  { parent: "custom:block/cube_all", textures: model.textures },
  {
    parent: "minecraft:block/cube_all",
    textures: { all: "https://example.invalid/stone.png" },
  },
  {
    parent: "minecraft:block/cube_all",
    textures: { all: "block/cobblestone" },
  },
  { parent: "minecraft:block/cube_all", textures: { all: "#other" } },
  { ...model, textures: { all: "https://example.invalid/texture.png" } },
  { ...model, elements: [{ ...model.elements[0], from: [-1, 0, 0] }] },
  { ...model, elements: [{ ...model.elements[0], to: [16, 0, 16] }] },
  {
    ...model,
    elements: [{ ...model.elements[0], rotation: { axis: "y", angle: 45 } }],
  },
  {
    ...model,
    elements: [
      {
        ...model.elements[0],
        faces: { ...faces, north: { texture: "#all", uv: [0, 0, 16, 16] } },
      },
    ],
  },
  { ...model, elements: Array(9).fill(model.elements[0]) },
])(
  "falls back for geometry or references outside the supported subset",
  (value) => {
    expect(parseLocalModel("minecraft:stone", bytes(value))).toBeUndefined();
  },
);

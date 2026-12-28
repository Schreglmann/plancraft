import { expect, it } from "vitest";
import { convert } from "./convert";
const base = {
  Width: 2,
  Height: 1,
  Length: 1,
  Offset: Int32Array.of(-2, 3, 7),
  DataVersion: 3465,
};
const Palette = { "minecraft:air": 0, "minecraft:oak_log[axis=x]": 129 };
const Data = Uint8Array.of(129, 1, 0);
it("preserves offsets, block states and entity payload across Sponge v2/v3", () => {
  const entity = {
    Pos: Int32Array.of(0, 0, 0),
    Id: "custom:entity",
    Data: { v: 123n },
  };
  const v3 = convert({
    Schematic: {
      ...base,
      Version: 3,
      Blocks: { Data, Palette, BlockEntities: [entity] },
    },
  });
  const v2 = convert({ ...base, Version: 2, BlockData: Data, Palette });
  expect(v3.plan).toEqual(v2.plan);
  expect(v3.plan.size).toBe(1);
  expect(v3.plan.get("-2,3,7")).toMatchObject({
    id: "minecraft:oak_log",
    states: { axis: "x" },
  });
  expect(v3.regions[0].blockEntities).toEqual([entity]);
  expect(v3.dataVersion).toBe(3465);
  for (const a of [[128], [1, 1], [0, 0, 0], [128, 128, 128, 128, 128, 0]])
    expect(() =>
      convert({ ...base, Version: 2, Palette, BlockData: Uint8Array.from(a) }),
    ).toThrow();
  expect(() =>
    convert({
      ...base,
      Version: 2,
      Width: 32767,
      Length: 32767,
      Palette,
      BlockData: Data,
    }),
  ).toThrow();
});

it("unpacks litematic words crossing bit 63 and anchors negative dimensions at their minimum", () => {
  const zero = { x: 0, y: 0, z: 0 };
  const r = {
    Size: { x: -22, y: 1, z: 1 },
    Position: { ...zero, x: 19 },
    BlockStatePalette: [
      { Name: "minecraft:air" },
      ...["a", "b", "c", "d", "e"].map((n) => ({ Name: "mod:" + n })),
    ],
    BlockStates: BigInt64Array.of(1n << 63n, 2n),
  };
  const d = {
    Version: 6,
    MinecraftDataVersion: 3465,
    Regions: { west: r, east: { ...r, Position: { ...zero, x: 50 } } },
  };
  const bp = convert(d);
  expect(bp.plan.size).toBe(2);
  expect(bp.plan.get("19,0,0")?.id).toBe("mod:e");
  expect(bp.unknown).toEqual(["mod:e"]);
  expect(() =>
    convert({
      ...d,
      Regions: { west: { ...r, BlockStates: BigInt64Array.of(0n) } },
    }),
  ).toThrow();
});

it("maps matching schem and litematic states to identical placements", () => {
  const a = convert({ ...base, Version: 2, BlockData: Data, Palette });
  const b = convert({
    Version: 5,
    MinecraftDataVersion: 3465,
    Regions: {
      single: {
        Position: { x: -2, y: 3, z: 7 },
        Size: { x: 2, y: 1, z: 1 },
        BlockStatePalette: [
          { Name: "minecraft:air" },
          { Name: "minecraft:oak_log", Properties: { axis: "x" } },
        ],
        BlockStates: BigInt64Array.of(1n),
      },
    },
  });
  expect(a.plan).toEqual(b.plan);
});

import { it, expect } from "vitest";
import {
  materials,
  stacks,
  stamp,
  toggle,
  packing,
  packKey,
} from "./materials";
import type { Block } from "./plan";
it("counts inventory parts rather than occupied cells and tracks exact states", () => {
  let x = 0;
  const b = (name: string, states: Block["states"] = {}): Block => ({
    id: "minecraft:" + name,
    x: x++,
    y: 1,
    z: 0,
    states,
  });
  const door = b("oak_door", { half: "lower" }),
    slab = b("oak_slab", { type: "double" }),
    water = b("water", { level: "0" });
  const all = [
    door,
    b("oak_door", { half: "upper" }),
    slab,
    water,
    b("water", { level: "2" }),
    b("red_bed", { part: "head" }),
    b("red_bed", { part: "foot" }),
    b("oak_slab", { waterlogged: "true" }),
  ];
  const done = toggle(new Set(), [slab]);
  expect(done.has(stamp({ ...slab, states: { type: "bottom" } }))).toBe(false);
  const items = materials(all, done);
  expect(items.get("minecraft:oak_door")?.total).toBe(1);
  expect(items.get("minecraft:red_bed")).toMatchObject({ total: 1, size: 1 });
  expect(items.get("minecraft:water_bucket")).toMatchObject({
    total: 2,
    size: 1,
  });
  expect(items.get("minecraft:oak_slab")).toMatchObject({
    total: 3,
    built: 2,
    size: 64,
  });
  expect(stacks(135, 64)).toBe("2 × 64 + 7");
  expect(toggle(done, [slab]).size).toBe(0);
});

it("does not request a piston head as an inventory item", () => {
  const items = materials(
    ["sticky_piston", "piston_head", "redstone_wire"].map((n, x) => ({
      id: "minecraft:" + n,
      x,
      y: 0,
      z: 0,
      states: {},
    })),
    new Set(),
  );
  expect([...items.keys()]).toEqual([
    "minecraft:sticky_piston",
    "minecraft:redstone",
  ]);
});

it("plans shulker capacity by remaining stacks per item and excludes nesting", () => {
  const blocks: Block[] = [
    ...Array.from({ length: 28 }, (_, x) => ({
      id: "minecraft:water",
      x,
      y: 0,
      z: 0,
      states: {},
    })),
    { id: "minecraft:blue_shulker_box", x: 28, y: 0, z: 0, states: {} },
    { id: "minecraft:oak_slab", x: 29, y: 0, z: 0, states: { type: "double" } },
  ];
  const built = new Set([stamp(blocks[0])]);
  const packed = new Set([packKey(blocks[1], "minecraft:water_bucket")]);
  const items = materials(blocks, built, packed);
  expect(items.get("minecraft:blue_shulker_box")?.size).toBe(1);
  expect(packing(items)).toEqual({ slots: 27, boxes: 1, separate: 1 });
  expect(packing(materials(blocks, built))).toEqual({
    slots: 28,
    boxes: 2,
    separate: 1,
  });
  expect(packing(materials(blocks, toggle(new Set(), blocks)))).toEqual({
    slots: 0,
    boxes: 0,
    separate: 0,
  });
});
it("uses Java 26.4.1 inventory defaults for banners, empty and filled buckets, and other items", () => {
  const sample = [
    ["minecraft:white_banner", 16],
    ["minecraft:oak_hanging_sign", 16],
    ["minecraft:written_book", 16],
    ["minecraft:bucket", 16],
    ["minecraft:powder_snow_bucket", 1],
    ["minecraft:axolotl_bucket", 1],
    ["minecraft:barrel", 64],
    ["minecraft:decorated_pot", 64],
    ["example:red_bed", 64],
    ["example:oak_sign", 64],
  ] as const;
  const blocks = sample.map(([id], x) => ({ id, x, y: 1, z: 0, states: {} }));
  const list = materials(blocks, new Set());
  expect([...list].map(([id, item]) => [id, item.size])).toEqual(sample);
  expect(
    packing(
      materials(
        Array.from({ length: 17 }, (_, x) => ({ ...blocks[0], x })),
        new Set(),
      ),
    ).slots,
  ).toBe(2);
});

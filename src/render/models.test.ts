import { it, expect } from "vitest";
import { parts, surfaceMaterialId } from "./models";
import { color } from "../core/registry";
import type { Plan } from "../core/plan";
const model = (
  id: string,
  states: Record<string, string> = {},
  plan: Plan = new Map(),
) => parts({ x: 0, y: 0, z: 0, id: "minecraft:" + id, states }, plan);
it("respects horizontal facing, hinge and top half on door and trapdoor panels", () => {
  expect(model("oak_door", { facing: "east" })[0][3]).toBeLessThan(0);
  expect(
    model("oak_door", { facing: "north", open: "true", hinge: "left" })[0][3],
  ).toBeLessThan(0);
  expect(
    model("oak_door", { facing: "north", open: "true", hinge: "right" })[0][3],
  ).toBeGreaterThan(0);
  expect(model("oak_trapdoor", { half: "top" })[0][4]).toBeGreaterThan(0);
  expect(
    model("oak_trapdoor", { open: "true", facing: "west" })[0][3],
  ).toBeGreaterThan(0);
});
it("uses explicit connections before neighbor guesses and handles tall walls", () => {
  const plan: Plan = new Map([
    ["1,0,0", { x: 1, y: 0, z: 0, id: "minecraft:stone", states: {} }],
  ]);
  expect(model("oak_fence", { east: "false" }, plan)).toHaveLength(1);
  expect(model("glass_pane", { east: "true", north: "true" })).toHaveLength(3);
  expect(
    model("cobblestone_wall", { up: "false", east: "tall", west: "low" })
      .map((b) => b[1])
      .sort(),
  ).toEqual([0.875, 1]);
});
it("renders supported flowers as petite crossed planes and torches as stems", () => {
  for (const id of ["poppy", "dandelion", "oxeye_daisy"]) {
    const boxes = model(id);
    expect(boxes).toHaveLength(2);
    expect(boxes.every(([w, h, d]) => h > 0.75 && w > 0.75 && d < 0.01)).toBe(true);
  }
  const torch = model("torch")[0];
  expect(torch[0]).toBeLessThan(0.2);
  expect(torch[1]).toBeGreaterThan(0.5);
  const wallTorch = model("torch", { facing: "east" })[0];
  expect(Math.abs(wallTorch[3])).toBeGreaterThan(0.2);
  for (const [id, source] of [
    ["wall_torch", "torch"],
    ["soul_wall_torch", "soul_torch"],
    ["redstone_wall_torch", "redstone_torch"],
    ["copper_wall_torch", "copper_torch"],
  ]) {
    expect(surfaceMaterialId(`minecraft:${id}`)).toBe(`minecraft:${source}`);
    const wall = model(id, { facing: "west" })[0];
    expect(wall[1]).toBeLessThan(0.7);
    expect(Math.abs(wall[3]) + Math.abs(wall[5])).toBeGreaterThan(0.2);
  }
  expect(surfaceMaterialId("mod:wall_torch")).toBe("mod:wall_torch");
  expect(
    parts({ x: 0, y: 0, z: 0, id: "mod:poppy", states: {} }, new Map()),
  ).toEqual([[1, 1, 1, 0, 0, 0]]);
});

it("uses partial shapes for stairs, storage and directional components", () => {
  const volume = (s: string) =>
    model("oak_stairs", { facing: "west", shape: s }).reduce(
      (a, [x, y, z]) => a + x * y * z,
      0,
    );
  expect(volume("inner_left")).toBe(0.875);
  expect(volume("outer_right")).toBe(0.625);
  expect(
    model("hopper", { facing: "west" }).some((b) => b[3] < 0 && b[4] < 0),
  ).toBe(true);
  expect(model("chest", { facing: "south" }).some((b) => b[5] > 0)).toBe(true);
  for (const id of [
    "hopper",
    "chest",
    "glass_pane",
    "oak_trapdoor",
    "oak_stairs",
    "cobblestone_wall",
  ])
    expect(color("minecraft:" + id)).not.toBe("#d072e8");
});

it("joins wall arms across the centre even without an upright", () => {
  const boxes = model("cobblestone_wall", {
    up: "false",
    east: "low",
    west: "low",
  });
  expect(boxes.every(([w, , , x]) => Math.abs(x) <= w / 2)).toBe(true);
  expect(model("cobblestone_wall", { up: "false" }).length).toBeGreaterThan(0);
});

it("represents directional redstone, tracks, pistons and fluid levels without invalid boxes", () => {
  expect(model("redstone_wire", { north: "up", south: "side" })).toHaveLength(
    4,
  );
  expect(model("repeater", { delay: "1" })).not.toEqual(
    model("repeater", { delay: "4" }),
  );
  expect(model("comparator", { mode: "subtract" })).not.toEqual(
    model("comparator", { mode: "compare" }),
  );
  expect(model("rail", { shape: "north_east" })).not.toEqual(
    model("rail", { shape: "north_south" }),
  );
  expect(
    model("rail", { shape: "ascending_east" }).some(
      (b) => b[3] > 0 && b[4] > 0,
    ),
  ).toBe(true);
  expect(model("water", { level: "7" })[0][1]).toBeLessThan(
    model("water", { level: "0" })[0][1],
  );
  for (const id of [
    "water",
    "lava",
    "rail",
    "redstone_wire",
    "repeater",
    "comparator",
    "piston",
    "sticky_piston",
    "observer",
    "piston_head",
  ]) {
    expect(color("minecraft:" + id)).not.toBe("#d072e8");
    for (const facing of ["north", "south", "west", "east", "up", "down"]) {
      const boxes = model(id, {
        facing,
        delay: "bad",
        level: "bad",
        extended: "true",
      });
      expect(boxes.length).toBeGreaterThan(0);
      for (const b of boxes)
        for (let i = 0; i < 3; i++) {
          expect(b[i]).toBeGreaterThan(0);
          expect(Math.abs(b[i + 3]) + b[i] / 2).toBeLessThanOrEqual(0.5);
        }
    }
  }
  expect(model("observer", { facing: "east" })).not.toEqual(
    model("observer", { facing: "down" }),
  );
});

it("supplies a water overlay for waterlogged cells only in 3D", async () => {
  const { layers } = await import("./models");
  const b = {
    x: 0,
    y: 0,
    z: 0,
    id: "minecraft:oak_slab",
    states: { waterlogged: "true" },
  };
  expect(layers(b, new Map(), false).map((l) => l.id)).toEqual([
    b.id,
    "minecraft:water",
  ]);
  expect(layers(b, new Map(), true).map((l) => l.id)).toEqual([b.id]);
});

it("selects shared material sources for vanilla stair and slab families only", () => {
  expect(surfaceMaterialId("minecraft:oak_stairs")).toBe(
    "minecraft:oak_planks",
  );
  expect(surfaceMaterialId("minecraft:brick_slab")).toBe("minecraft:bricks");
  expect(surfaceMaterialId("minecraft:stone_brick_stairs")).toBe(
    "minecraft:stone_bricks",
  );
  expect(surfaceMaterialId("mod:oak_stairs")).toBe("mod:oak_stairs");
  expect(surfaceMaterialId("minecraft:smooth_stone_slab")).toBe(
    "minecraft:smooth_stone_slab",
  );
  expect(surfaceMaterialId("minecraft:oak_fence")).toBe("minecraft:oak_planks");
  expect(surfaceMaterialId("minecraft:spruce_fence")).toBe(
    "minecraft:spruce_planks",
  );
  expect(surfaceMaterialId("minecraft:spruce_fence_gate")).toBe(
    "minecraft:spruce_planks",
  );
  expect(surfaceMaterialId("minecraft:water_cauldron")).toBe(
    "minecraft:cauldron",
  );
});

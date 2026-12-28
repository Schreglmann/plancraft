import { it, expect } from "vitest";
import { materials, stacks, stamp, toggle } from "./materials";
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

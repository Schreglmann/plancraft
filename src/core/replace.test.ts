import { it, expect } from "vitest";
import { key } from "./plan";
import { applyOps } from "./operations";
import { start, undo, redo, batch } from "./edit";
const source = "minecraft:oak_stairs",
  id = "minecraft:dark_oak_stairs";
const a = {
  x: -1,
  y: 0,
  z: 0,
  id: source,
  group: "Dach",
  states: { facing: "west", waterlogged: "true" },
};
const b = { ...a, x: 0, group: "Haus" },
  c = { ...a, x: 1 },
  d = { ...a, x: -2, id: "minecraft:stone" };
const plan = new Map([a, b, c, d].map((v) => [key(v), v]));
const op = {
  op: "replace_blocks",
  from: [-2, 0, 0],
  to: [0, 0, 0],
  onlyGroup: "Dach",
  source,
  id,
};
it("swaps a material only in matching cells of the selected group and bounds without changing states", () => {
  const next = applyOps(plan, [op]);
  expect(next.get(key(a))).toEqual({ ...a, id });
  for (const v of [b, c, d]) expect(next.get(key(v))).toBe(v);
  const h = batch(start(plan), next);
  expect(h.past[0]).toHaveLength(1);
  expect(undo(h).plan).toEqual(plan);
  expect(redo(undo(h)).plan).toEqual(next);
  expect(a.id).toBe(source);
});

it("rejects unsafe swaps, unexpected state overrides, empty scopes and excess block types atomically", () => {
  for (const change of [
    { source: id, id: source },
    { id: source },
    { id: "minecraft:stone" },
    { states: { facing: "south" } },
    { id: "minecraft:air" },
    { source: "minecraft:stone", id: "minecraft:bricks" },
    { onlyGroup: "unbekannt" },
    { from: [1, 0, 0] },
  ])
    expect(() => applyOps(plan, [{ ...op, ...change }])).toThrow();
  const full = new Map(plan);
  for (let x = 2; x < 512; x++) {
    const block = { ...a, x, id: `test:id_${x}` };
    full.set(key(block), block);
  }
  expect(() => applyOps(full, [op])).toThrow(/512/);
  expect(full.get(key(a))).toBe(a);
});

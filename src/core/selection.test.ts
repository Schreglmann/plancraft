import { expect, it } from "vitest";
import { applyOps } from "./operations";
import { start, undo, redo, batch } from "./edit";
const base = applyOps(new Map(), [
  {
    op: "place_block",
    id: "minecraft:oak_stairs",
    states: { facing: "north", shape: "outer_left" },
    at: [-1, 2, 4],
  },
  {
    op: "place_block",
    id: "minecraft:oak_log",
    states: { axis: "x" },
    at: [0, 2, 4],
  },
]);
const box = { from: [-1, 2, 4], to: [0, 2, 4] };
it("rotates a rectangular selection around its minimum, as one undoable edit", () => {
  const plan = applyOps(base, [{ ...box, op: "rotate_selection" }]);
  expect(plan.get("-1,2,4")?.states).toEqual({
    facing: "east",
    shape: "outer_left",
  });
  expect(plan.get("-1,2,5")?.states.axis).toBe("z");
  const h = batch(start(base), plan);
  expect(undo(h).plan).toEqual(base);
  expect(redo(undo(h)).plan).toEqual(plan);
});
it("mirrors handedness, rail turns, connection keys and sign rotations", () => {
  const result = applyOps(base, [
    { ...box, op: "mirror_selection", axis: "x" },
  ]);
  expect(result.get("0,2,4")?.states).toEqual({
    facing: "north",
    shape: "outer_right",
  });
  const p = applyOps(new Map(), [
    {
      op: "place_block",
      at: [0, 2, 4],
      id: "minecraft:rail",
      states: {
        shape: "south_east",
        east: "true",
        rotation: "4",
        hinge: "left",
      },
    },
    { ...box, op: "mirror_selection", axis: "x" },
  ]);
  expect(p.get("-1,2,4")?.states).toEqual({
    shape: "south_west",
    west: "true",
    rotation: "12",
    hinge: "right",
  });
});
it("copies and moves with collision and coordinate guards, leaving the input unchanged", () => {
  const op = { ...box, op: "copy_selection", delta: [1, 0, 0] };
  expect(() => applyOps(base, [op])).toThrow(/belegt/);
  expect(applyOps(base, [{ ...op, delta: [0, 1, 0] }]).size).toBe(4);
  expect(applyOps(base, [{ ...op, op: "move_selection" }]).has("1,2,4")).toBe(
    true,
  );
  expect(() => applyOps(base, [{ ...op, delta: [-35000000, 0, 0] }])).toThrow();
  expect(base.size).toBe(2);
});

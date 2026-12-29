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

it("copies or groups only explicitly listed cells and leaves the gap untouched", () => {
  const middle = { op: "place_block", id: "minecraft:stone", at: [0, 3, 4] };
  const initial = applyOps(base, [
    middle,
    { op: "place_block", id: "minecraft:stone", at: [0, 4, 4] },
  ]);
  const cells = [
    [0, 2, 4],
    [0, 4, 4],
  ];
  const copied = applyOps(initial, [
    { op: "copy_selection", cells, delta: [0, 4, 0] },
  ]);
  expect(copied.size).toBe(6);
  expect(copied.has("0,7,4")).toBe(false);
  const grouped = applyOps(copied, [
    { op: "group_selection", cells, name: "Rahmen" },
  ]);
  expect(grouped.get("0,2,4")?.group).toBe("Rahmen");
  expect(grouped.get("0,3,4")?.group).toBeUndefined();
  expect(grouped.get("0,6,4")?.group).toBeUndefined();
});

it.each([
  [{ cells: [] }, /Einzelzellen erwartet/],
  [
    {
      cells: [
        [-1, 2, 4],
        [-1, 2, 4],
      ],
    },
    /doppelt/,
  ],
  [{ cells: [[0, 3, 4]] }, /unbesetzt/],
  [{ cells: [[-1, 2, 4]], onlyGroup: "Rahmen" }, /Entweder/],
  [{ cells: [[-1, 2, 4]], from: [-1, 2, 4], to: [0, 2, 4] }, /Entweder/],
  [
    { cells: Array.from({ length: 513 }, () => [-1, 2, 4]) },
    /512 Einzelzellen/,
  ],
  [{ cells: [[-1, 2, 4]], delta: [1, 0, 0] }, /belegt/],
])(
  "rejects invalid or colliding exact selections without touching the plan",
  (input, message) => {
    expect(() =>
      applyOps(base, [{ op: "copy_selection", delta: [0, 1, 0], ...input }]),
    ).toThrow(message);
    expect([...base.keys()]).toEqual(["-1,2,4", "0,2,4"]);
  },
);

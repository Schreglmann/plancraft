import { it, expect } from "vitest";
import { key } from "./plan";
import { start, edit, undo, redo, removeSelected } from "./edit";
it("applies sparse diffs including negatives, rejects occupied targets, and drops abandoned redo", () => {
  const at = { x: -3, y: 2, z: 5 },
    b = { ...at, id: "minecraft:oak_log", states: { axis: "x" } };
  const first = edit(start(new Map()), at, b);
  expect(edit(first, at, { ...b, id: "minecraft:stone" })).toBe(first);
  const gone = edit(first, at, null);
  expect(gone.plan.size).toBe(0);
  expect(undo(gone).plan.get(key(at))).toEqual(b);
  expect(redo(undo(gone)).plan.size).toBe(0);
  const branch = edit(undo(gone), { ...at, x: 0 }, b);
  expect(redo(branch)).toBe(branch);
  expect(branch.plan.get("0,2,5")?.x).toBe(0);
  expect(first.plan.size).toBe(1);
});

it("refuses a new block type when the project palette is full, without consuming redo", () => {
  const plan = new Map(
    Array.from({ length: 512 }, (_, x) => {
      const pos = { x, y: 0, z: 0 };
      return [key(pos), { ...pos, id: `test:block_${x}`, states: {} }];
    }),
  );
  const target = { x: 0, y: 1, z: 0 };
  const h = undo(edit(start(plan), target, { id: "test:block_0", states: {} }));
  expect(() => edit(h, target, { id: "minecraft:glass", states: {} })).toThrow(
    /512 Blocktypen/,
  );
  expect(h.plan).toEqual(plan);
  const success = redo(h);
  expect(success.plan.size).toBe(513);
  expect(success.plan.get(key(target))?.id).toBe("test:block_0");
});

it("keeps a full plan editable without letting it exceed 50000 placements", () => {
  const brush = { id: "minecraft:stone", states: {} };
  const h = start(
    new Map(
      Array.from({ length: 50000 }, (_, x) => {
        const pos = { x, y: 0, z: 0 };
        return [key(pos), { ...pos, ...brush }];
      }),
    ),
  );
  const at = { x: -1, y: 0, z: 0 };
  expect(() => edit(h, at, brush)).toThrow(/50000 Platzierungen/);
  const removed = edit(h, { ...at, x: 0 }, null);
  expect(edit(removed, at, brush).plan.size).toBe(50000);
  expect(undo(removed).plan).toEqual(h.plan);
});

it.each([35000001, -35000001, 0.5, Infinity])(
  "rejects coordinate %s before it reaches project storage",
  (x) => {
    const h = start(new Map());
    const brush = { id: "minecraft:stone", states: {} };
    expect(() => edit(h, { x, y: 0, z: 0 }, brush)).toThrow(/Koordinatenlimit/);
    expect(edit(h, { x: 35000000, y: 0, z: 0 }, brush).plan.size).toBe(1);
  },
);

it.each([
  { id: "minecraft:air", states: {} },
  { id: "invalid id", states: {} },
  { id: "minecraft:oak_log", states: { axis: "bad value" } },
  { id: "minecraft:oak_log", states: { axis: "a".repeat(508) } },
])("rejects a block spec that cannot be stored: %j", (brush) => {
  expect(() =>
    edit(
      start(new Map()),
      { x: 0, y: 0, z: 0 },
      brush as Pick<import("./plan").Block, "id" | "states">,
    ),
  ).toThrow(/Ungültiger Block/);
});

it("removes a disjoint set in one edit and preserves its full block state on undo", () => {
  const b = {
    x: 0,
    y: -3,
    z: 0,
    id: "minecraft:oak_log",
    states: { axis: "x" },
    group: "Roof",
  };
  const blocks = [b, { ...b, x: 10 }, { ...b, x: 20, states: { axis: "z" } }];
  const h = start(new Map(blocks.map((b) => [key(b), b])));
  expect(removeSelected(h, new Set(["8,8,8"]))).toBe(h);
  const changed = removeSelected(h, new Set([key(blocks[0]), key(blocks[2])]));
  expect([...changed.plan.values()]).toEqual([blocks[1]]);
  expect(undo(changed).plan).toEqual(h.plan);
  expect(redo(undo(changed)).plan).toEqual(changed.plan);
});

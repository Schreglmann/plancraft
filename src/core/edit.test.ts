import { it, expect } from "vitest";
import { key } from "./plan";
import { start, edit, undo, redo } from "./edit";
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

import { it, expect } from "vitest";
import { applyOps } from "./operations";
import { stamp } from "./materials";
import { batch, start, undo } from "./edit";
import { serialize, parseProject } from "../io/project";
const base = applyOps(new Map(), [
  { op: "fill_region", from: [-2, 0, 0], to: [2, 0, 0], id: "minecraft:stone" },
]);
const select = {
  op: "group_selection",
  from: [-1, 0, 0],
  to: [1, 0, 0],
  name: "Bogen",
};
it("groups specific placements without changing built stamps, supports undo and round trips", () => {
  const plan = applyOps(base, [select]);
  const before = base.get("0,0,0")!;
  expect(plan.get("0,0,0")?.group).toBe("Bogen");
  expect(plan.get("-2,0,0")?.group).toBeUndefined();
  expect(undo(batch(start(base), plan)).plan).toEqual(base);
  const d = parseProject(
    serialize({ plan, name: "Tor", done: new Set([stamp(before)]) }),
  );
  expect(d.plan).toEqual(plan);
  expect(d.done.has(stamp(d.plan.get("0,0,0")!))).toBe(true);
  const moved = applyOps(d.plan, [
    {
      op: "move_selection",
      from: [-2, 0, 0],
      to: [2, 0, 0],
      onlyGroup: "Bogen",
      delta: [0, 1, 0],
    },
  ]);
  expect(moved.get("0,1,0")?.group).toBe("Bogen");
  expect(moved.has("-2,0,0")).toBe(true);
  expect(applyOps(plan, [{ ...select, name: null }])).toEqual(base);
});
it("rejects malformed or ambiguous group names in operations and JSON", () => {
  for (const name of [" ", " x", "x".repeat(65), "\n", [], 23]) {
    expect(() => applyOps(base, [{ ...select, name }])).toThrow();
    const json = JSON.parse(
      serialize({ plan: base, name: "X", done: new Set() }),
    );
    json.blocks[0].group = name;
    expect(() => parseProject(JSON.stringify(json))).toThrow();
  }
});

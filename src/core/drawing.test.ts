import { it, expect } from "vitest";
import { applyOps } from "./operations";
import { batch, start, undo, redo } from "./edit";
const brush = { id: "minecraft:oak_log", states: { axis: "x" } };
const line = { ...brush, op: "draw_line", from: [-2, 2, 3], to: [2, 0, 1] };
it("draws the same 3D cells in either direction, including endpoints, negative ties and one point", () => {
  const drawn = applyOps(new Map(), [line]);
  expect([...drawn.keys()]).toEqual([
    "-2,2,3",
    "-1,2,3",
    "0,1,2",
    "1,1,2",
    "2,0,1",
  ]);
  expect(
    applyOps(new Map(), [{ ...line, from: line.to, to: line.from }]),
  ).toEqual(drawn);
  expect(applyOps(new Map(), [{ ...line, to: line.from }]).size).toBe(1);
  expect(drawn.get("0,1,2")).toMatchObject(brush);
  expect(
    applyOps(new Map(), [{ ...line, from: [-1, -1, -1], to: [0, 1, 0] }]).has(
      "0,0,0",
    ),
  ).toBe(true);
});
it("draws an inclusive rectangular border in all three planes, preserving interior", () => {
  for (const [to, center] of [
    [[0, 2, 4], "0,1,1"],
    [[2, 0, 4], "1,0,1"],
    [[2, 4, 0], "1,1,0"],
  ] as const) {
    const rect = { ...brush, op: "draw_rectangle", from: [0, 0, 0], to };
    const border = applyOps(new Map(), [rect]);
    expect(border.size).toBe(12);
    expect(border.has(center)).toBe(false);
    expect(applyOps(new Map(), [{ ...rect, op: "fill_region" }]).size).toBe(15);
  }
  for (const to of [
    [2, 2, 2],
    [0, 0, 2],
  ])
    expect(() =>
      applyOps(new Map(), [
        { ...brush, op: "draw_rectangle", from: [0, 0, 0], to },
      ]),
    ).toThrow(/Ebene/);
});
it("blocks collisions atomically, fits line cost to length not volume and supports a single undo", () => {
  const plan = applyOps(new Map(), [
    { ...brush, op: "place_block", at: line.to },
  ]);
  expect(() => applyOps(plan, [line])).toThrow(/belegt/);
  expect(plan.size).toBe(1);
  expect(() => applyOps(plan, [{ ...line, to: [35000000, 0, 1] }])).toThrow(
    /Volumen/,
  );
  const result = applyOps(plan, [{ ...line, to: [200, 200, 200] }]);
  expect(result.size).toBe(204);
  const history = batch(start(plan), result);
  expect(undo(history).plan).toEqual(plan);
  expect(redo(undo(history)).plan).toEqual(result);
});

it("does not create unexportable palettes or oversized plans when drawing", () => {
  const plan = applyOps(
    new Map(),
    Array.from({ length: 512 }, (_, i) => ({
      op: "place_block",
      id: `demo:item_${i}`,
      at: [i, 0, 9],
    })),
  );
  expect(() => applyOps(plan, [line])).toThrow(/512/);
  expect(() => applyOps(new Map(), [{ ...line, to: [50000, 0, 1] }])).toThrow(
    /50000/,
  );
});

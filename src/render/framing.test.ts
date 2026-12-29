import { expect, it } from "vitest";
import { frame, directions } from "./framing";
import { cabin, key } from "../core/plan";
it("preserves cabin framing on translation but sizes a sprawling plan from its current bounds", () => {
  const plan = cabin();
  expect(frame(plan, true).center).toEqual([0, 3.55, 1]);
  const shifted = new Map(
    [...plan.values()].map((b) => {
      const c = { ...b, x: b.x + 165, y: b.y - 60 };
      return [key(c), c];
    }),
  );
  expect(frame(shifted, true).center).toEqual([165, -56.45, 1]);
  const large = frame(new Map([...plan, ...shifted]), true);
  expect(large.scale).toBeGreaterThan(8);
  expect(large.center[0]).toBe(82.5);
  expect(frame(new Map(), false)).toMatchObject({
    scale: 1,
    center: [0, 0, 0],
  });
});
it("uses equal lengths along all axes for true isometric projection", () => {
  expect(directions.iso).toEqual([1, 1, 1]);
});

import { expect, it } from "vitest";
import { cabin, key, visible, bounds } from "./plan";
it("cuts the original cabin at integer heights without changing the model", () => {
  const plan = cabin(),
    all = [...plan.values()];
  expect(plan.size).toBeGreaterThan(300);
  expect(bounds(all).min.y).toBe(0);
  expect(plan.get(key({ x: 0, y: 1, z: 4 }))?.id).toBe("minecraft:oak_door");
  expect(visible(all, 2, "single")).toEqual(all.filter((b) => b.y === 2));
  expect(visible(all, 2, "below")).toEqual(all.filter((b) => b.y <= 2));
  expect(visible(all, 2, "all")).toEqual(all);
});

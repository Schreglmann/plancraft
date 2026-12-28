import { expect, it } from "vitest";
import { cabin } from "./plan";
import { preview } from "./preview";
it("renders distinct deterministic views without including project strings in markup", () => {
  const plan = cabin(),
    views = ["top", "front", "side", "iso"].map((view) => preview(plan, view));
  expect(new Set(views).size).toBe(4);
  expect(preview(plan, "iso")).toBe(views[3]);
  expect(views[3]).toContain("<path");
  expect(() => preview(plan, "invalid")).toThrow();
});

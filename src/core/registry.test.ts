import { expect, it } from "vitest";
import { color, label } from "./registry";
it("handles unregistered identifiers without inheriting JS object fields", () => {
  expect(color("minecraft:constructor")).toBe("#d072e8");
  expect(label("minecraft:__x__")).toBe("X");
});

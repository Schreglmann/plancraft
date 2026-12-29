import { expect, it } from "vitest";
import { estimateIngredients } from "./crafting";

it("combines intermediate and direct demand before rounding to full recipe batches", () => {
  const demand: [string, number][] = [
    ["minecraft:hopper", 1],
    ["minecraft:chest", 1],
    ["minecraft:oak_slab", 2],
    ["minecraft:oak_planks", 1],
    ["minecraft:stone_bricks", 5],
    ["minecraft:stone", 1],
    ["custom:unknown", 2],
    ["minecraft:glass", 0],
  ];
  const expected = [
    { id: "custom:unknown", count: 2, unresolved: 2 },
    { id: "minecraft:iron_ingot", count: 5, unresolved: 0 },
    { id: "minecraft:oak_log", count: 5, unresolved: 0 },
    { id: "minecraft:stone", count: 9, unresolved: 1 },
  ];
  expect(estimateIngredients(demand)).toEqual(expected);
  expect(estimateIngredients([...demand].reverse())).toEqual(expected);
});

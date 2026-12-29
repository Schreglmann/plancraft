export const recipeVersion = "26.4.1";

type Recipe = readonly [
  output: number,
  inputs: Readonly<Record<string, number>>,
];
// Selected crafting-table yields and ingredient counts, not a full recipe registry.
export const craftingRecipes: Readonly<Record<string, Recipe>> = {
  oak_planks: [4, { oak_log: 1 }],
  spruce_planks: [4, { spruce_log: 1 }],
  dark_oak_planks: [4, { dark_oak_log: 1 }],
  stick: [4, { oak_planks: 2 }],
  oak_slab: [6, { oak_planks: 3 }],
  spruce_slab: [6, { spruce_planks: 3 }],
  dark_oak_slab: [6, { dark_oak_planks: 3 }],
  oak_stairs: [4, { oak_planks: 6 }],
  dark_oak_stairs: [4, { dark_oak_planks: 6 }],
  oak_fence: [3, { oak_planks: 4, stick: 2 }],
  oak_door: [3, { oak_planks: 6 }],
  oak_trapdoor: [2, { oak_planks: 6 }],
  stone_bricks: [4, { stone: 4 }],
  deepslate_tile_stairs: [4, { deepslate_tiles: 6 }],
  bricks: [1, { brick: 4 }],
  glass_pane: [16, { glass: 6 }],
  chest: [1, { oak_planks: 8 }],
  hopper: [1, { chest: 1, iron_ingot: 5 }],
  lantern: [1, { torch: 1, iron_nugget: 8 }],
  iron_bars: [16, { iron_ingot: 6 }],
  torch: [4, { stick: 1, coal: 1 }],
  iron_nugget: [9, { iron_ingot: 1 }],
};

// Consumers before ingredients, so every shared ingredient is rounded only once.
function recipeOrder() {
  const visiting = new Set<string>(),
    visited = new Set<string>(),
    order: string[] = [];
  function visit(id: string) {
    if (!Object.hasOwn(craftingRecipes, id) || visited.has(id)) return;
    if (visiting.has(id)) throw Error(`Zyklisches Rezept: ${id}`);
    visiting.add(id);
    for (const input of Object.keys(craftingRecipes[id][1])) visit(input);
    visiting.delete(id);
    visited.add(id);
    order.push(id);
  }
  for (const id of Object.keys(craftingRecipes)) visit(id);
  return order.reverse();
}
const order = recipeOrder();

export function estimateIngredients(
  requested: Iterable<readonly [string, number]>,
) {
  const need = new Map<string, number>();
  const add = (id: string, n: number) => need.set(id, (need.get(id) ?? 0) + n);
  for (const [id, count] of requested) if (count > 0) add(id, count);
  const direct = new Map(need);
  for (const recipe of order) {
    const id = `minecraft:${recipe}`;
    const count = need.get(id);
    if (!count) continue;
    const [yieldCount, inputs] = craftingRecipes[recipe];
    const batches = Math.ceil(count / yieldCount);
    need.delete(id);
    for (const [input, amount] of Object.entries(inputs))
      add(`minecraft:${input}`, amount * batches);
  }
  return [...need]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, count]) => ({ id, count, unresolved: direct.get(id) ?? 0 }));
}

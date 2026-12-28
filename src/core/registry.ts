export const palette: Record<string, string> = {
  grass_block: "#87b854",
  spruce_log: "#765039",
  spruce_planks: "#ac7546",
  oak_planks: "#d99c57",
  dark_oak_planks: "#603824",
  dark_oak_stairs: "#623e29",
  dark_oak_slab: "#69422d",
  deepslate_tile_stairs: "#485567",
  stone_bricks: "#9b9b9c",
  cobblestone: "#888682",
  andesite: "#ada89f",
  white_terracotta: "#ffe2b8",
  oak_door: "#c48a47",
  spruce_leaves: "#326c50",
  oak_leaves: "#6b9b39",
  oak_fence: "#ca8e50",
  spruce_slab: "#a8784f",
  bricks: "#b86649",
  yellow_stained_glass: "#ffc455",
  lantern: "#ffac35",
  poppy: "#ff5440",
  dandelion: "#ffce39",
  glass: "#a2def5",
  stone: "#929398",
  oak_log: "#8a6743",
};
export const short = (id: string) => id.replace(/^minecraft:/, "");
export const label = (id: string) =>
  short(id)
    .split("_")
    .filter(Boolean)
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join(" ") || id;
export const color = (id: string) =>
  Object.hasOwn(palette, short(id)) ? palette[short(id)] : "#d072e8";

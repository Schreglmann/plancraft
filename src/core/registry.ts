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
  rail: "#b39362",
  powered_rail: "#e69b39",
  detector_rail: "#c5764a",
  activator_rail: "#bd6a50",
  redstone_wire: "#e53028",
  repeater: "#ed9885",
  comparator: "#c97068",
  piston: "#b79867",
  piston_head: "#c9a75b",
  sticky_piston: "#97b757",
  observer: "#686c74",
  water: "#3384e8",
  lava: "#fb6b13",
  chest: "#b16c26",
  trapped_chest: "#a96222",
  ender_chest: "#244546",
  hopper: "#57555a",
  iron_bars: "#a5adb0",
  glass_pane: "#a2def5",
  oak_stairs: "#d99c57",
  oak_trapdoor: "#bf944d",
  cobblestone_wall: "#888682",
  oak_log: "#8a6743",
};
export const short = (id: string) => id.replace(/^minecraft:/, "");
export const label = (id: string) =>
  (["redstone_wire", "redstone"].includes(short(id))
    ? "redstone_dust"
    : short(id)
  )
    .split("_")
    .filter(Boolean)
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join(" ") || id;
export const color = (id: string) =>
  Object.hasOwn(palette, short(id)) ? palette[short(id)] : "#d072e8";

// Only swap IDs whose state keys have the same meaning. No conversion by suffix.
const families = [
  {
    names: [
      "stone",
      "stone_bricks",
      "bricks",
      "andesite",
      "cobblestone",
      "white_terracotta",
      "oak_planks",
      "spruce_planks",
      "dark_oak_planks",
      "glass",
      "yellow_stained_glass",
    ],
    keys: [],
  },
  {
    names: ["oak_stairs", "dark_oak_stairs", "deepslate_tile_stairs"],
    keys: ["facing", "half", "shape", "waterlogged"],
  },
  { names: ["dark_oak_slab", "spruce_slab"], keys: ["type", "waterlogged"] },
  { names: ["spruce_log", "oak_log"], keys: ["axis"] },
  {
    names: ["spruce_leaves", "oak_leaves"],
    keys: ["distance", "persistent", "waterlogged"],
  },
].map(({ names, keys }) => ({
  ids: names.map((n) => "minecraft:" + n),
  keys: new Set<string>(keys),
}));
export function replacements(source: unknown) {
  const family = families.find(
    (f) => typeof source === "string" && f.ids.includes(source),
  );
  return family?.ids.filter((id) => id !== source) ?? [];
}
export function compatibleKeys(id: string, states: Record<string, string>) {
  const family = families.find((f) => f.ids.includes(id));
  return (
    family !== undefined && Object.keys(states).every((k) => family.keys.has(k))
  );
}

import {
  textureAssetPath,
  textureSlots,
  type TextureSlot,
} from "../render/textures.ts";
import { vanillaAssetKey as validAssetKey } from "../render/vanillaAssetWire.ts";
// BlueMap material groups index the per-map texture catalogue, not block IDs.
// Restrict this visual filter to known ground plants and small light sources.
const names = new Set([
  "allium",
  "azure_bluet",
  "blue_orchid",
  "closed_eyeblossom",
  "cornflower",
  "dandelion",
  "golden_dandelion",
  "lily_of_the_valley",
  "open_eyeblossom",
  "orange_tulip",
  "oxeye_daisy",
  "pink_tulip",
  "poppy",
  "red_tulip",
  "white_tulip",
  "wither_rose",
  "bush",
  "leaf_litter",
  "short_grass",
  "short_dry_grass",
  "tall_dry_grass",
  "fern",
  "large_fern_bottom",
  "large_fern_top",
  "tall_grass_bottom",
  "tall_grass_top",
  "lilac_bottom",
  "lilac_top",
  "peony_bottom",
  "peony_top",
  "rose_bush_bottom",
  "rose_bush_top",
  "sunflower_back",
  "sunflower_bottom",
  "sunflower_front",
  "sunflower_top",
  "pitcher_plant_bottom",
  "pitcher_plant_top",
  "torchflower",
  "torchflower_crop_stage0",
  "torchflower_crop_stage1",
  "dead_bush",
  "sugar_cane",
  "brown_mushroom",
  "red_mushroom",
  "crimson_fungus",
  "warped_fungus",
  "nether_sprouts",
  "crimson_roots",
  "warped_roots",
  "torch",
  "soul_torch",
  "copper_torch",
  "redstone_torch",
  "redstone_torch_off",
  "wall_torch",
  "soul_wall_torch",
  "redstone_wall_torch",
  "copper_wall_torch",
  "lantern",
  "soul_lantern",
]);
const stage =
  /^(?:wheat_stage[0-7]|beetroots_stage[0-3]|(?:carrots|potatoes)_stage[0-3])$/;
const prefix = "minecraft:block/";
export const maxCatalogueBytes = 4 * 1024 * 1024;
export const maxCatalogueEntries = 8192;

export const terrainStyles = [
  "stone",
  "grass",
  "dirt",
  "sand",
  "water",
  "wood",
  "leaves",
  "snow",
  "nether",
  "light",
  "plant",
  "trunk",
] as const;
export type TerrainStyle = (typeof terrainStyles)[number];
export type TerrainBatch =
  TerrainStyle | TextureSlot | `${string}|fallback:${TerrainStyle}`;
const byAsset = new Map(
  textureSlots.map((slot) => [`minecraft:${textureAssetPath(slot)}`, slot]),
);
export function terrainPalette(catalogue: unknown) {
  const styles = terrainMaterials(catalogue);
  const slots = (catalogue as { resourcePath: string }[]).map(
    ({ resourcePath }) => byAsset.get(resourcePath) ?? null,
  );
  return {
    styles,
    slots,
    assetKeys: (catalogue as { resourcePath: string }[]).map(
      ({ resourcePath }) => vanillaAssetKey(resourcePath),
    ),
  };
}

// Keep BlueMap's vanilla resource path as the canonical per-asset key. This
// deliberately does not resolve or fetch non-Minecraft namespaces or URLs.
export function vanillaAssetKey(resourcePath: unknown): string | null {
  return typeof resourcePath === "string" && validAssetKey(resourcePath)
    ? resourcePath
    : null;
}

const species =
  "(?:oak|dark_oak|pale_oak|birch|spruce|jungle|acacia|mangrove|cherry)";
const leaves = new RegExp(`^(?:${species}|azalea|flowering_azalea)_leaves$`);
const trunk = new RegExp(`^${species}_(?:log|log_top)$`);
export function terrainMaterials(catalogue: unknown): TerrainStyle[] {
  if (!Array.isArray(catalogue) || catalogue.length > maxCatalogueEntries)
    throw Error("Unsupported BlueMap material catalogue");
  return catalogue.map((item) => {
    const path: unknown = item?.resourcePath;
    if (typeof path !== "string" || path.length > 256)
      throw Error("Invalid BlueMap material resource path");
    if (path.startsWith("minecraft:entity/chest/") && byAsset.has(path))
      return "wood";
    if (!path.startsWith(prefix)) return "stone";
    const name = path.slice(prefix.length);
    if (leaves.test(name)) return "leaves";
    if (/(?:^|_)(?:torch(?:_off)?|lantern)$/.test(name) && names.has(name))
      return "light";
    if (names.has(name) || stage.test(name)) return "plant";
    if (/^(?:grass_block_top|moss_block|moss_carpet|podzol_top)$/.test(name))
      return "grass";
    if (
      /^(?:grass_block_side(?:_overlay)?|grass_block_snow|(?:coarse_|rooted_)?dirt|mud|podzol_side|farmland(?:_moist)?)$/.test(
        name,
      )
    )
      return "dirt";
    if (
      /^(?:(?:red_)?sand(?:stone(?:_(?:top|bottom))?)?|gravel|end_stone)$/.test(
        name,
      )
    )
      return "sand";
    if (/^water_(?:flow|still)$/.test(name)) return "water";
    if (/^(?:snow|powder_snow|(?:packed_|blue_)?ice)$/.test(name))
      return "snow";
    if (
      /^(?:netherrack|(?:warped|crimson)_nylium(?:_side)?|lava_(?:flow|still))$/.test(
        name,
      )
    )
      return "nether";
    if (trunk.test(name)) return "trunk";
    if (
      /^(?:crafting_table_(?:side|front|top))$|(?:_log(?:_top)?|_wood|_planks|_stem(?:_top)?)$/.test(
        name,
      )
    )
      return "wood";
    return "stone";
  });
}

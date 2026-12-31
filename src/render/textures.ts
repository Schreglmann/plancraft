import { createStore, del, getMany, set, setMany } from "idb-keyval";
import {
  modelIds,
  parseLocalModel,
  type LocalModels,
  type ModelId,
} from "./localModels.ts";
import { grassId, logIds, type LogId } from "./logFaces.ts";

export const leafIds = [
  "minecraft:oak_leaves",
  "minecraft:spruce_leaves",
] as const;
export const grassTop = `${grassId}|top` as const;
export const grassOverlay = `${grassId}|overlay` as const;

const trapdoorTextures = [
  "minecraft:dark_oak_trapdoor",
  "minecraft:oak_trapdoor",
  "minecraft:spruce_trapdoor",
] as const;
export const isTexturedTrapdoor = (id: string) =>
  trapdoorTextures.some((block) => block === id);

const doorIds = [
  "minecraft:dark_oak_door",
  "minecraft:oak_door",
  "minecraft:spruce_door",
] as const;
type DoorId = (typeof doorIds)[number];
const doorHalves = ["lower", "upper"] as const;
type DoorHalf = (typeof doorHalves)[number];
type DoorSlot = `${DoorId}|${DoorHalf}`;
export const isTexturedDoor = (id: string): id is DoorId =>
  doorIds.some((door) => door === id);
export const doorTextureSlot = (
  id: DoorId,
  half: string | undefined,
): DoorSlot => `${id}|${half === "upper" ? "upper" : "lower"}`;

const broadCubeBlocks = [
  "amethyst_block",
  "ancient_debris",
  "andesite",
  "bamboo_mosaic",
  "basalt",
  "bedrock",
  "blackstone",
  "blue_ice",
  "bone_block",
  "bookshelf",
  "barrel",
  "bricks",
  "calcite",
  "coal_block",
  "coal_ore",
  "coarse_dirt",
  "copper_block",
  "cracked_deepslate_bricks",
  "cracked_deepslate_tiles",
  "cracked_nether_bricks",
  "cracked_polished_blackstone_bricks",
  "crimson_nylium",
  "cauldron",
  "crying_obsidian",
  "cut_copper",
  "cut_red_sandstone",
  "cut_sandstone",
  "cyan_terracotta",
  "dark_prismarine",
  "deepslate",
  "deepslate_bricks",
  "deepslate_tiles",
  "diamond_block",
  "diorite",
  "dirt",
  "dried_kelp_block",
  "dripstone_block",
  "emerald_block",
  "end_stone",
  "end_stone_bricks",
  "exposed_copper",
  "exposed_cut_copper",
  "gilded_blackstone",
  "glowstone",
  "gold_block",
  "gold_ore",
  "granite",
  "gravel",
  "hay_block",
  "honey_block",
  "honeycomb_block",
  "iron_block",
  "iron_ore",
  "lapis_block",
  "lapis_ore",
  "lantern",
  "moss_block",
  "mud",
  "mud_bricks",
  "mushroom_stem",
  "mycelium",
  "netherrack",
  "nether_bricks",
  "nether_gold_ore",
  "nether_quartz_ore",
  "nether_wart_block",
  "obsidian",
  "oxeye_daisy",
  "packed_ice",
  "packed_mud",
  "pink_terracotta",
  "polished_andesite",
  "polished_basalt",
  "polished_blackstone",
  "polished_blackstone_bricks",
  "polished_deepslate",
  "polished_diorite",
  "polished_granite",
  "poppy",
  "prismarine_bricks",
  "purpur_block",
  "purpur_pillar",
  "quartz_block",
  "quartz_bricks",
  "red_nether_bricks",
  "red_sand",
  "red_sandstone",
  "redstone_block",
  "redstone_ore",
  "sand",
  "sandstone",
  "smooth_basalt",
  "smooth_quartz",
  "smooth_red_sandstone",
  "smooth_sandstone",
  "smooth_stone",
  "snow_block",
  "soul_sand",
  "soul_soil",
  "stone",
  "stone_bricks",
  "terracotta",
  "tuff",
  "tuff_bricks",
  "warped_nylium",
  "warped_wart_block",
  "weathered_copper",
  "weathered_cut_copper",
  "white_terracotta",
] as const;
const singleSlots = [
  ...broadCubeBlocks.map((name) => `minecraft:${name}` as const),
  "minecraft:torch",
  "minecraft:copper_torch",
  "minecraft:soul_torch",
  "minecraft:redstone_torch",
  "minecraft:cobblestone",
  "minecraft:dark_oak_planks",
  "minecraft:glass",
  grassId,
  "minecraft:oak_planks",
  "minecraft:spruce_planks",
  "minecraft:yellow_stained_glass",
  ...leafIds,
  ...logIds,
  ...trapdoorTextures,
] as const;
export const textureBlocks = [...singleSlots, ...doorIds] as const;
export type TextureBlock = (typeof textureBlocks)[number];
const chestAtlases = [
  "normal",
  "normal_left",
  "normal_right",
  "trapped",
  "trapped_left",
  "trapped_right",
  "ender",
] as const;
const terrainChestSlots = chestAtlases.map(
  (kind) => `minecraft:chest|${kind}` as const,
);
const terrainFaceSlots = [
  "minecraft:crafting_table|front",
  "minecraft:crafting_table|side",
  "minecraft:crafting_table|top",
  "minecraft:bush",
  "minecraft:leaf_litter",
  "minecraft:birch_leaves",
  "minecraft:birch_log",
  "minecraft:birch_log|end",
  "minecraft:stripped_oak_log",
  "minecraft:stripped_oak_log|end",
] as const;
export type TextureSlot =
  | (typeof singleSlots)[number]
  | (typeof terrainChestSlots)[number]
  | (typeof terrainFaceSlots)[number]
  | `${LogId}|end`
  | DoorSlot
  | typeof grassTop
  | typeof grassOverlay;
export const textureSlots: readonly TextureSlot[] = [
  ...singleSlots,
  ...terrainChestSlots,
  ...terrainFaceSlots,
  grassTop,
  grassOverlay,
  ...logIds.map((id) => `${id}|end` as const),
  ...doorIds.flatMap((id) =>
    doorHalves.map((half) => doorTextureSlot(id, half)),
  ),
];
const textureNames = new Map<TextureSlot, string>([
  [grassId, "grass_block_side"],
  [grassTop, "grass_block_top"],
  [grassOverlay, "grass_block_side_overlay"],
  ["minecraft:ancient_debris", "ancient_debris_side"],
  ["minecraft:barrel", "barrel_side"],
  ["minecraft:cauldron", "cauldron_side"],
  ["minecraft:basalt", "basalt_side"],
  ["minecraft:bone_block", "bone_block_side"],
  ["minecraft:dried_kelp_block", "dried_kelp_side"],
  ["minecraft:hay_block", "hay_block_side"],
  ["minecraft:honey_block", "honey_block_side"],
  ["minecraft:mycelium", "mycelium_top"],
  ["minecraft:polished_basalt", "polished_basalt_side"],
  ["minecraft:purpur_pillar", "purpur_pillar_side"],
  ["minecraft:quartz_block", "quartz_block_side"],
  ["minecraft:smooth_quartz", "quartz_block_bottom"],
  ["minecraft:smooth_red_sandstone", "red_sandstone_top"],
  ["minecraft:smooth_sandstone", "sandstone_top"],
  ["minecraft:snow_block", "snow"],
  ["minecraft:crafting_table|front", "crafting_table_front"],
  ["minecraft:crafting_table|side", "crafting_table_side"],
  ["minecraft:crafting_table|top", "crafting_table_top"],
]);
export const textureAssetName = (slot: TextureSlot) =>
  textureNames.get(slot) ??
  slot
    .slice("minecraft:".length)
    .replace(/\|(?:end|upper)$/, "_top")
    .replace(/\|lower$/, "_bottom");
const entityTextures = new Map<TextureSlot, string>(
  chestAtlases.map((kind) => [
    `minecraft:chest|${kind}`,
    `entity/chest/${kind}`,
  ]),
);
export const isChestAtlas = (slot: string) =>
  entityTextures.has(slot as TextureSlot);
export const textureAssetPath = (slot: TextureSlot) =>
  entityTextures.get(slot) ?? `block/${textureAssetName(slot)}`;
export type LocalTextures = ReadonlyMap<string, HTMLCanvasElement>;
const store = createStore("plancraft-textures-v1", "blocks");
const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const dimensions = [16, 32, 64, 128, 256];
export const textureByteLimit = 1024 * 1024;
const sizeError =
  "Quadratische PNG-Datei mit 16, 32, 64, 128 oder 256 Pixeln und höchstens 1 MiB wählen.";

export async function decodeTexture(bytes: ArrayBuffer, allowTall = false) {
  if (bytes.byteLength < 33 || bytes.byteLength > textureByteLimit)
    throw Error(sizeError);
  const header = new DataView(bytes, 0, 33);
  const side = header.getUint32(16);
  if (
    !signature.every((value, i) => header.getUint8(i) === value) ||
    header.getUint32(8) !== 13 ||
    header.getUint32(12) !== 0x49484452 ||
    !dimensions.includes(side) ||
    !(
      header.getUint32(20) === side ||
      (allowTall && side === 16 && header.getUint32(20) === 48)
    )
  )
    throw Error(sizeError);
  const url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const height = header.getUint32(20);
    if (image.naturalWidth !== side || image.naturalHeight !== height)
      throw Error(sizeError);
    // Freeze a single frame and avoid keeping a live decoder for animated inputs.
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas;
  } catch {
    throw Error("PNG konnte nicht gelesen werden.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadTextures() {
  const files = await getMany<ArrayBuffer | undefined>(
    [...textureSlots],
    store,
  );
  const decoded = await Promise.all(
    files.map((file, i) =>
      file instanceof ArrayBuffer
        ? decodeTexture(file, textureSlots[i] === "minecraft:lantern").catch(
            () => undefined,
          )
        : undefined,
    ),
  );
  const textures = new Map<string, HTMLCanvasElement>();
  textureSlots.forEach((id, i) => {
    if (decoded[i]) textures.set(id, decoded[i]);
  });
  return textures;
}

export async function storeTexture(id: TextureSlot, file?: Blob) {
  if (!textureSlots.includes(id)) throw Error("Block wird nicht unterstützt.");
  if (!file) {
    await del(id, store);
    return undefined;
  }
  if (file.size < 33 || file.size > textureByteLimit) throw Error(sizeError);
  const bytes = await file.arrayBuffer();
  const canvas = await decodeTexture(bytes, id === "minecraft:lantern");
  await set(id, bytes, store);
  return canvas;
}

export type TextureAsset = { bytes: ArrayBuffer; image: HTMLCanvasElement };
export type TextureBatch = ReadonlyMap<TextureSlot, TextureAsset>;

export async function storePackBatch(batch: PackBatch) {
  await setMany(
    [
      ...Array.from(
        batch.textures,
        ([slot, { bytes }]): [string, ArrayBuffer] => [slot, bytes],
      ),
      ...Array.from(batch.models, ([id, { bytes }]): [string, ArrayBuffer] => [
        modelKey(id),
        bytes,
      ]),
    ],
    store,
  );
  return {
    textures: new Map(
      Array.from(batch.textures, ([slot, { image }]) => [slot, image]),
    ),
    models: new Map(Array.from(batch.models, ([id, { boxes }]) => [id, boxes])),
  };
}

const modelKey = (id: ModelId) => `model|${id}`;
export type ModelAsset = {
  bytes: ArrayBuffer;
  boxes: NonNullable<ReturnType<typeof parseLocalModel>>;
};
export type ModelBatch = ReadonlyMap<ModelId, ModelAsset>;
export interface PackBatch {
  textures: TextureBatch;
  models: ModelBatch;
  unsupportedModels: number;
}

export async function loadModels(): Promise<LocalModels> {
  const files = await getMany<unknown>(modelIds.map(modelKey), store);
  const models = new Map<
    string,
    NonNullable<ReturnType<typeof parseLocalModel>>
  >();
  modelIds.forEach((id, i) => {
    const file = files[i];
    if (!(file instanceof ArrayBuffer)) return;
    const boxes = parseLocalModel(id, file);
    if (boxes) models.set(id, boxes);
  });
  return models;
}

export async function removeModel(id: ModelId) {
  await del(modelKey(id), store);
}

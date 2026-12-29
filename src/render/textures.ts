import { createStore, del, getMany, set, setMany } from "idb-keyval";
import {
  modelIds,
  parseLocalModel,
  type LocalModels,
  type ModelId,
} from "./localModels";
import { grassId, logIds, type LogId } from "./logFaces";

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

const singleSlots = [
  "minecraft:andesite",
  "minecraft:bricks",
  "minecraft:cobblestone",
  "minecraft:dark_oak_planks",
  "minecraft:deepslate_tiles",
  "minecraft:dirt",
  "minecraft:glass",
  grassId,
  "minecraft:oak_planks",
  "minecraft:spruce_planks",
  "minecraft:stone",
  "minecraft:stone_bricks",
  "minecraft:white_terracotta",
  "minecraft:yellow_stained_glass",
  ...leafIds,
  ...logIds,
  ...trapdoorTextures,
] as const;
export const textureBlocks = [...singleSlots, ...doorIds] as const;
export type TextureBlock = (typeof textureBlocks)[number];
export type TextureSlot =
  | (typeof singleSlots)[number]
  | `${LogId}|end`
  | DoorSlot
  | typeof grassTop
  | typeof grassOverlay;
export const textureSlots: readonly TextureSlot[] = [
  ...singleSlots,
  grassTop,
  grassOverlay,
  ...logIds.map((id) => `${id}|end` as const),
  ...doorIds.flatMap((id) =>
    doorHalves.map((half) => doorTextureSlot(id, half)),
  ),
];
export type LocalTextures = ReadonlyMap<string, HTMLCanvasElement>;
const store = createStore("plancraft-textures-v1", "blocks");
const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const dimensions = [16, 32, 64, 128, 256];
export const textureByteLimit = 1024 * 1024;
const sizeError =
  "Quadratische PNG-Datei mit 16, 32, 64, 128 oder 256 Pixeln und höchstens 1 MiB wählen.";

export async function decodeTexture(bytes: ArrayBuffer) {
  if (bytes.byteLength < 33 || bytes.byteLength > textureByteLimit)
    throw Error(sizeError);
  const header = new DataView(bytes, 0, 33);
  const side = header.getUint32(16);
  if (
    !signature.every((value, i) => header.getUint8(i) === value) ||
    header.getUint32(8) !== 13 ||
    header.getUint32(12) !== 0x49484452 ||
    !dimensions.includes(side) ||
    header.getUint32(20) !== side
  )
    throw Error(sizeError);
  const url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth !== side || image.naturalHeight !== side)
      throw Error(sizeError);
    // Freeze a single frame and avoid keeping a live decoder for animated inputs.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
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
    files.map((file) =>
      file instanceof ArrayBuffer
        ? decodeTexture(file).catch(() => undefined)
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
  const canvas = await decodeTexture(bytes);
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

import { createStore, del, getMany, set } from "idb-keyval";
import { logIds, type LogId } from "./logFaces";

export const textureBlocks = [
  "minecraft:bricks",
  "minecraft:cobblestone",
  "minecraft:dark_oak_planks",
  "minecraft:oak_planks",
  "minecraft:spruce_planks",
  "minecraft:stone",
  "minecraft:stone_bricks",
  "minecraft:white_terracotta",
  ...logIds,
] as const;
export type TextureBlock = (typeof textureBlocks)[number];
export type TextureSlot = TextureBlock | `${LogId}|end`;
const slots: TextureSlot[] = [
  ...textureBlocks,
  ...logIds.map((id) => `${id}|end` as const),
];
export type LocalTextures = ReadonlyMap<string, HTMLCanvasElement>;
const store = createStore("plancraft-textures-v1", "blocks");
const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const dimensions = [16, 32, 64, 128, 256];
const sizeError =
  "Quadratische PNG-Datei mit 16, 32, 64, 128 oder 256 Pixeln und höchstens 1 MiB wählen.";

async function decodeTexture(bytes: ArrayBuffer) {
  if (bytes.byteLength < 33 || bytes.byteLength > 1024 * 1024)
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
  const files = await getMany<ArrayBuffer | undefined>(slots, store);
  const decoded = await Promise.all(
    files.map((file) =>
      file instanceof ArrayBuffer
        ? decodeTexture(file).catch(() => undefined)
        : undefined,
    ),
  );
  const textures = new Map<string, HTMLCanvasElement>();
  slots.forEach((id, i) => {
    if (decoded[i]) textures.set(id, decoded[i]);
  });
  return textures;
}

export async function storeTexture(id: TextureSlot, file?: Blob) {
  if (!slots.includes(id)) throw Error("Block wird nicht unterstützt.");
  if (!file) {
    await del(id, store);
    return undefined;
  }
  if (file.size < 33 || file.size > 1024 * 1024) throw Error(sizeError);
  const bytes = await file.arrayBuffer();
  const canvas = await decodeTexture(bytes);
  await set(id, bytes, store);
  return canvas;
}

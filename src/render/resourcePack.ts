import {
  BlobReader,
  configure,
  ZipReader,
  type FileEntry,
} from "@zip.js/zip.js/lib/zip-core-native.js";
import {
  decodeTexture,
  grassOverlay,
  grassTop,
  textureByteLimit,
  textureSlots,
  type ModelAsset,
  type PackBatch,
  type TextureAsset,
  type TextureSlot,
} from "./textures";
import { grassId } from "./logFaces";
import {
  modelIds,
  modelByteLimit,
  parseLocalModel,
  type ModelId,
} from "./localModels";

// Limit the compressed input fed into the decoder between output checks.
configure({ chunkSize: 16 * 1024 });
const packByteLimit = 32 * 1024 * 1024;
const entryLimit = 8192;
const clientByteLimit = 96 * 1024 * 1024;
const clientEntryLimit = 65536;
type ArchiveSource = "pack" | "client";
const textureNames = new Map<TextureSlot, string>([
  [grassId, "grass_block_side"],
  [grassTop, "grass_block_top"],
  [grassOverlay, "grass_block_side_overlay"],
  ["minecraft:ancient_debris", "ancient_debris_side"],
  ["minecraft:barrel", "barrel_side"],
  ["minecraft:cauldron", "cauldron_side"],
  ["minecraft:lantern", "lantern"],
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
]);
const texturePaths = new Map(
  textureSlots.map((slot) => [
    `assets/minecraft/textures/block/${
      textureNames.get(slot) ??
      slot
        .slice("minecraft:".length)
        .replace(/\|(?:end|upper)$/, "_top")
        .replace(/\|lower$/, "_bottom")
    }.png`,
    slot,
  ]),
);
const modelPaths = new Map(
  modelIds.map((id) => [
    `assets/minecraft/models/block/${id.slice("minecraft:".length)}.json`,
    id,
  ]),
);

async function readEntries(
  file: Blob,
  includeModels: boolean,
  source: ArchiveSource,
) {
  const client = source === "client";
  if (file.size > (client ? clientByteLimit : packByteLimit))
    throw Error(
      client
        ? "Client-JAR darf höchstens 96 MiB groß sein."
        : "Resource Pack darf höchstens 32 MiB groß sein.",
    );
  const zip = new ZipReader(new BlobReader(file), {
    strictness: "strict",
    useWebWorkers: false,
    checkSignature: true,
    checkOverlappingEntry: true,
  });
  const textures = new Map<TextureSlot, ArrayBuffer>();
  const models = new Map<ModelId, ArrayBuffer>();
  let count = 0;
  try {
    const matches = new Map<string, FileEntry>();
    for await (const entry of zip.getEntriesGenerator()) {
      if (++count > (client ? clientEntryLimit : entryLimit))
        throw Error(
          client
            ? "Client-JAR enthält mehr als 65536 Einträge."
            : "Resource Pack enthält mehr als 8192 Einträge.",
        );
      const path = entry.filename;
      if (
        entry.directory ||
        (!texturePaths.has(path) && !(includeModels && modelPaths.has(path)))
      )
        continue;
      if (matches.has(path))
        throw Error(
          "Resource Pack enthält doppelte Texturpfade oder Modellpfade.",
        );
      matches.set(path, entry);
    }
    if (!matches.size)
      throw Error(
        client
          ? "Keine passenden Blocktexturen. Wähle die Minecraft-Java-Client-JAR, nicht die Server-JAR."
          : "Resource Pack enthält keine passenden Blocktexturen oder Modelle.",
      );
    for (const [path, entry] of matches) {
      const model = modelPaths.get(path);
      const limit = model ? modelByteLimit : textureByteLimit;
      const {
        uncompressedSize: size,
        compressedSize,
        compressionMethod,
        encrypted,
      } = entry;
      if (encrypted || (compressionMethod !== 0 && compressionMethod !== 8))
        throw Error(
          "Resource Pack: Nur unverschlüsselte Einträge mit Store oder Deflate werden unterstützt.",
        );
      if (
        !Number.isSafeInteger(size) ||
        size < (model ? 1 : 33) ||
        size > limit ||
        !Number.isSafeInteger(compressedSize) ||
        compressedSize <= 0 ||
        compressedSize > 2 * limit
      )
        throw Error(
          model
            ? "Modell im Resource Pack hat eine ungültige Dateigröße (max. 12 KiB)."
            : "PNG im Resource Pack hat eine ungültige Dateigröße (max. 1 MiB).",
        );
      const bytes = new Uint8Array(size);
      let offset = 0;
      await entry.getData(
        new WritableStream<Uint8Array>({
          write(chunk) {
            if (offset + chunk.byteLength > size)
              throw Error("Resource Pack: Eintrag hat eine ungültige Größe.");
            bytes.set(chunk, offset);
            offset += chunk.byteLength;
          },
        }),
      );
      if (offset !== size)
        throw Error("Resource Pack: Eintrag hat eine ungültige Größe.");
      if (model) models.set(model, bytes.buffer);
      else textures.set(texturePaths.get(path)!, bytes.buffer);
    }
  } finally {
    await zip.close();
  }
  return { textures, models };
}

export async function readPackTextures(
  file: Blob,
  source: ArchiveSource = "pack",
) {
  return (await readEntries(file, false, source)).textures;
}

export async function previewTexturePack(
  file: Blob,
  source: ArchiveSource = "pack",
): Promise<PackBatch> {
  const entries = await readEntries(file, source === "pack", source);
  const textures = new Map<TextureSlot, TextureAsset>();
  const models = new Map<ModelId, ModelAsset>();
  for (const [slot, bytes] of entries.textures)
    textures.set(slot, {
      bytes,
      image: await decodeTexture(bytes, slot === "minecraft:lantern"),
    });
  for (const [id, bytes] of entries.models) {
    const boxes = parseLocalModel(id, bytes);
    if (boxes) models.set(id, { bytes, boxes });
  }
  return {
    textures,
    models,
    unsupportedModels: entries.models.size - models.size,
  };
}

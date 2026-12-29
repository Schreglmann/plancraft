import {
  BlobReader,
  configure,
  ZipReader,
  type FileEntry,
} from "@zip.js/zip.js/lib/zip-core-native.js";
import {
  decodeTexture,
  textureByteLimit,
  textureSlots,
  type TextureBatch,
  type TextureSlot,
} from "./textures";

// Limit the compressed input fed into the decoder between output checks.
configure({ chunkSize: 16 * 1024 });
const packByteLimit = 32 * 1024 * 1024;
const entryLimit = 8192;
const paths = new Map(
  textureSlots.map((slot) => [
    `assets/minecraft/textures/block/${slot.slice("minecraft:".length).replace("|end", "_top")}.png`,
    slot,
  ]),
);

export async function readPackTextures(file: Blob) {
  if (file.size > packByteLimit)
    throw Error("Resource Pack darf höchstens 32 MiB groß sein.");
  const zip = new ZipReader(new BlobReader(file), {
    strictness: "strict",
    useWebWorkers: false,
    checkSignature: true,
    checkOverlappingEntry: true,
  });
  const result = new Map<TextureSlot, ArrayBuffer>();
  let count = 0;
  try {
    const matches = new Map<TextureSlot, FileEntry>();
    for await (const entry of zip.getEntriesGenerator()) {
      if (++count > entryLimit)
        throw Error("Resource Pack enthält mehr als 8192 Einträge.");
      const slot = paths.get(entry.filename);
      if (!slot || entry.directory) continue;
      if (matches.has(slot))
        throw Error("Resource Pack enthält doppelte Texturpfade.");
      matches.set(slot, entry);
    }
    if (!matches.size)
      throw Error("Resource Pack enthält keine passenden Blocktexturen.");
    for (const [slot, entry] of matches) {
      const {
        uncompressedSize: size,
        compressedSize,
        compressionMethod,
        encrypted,
      } = entry;
      if (encrypted || (compressionMethod !== 0 && compressionMethod !== 8))
        throw Error(
          "Nur unverschlüsselte PNG-Einträge mit Store oder Deflate werden unterstützt.",
        );
      if (
        !Number.isSafeInteger(size) ||
        size < 33 ||
        size > textureByteLimit ||
        !Number.isSafeInteger(compressedSize) ||
        compressedSize <= 0 ||
        compressedSize > 2 * textureByteLimit
      )
        throw Error(
          "PNG im Resource Pack hat eine ungültige Dateigröße (max. 1 MiB).",
        );
      const bytes = new Uint8Array(size);
      let offset = 0;
      await entry.getData(
        new WritableStream<Uint8Array>({
          write(chunk) {
            if (offset + chunk.byteLength > size)
              throw Error("PNG-Eintrag hat eine ungültige Größe.");
            bytes.set(chunk, offset);
            offset += chunk.byteLength;
          },
        }),
      );
      if (offset !== size) throw Error("PNG-Eintrag hat eine ungültige Größe.");
      result.set(slot, bytes.buffer);
    }
  } finally {
    await zip.close();
  }
  return result;
}

export async function previewTexturePack(file: Blob): Promise<TextureBatch> {
  const batch = new Map<
    TextureSlot,
    { bytes: ArrayBuffer; image: HTMLCanvasElement }
  >();
  for (const [slot, bytes] of await readPackTextures(file))
    batch.set(slot, { bytes, image: await decodeTexture(bytes) });
  return batch;
}

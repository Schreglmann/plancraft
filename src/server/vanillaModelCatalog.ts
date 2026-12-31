import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import {
  resolveVanillaBlockstate,
  type VanillaFiles,
} from "../render/vanillaModels";

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let bit = 0; bit < 8; bit++)
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function centralDirectory(data: Buffer) {
  const start = Math.max(0, data.length - 65_557);
  let end = -1;
  for (let i = data.length - 22; i >= start; i--)
    if (data.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  if (
    end < 0 ||
    data.readUInt16LE(end + 4) !== 0 ||
    data.readUInt16LE(end + 6) !== 0
  )
    throw Error("Unsupported or invalid ZIP directory");
  const count = data.readUInt16LE(end + 10);
  const size = data.readUInt32LE(end + 12);
  const offset = data.readUInt32LE(end + 16);
  if (
    count === 0xffff ||
    size === 0xffffffff ||
    offset === 0xffffffff ||
    count > vanillaCatalogLimits.entries ||
    offset + size > end
  )
    throw Error("ZIP64 or oversized ZIP directory is unsupported");
  const entries: {
    name: string;
    flags: number;
    method: number;
    crc: number;
    compressed: number;
    uncompressed: number;
    localOffset: number;
  }[] = [];
  let cursor = offset;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > offset + size || data.readUInt32LE(cursor) !== 0x02014b50)
      throw Error("Invalid ZIP central directory");
    const nameLength = data.readUInt16LE(cursor + 28),
      extraLength = data.readUInt16LE(cursor + 30),
      commentLength = data.readUInt16LE(cursor + 32);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > offset + size) throw Error("Invalid ZIP entry bounds");
    const name = data
      .subarray(cursor + 46, cursor + 46 + nameLength)
      .toString("utf8");
    entries.push({
      name,
      flags: data.readUInt16LE(cursor + 8),
      method: data.readUInt16LE(cursor + 10),
      crc: data.readUInt32LE(cursor + 16),
      compressed: data.readUInt32LE(cursor + 20),
      uncompressed: data.readUInt32LE(cursor + 24),
      localOffset: data.readUInt32LE(cursor + 42),
    });
    cursor = next;
  }
  return entries;
}
export function extractEntry(
  data: Buffer,
  entry: ReturnType<typeof centralDirectory>[number],
) {
  const { localOffset, compressed, uncompressed } = entry;
  if (
    localOffset + 30 > data.length ||
    data.readUInt32LE(localOffset) !== 0x04034b50
  )
    throw Error(`Invalid local ZIP header: ${entry.name}`);
  const start =
    localOffset +
    30 +
    data.readUInt16LE(localOffset + 26) +
    data.readUInt16LE(localOffset + 28);
  if (start + compressed > data.length)
    throw Error(`Invalid compressed bounds: ${entry.name}`);
  const packed = data.subarray(start, start + compressed);
  const bytes =
    entry.method === 0
      ? packed
      : inflateRawSync(packed, {
          maxOutputLength: vanillaCatalogLimits.jsonBytes,
        });
  if (bytes.length !== uncompressed || crc32(bytes) !== entry.crc)
    throw Error(`ZIP size/CRC mismatch: ${entry.name}`);
  return bytes;
}

export const vanillaCatalogLimits = {
  archiveBytes: 96 * 1024 * 1024,
  entries: 65_536,
  catalogBytes: 6 * 1024 * 1024,
  jsonBytes: 128 * 1024,
} as const;
export type VanillaCatalog = VanillaFiles & {
  blockCount: number;
  modelCount: number;
  byteLength: number;
  audit: VanillaCoverage;
  referencedTextureIds: readonly string[];
};
export type VanillaCoverage = {
  blocks: number;
  resolved: number;
  unsupported: number;
  referencedModels: number;
  referencedTextures: number;
  modelsWithGeometry: number;
  modelsWithoutGeometry: number;
  unresolvedModels: number;
  unresolvedTextureBindings: number;
  blocksWithGeometry: number;
  blocksWithoutGeometry: number;
  unsupportedBlocks: readonly string[];
};
const jsonPath =
  /^assets\/([a-z0-9_.-]+)\/(blockstates|models\/block)\/([a-z0-9_./-]+)\.json$/;

export async function loadVanillaModelCatalog(
  jarPath: string | Buffer,
): Promise<VanillaCatalog> {
  const archive =
    typeof jarPath === "string" ? await readFile(jarPath) : jarPath;
  if (archive.byteLength > vanillaCatalogLimits.archiveBytes)
    throw Error("Client JAR exceeds 96 MiB");
  const blockstates = new Map<string, string>();
  const models = new Map<string, string>();
  let byteLength = 0;
  for (const entry of centralDirectory(archive)) {
    const match = jsonPath.exec(entry.name);
    if (!match) continue;
    const [, namespace, category, name] = match;
    if (
      name.split("/").some((part) => part === "..") ||
      entry.flags & 1 ||
      ![0, 8].includes(entry.method) ||
      entry.uncompressed < 2 ||
      entry.uncompressed > vanillaCatalogLimits.jsonBytes ||
      entry.compressed <= 0 ||
      entry.compressed > vanillaCatalogLimits.jsonBytes
    )
      throw Error(`Invalid bounded JSON archive entry: ${entry.name}`);
    const bytes = extractEntry(archive, entry);
    byteLength += bytes.byteLength;
    if (byteLength > vanillaCatalogLimits.catalogBytes)
      throw Error("Vanilla model catalog exceeds 6 MiB");
    const logical =
      category === "blockstates"
        ? `${namespace}:${name}`
        : `${namespace}:block/${name}`;
    const target = category === "blockstates" ? blockstates : models;
    if (target.has(logical)) throw Error(`Duplicate catalog entry: ${logical}`);
    target.set(
      logical,
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
  }
  const blockIds = [...blockstates.keys()].sort();
  const referencedModels = new Set<string>();
  const referencedTextures = new Set<string>();
  const unresolvedTextureBindings = new Set<string>();
  let blocksWithGeometry = 0;
  let blocksWithoutGeometry = 0;
  const unsupportedBlocks: string[] = [];
  const account = (result: ReturnType<typeof resolveVanillaBlockstate>) => {
    for (const model of result.models) {
      referencedModels.add(model.model);
      for (const texture of model.unresolvedTextures ?? [])
        unresolvedTextureBindings.add(`${model.model}#${texture}`);
    }
    for (const texture of result.textures) referencedTextures.add(texture);
    return result.models.length > 0;
  };
  for (const block of blockIds) {
    let data: unknown;
    try {
      data = JSON.parse(blockstates.get(block)!);
    } catch {
      unsupportedBlocks.push(block);
      continue;
    }
    let anyResolved = false;
    let anyGeometry = false;
    const resolveApply = (apply: unknown) => {
      const selected = Array.isArray(apply) ? apply : [apply];
      for (const choice of selected) {
        if (
          !choice ||
          typeof choice !== "object" ||
          Array.isArray(choice) ||
          typeof (choice as Record<string, unknown>).model !== "string"
        )
          continue;
        const synthetic = new Map([
          [block, JSON.stringify({ variants: { "": choice } })],
        ]);
        const result = resolveVanillaBlockstate(
          block,
          {},
          { blockstates: synthetic, models },
        );
        if (account(result)) anyResolved = true;
        if (result.models.some((model) => !!model.elements?.length))
          anyGeometry = true;
      }
    };
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const root = data as Record<string, unknown>;
      if (
        root.variants &&
        typeof root.variants === "object" &&
        !Array.isArray(root.variants)
      )
        for (const apply of Object.values(root.variants)) resolveApply(apply);
      if (Array.isArray(root.multipart))
        for (const part of root.multipart) {
          if (part && typeof part === "object" && !Array.isArray(part))
            resolveApply((part as Record<string, unknown>).apply);
        }
    }
    if (!anyResolved) unsupportedBlocks.push(block);
    else if (anyGeometry) blocksWithGeometry++;
    else blocksWithoutGeometry++;
  }
  const geometricModels = new Set<string>();
  const particleOnlyModels = new Set<string>();
  const unresolvedModels = new Set<string>();
  for (const modelId of models.keys()) {
    const synthetic = new Map([
      [
        "minecraft:__audit__",
        JSON.stringify({ variants: { "": { model: modelId } } }),
      ],
    ]);
    const result = resolveVanillaBlockstate(
      "minecraft:__audit__",
      {},
      { blockstates: synthetic, models },
    );
    const model = result.models[0];
    if (!model) unresolvedModels.add(modelId);
    else {
      if (model.elements?.length) geometricModels.add(modelId);
      else particleOnlyModels.add(modelId);
      for (const texture of model.unresolvedTextures ?? [])
        unresolvedTextureBindings.add(`${modelId}#${texture}`);
    }
  }
  const audit = {
    blocks: blockIds.length,
    resolved: blockIds.length - unsupportedBlocks.length,
    unsupported: unsupportedBlocks.length,
    referencedModels: referencedModels.size,
    referencedTextures: referencedTextures.size,
    modelsWithGeometry: geometricModels.size,
    modelsWithoutGeometry: particleOnlyModels.size,
    unresolvedModels: unresolvedModels.size,
    unresolvedTextureBindings: unresolvedTextureBindings.size,
    blocksWithGeometry,
    blocksWithoutGeometry,
    unsupportedBlocks,
  };
  return {
    blockstates,
    models,
    blockCount: blockstates.size,
    modelCount: models.size,
    byteLength,
    audit,
    referencedTextureIds: [...referencedTextures].sort(),
  };
}

export async function loadVanillaModelCatalogFromEnvironment() {
  const path = process.env.PLANCRAFT_CLIENT_JAR;
  return path ? loadVanillaModelCatalog(path) : undefined;
}

export async function readVanillaJarBytes(path: string) {
  return (await readFile(path)).byteLength;
}

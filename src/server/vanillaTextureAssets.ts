import { centralDirectory, extractEntry } from "./vanillaModelCatalog";
import {
  vanillaAssetCountLimit,
  vanillaAssetKey,
  vanillaPngLimit,
} from "../render/vanillaAssetWire";

// The caller passes the same verified bytes used for the original model catalogue.
export function vanillaTextureAssets(archive: Buffer) {
  const assets = new Map<string, Uint8Array>();
  const root = "assets/minecraft/textures/";
  let total = 0;
  for (const entry of centralDirectory(archive)) {
    if (!entry.name.startsWith(root) || !entry.name.endsWith(".png")) continue;
    const key = "minecraft:" + entry.name.slice(root.length, -4);
    if (!vanillaAssetKey(key)) continue;
    if (
      entry.flags & 1 ||
      ![0, 8].includes(entry.method) ||
      entry.uncompressed < 33 ||
      entry.uncompressed > vanillaPngLimit ||
      entry.compressed > vanillaPngLimit ||
      assets.has(key)
    )
      throw Error(`Ungültige Originaltextur: ${key}`);
    const bytes = extractEntry(archive, entry);
    if (
      bytes.readBigUInt64BE() !== 0x89504e470d0a1a0an ||
      bytes.toString("ascii", 12, 16) !== "IHDR" ||
      ![bytes.readUInt32BE(16), bytes.readUInt32BE(20)].every(
        (n) => n > 0 && n <= 1024,
      )
    )
      throw Error(`Ungültige PNG-Größe: ${key}`);
    total += bytes.length;
    if (total > 4 * 1024 * 1024 || assets.size >= vanillaAssetCountLimit)
      throw Error("Originaltexturkatalog zu groß");
    assets.set(key, bytes);
  }
  return assets;
}

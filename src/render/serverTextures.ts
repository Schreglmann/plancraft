import { createStore, del, get, set } from "idb-keyval";
import {
  decodeTexture,
  textureSlots,
  type LocalTextures,
  type TextureSlot,
} from "./textures";
import { serverTextureByteLimit, serverTexturePath } from "./serverTextureWire";

// A server policy change must not overwrite any user-imported PNGs.
const store = createStore("plancraft-default-textures-v1", "packs");
const key = "server";

async function decode(text: unknown): Promise<LocalTextures> {
  if (typeof text !== "string" || text.length > serverTextureByteLimit)
    throw Error("Ungültige Texturantwort");
  const { version, textures } = JSON.parse(text);
  if (
    version !== 1 ||
    !Array.isArray(textures) ||
    textures.length > textureSlots.length
  )
    throw Error("Ungültige Texturantwort");
  const images = new Map<string, HTMLCanvasElement>();
  for (const pair of textures) {
    if (!Array.isArray(pair) || pair.length !== 2)
      throw Error("Ungültiger Texturslot");
    const [slot, data] = pair;
    if (
      !textureSlots.includes(slot as TextureSlot) ||
      images.has(slot) ||
      typeof data !== "string"
    )
      throw Error("Ungültiger Texturslot");
    const bytes = Uint8Array.from(atob(data), (character) =>
      character.charCodeAt(0),
    );
    images.set(
      slot,
      await decodeTexture(bytes.buffer, slot === "minecraft:lantern"),
    );
  }
  return images;
}

// Bound decoded HTTP bytes as well as storage (a proxy might compress the body).
async function read(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("Texturantwort fehlt");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      length += value.byteLength;
      if (length > serverTextureByteLimit) throw Error("Texturantwort zu groß");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

let defaults: Promise<LocalTextures> | undefined;
export function loadServerTextures() {
  return (defaults ??= (async () => {
    if (location.protocol === "file:") return new Map();
    const response = await fetch(serverTexturePath, {
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    }).catch(() => undefined);
    if (!response) return decode(await get(key, store));
    if (response.status === 204 || response.status === 404) {
      await del(key, store).catch(() => {});
      return new Map();
    }
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("application/json")
    )
      return new Map();
    const text = await read(response);
    const images = await decode(text);
    await set(key, text, store).catch(() => {});
    return images;
  })().catch(() => new Map()));
}

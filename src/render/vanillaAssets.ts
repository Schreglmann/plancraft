import { createStore, del, get, set } from "idb-keyval";
import {
  vanillaAssetCountLimit,
  vanillaAssetKey,
  vanillaAssetPath,
  vanillaPngLimit,
} from "./vanillaAssetWire";

const cache = createStore("plancraft-vanilla-26.4.1", "assets");
const options: RequestInit = { mode: "same-origin", redirect: "error" };
async function bounded(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("No asset body");
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return bytes.slice(0, length);
      if (length + value.length > limit) throw Error("Asset too large");
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}
function validIndex(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= vanillaAssetCountLimit &&
    value.every((key) => typeof key === "string" && vanillaAssetKey(key))
  );
}
let index: Promise<Set<string>> | undefined;
function loadIndex() {
  return (index ??= (async () => {
    if (location.protocol === "file:") return new Set<string>();
    const response = await fetch(vanillaAssetPath + "index.json", {
      ...options,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    }).catch(() => undefined);
    if (!response) {
      const cached: unknown = await get("index", cache);
      return new Set(validIndex(cached) ? cached : []);
    }
    if (response.status === 204 || response.status === 404)
      await del("index", cache).catch(() => {});
    if (
      response.status !== 200 ||
      !response.headers.get("content-type")?.startsWith("application/json")
    )
      return new Set<string>();
    const value: unknown = JSON.parse(
      new TextDecoder().decode(await bounded(response, 768 * 1024)),
    );
    if (!validIndex(value)) return new Set<string>();
    void set("index", value, cache).catch(() => {});
    return new Set(value);
  })().catch(() => new Set<string>()));
}

async function decode(key: string, bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.length < 33 || bytes.length > vanillaPngLimit)
    throw Error("Bad PNG size");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16),
    height = view.getUint32(20);
  if (
    view.getBigUint64(0) !== 0x89504e470d0a1a0an ||
    view.getUint32(12) !== 0x49484452 ||
    !width ||
    width > 1024 ||
    !height ||
    height > 1024
  )
    throw Error("Bad PNG header");
  const bitmap = await createImageBitmap(
    new Blob([bytes], { type: "image/png" }),
  );
  const canvas = document.createElement("canvas");
  try {
    if (bitmap.width !== width || bitmap.height !== height)
      throw Error("Bad PNG dimensions");
    // Vanilla animated block strips use the first square frame in this static viewer.
    const frame =
      key.startsWith("minecraft:block/") &&
      height > width &&
      height % width === 0
        ? width
        : height;
    canvas.width = width;
    canvas.height = frame;
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, width, frame, 0, 0, width, frame);
    return canvas;
  } finally {
    bitmap.close();
  }
}

async function load(key: string) {
  if (!(await loadIndex()).has(key)) return;
  const cached: unknown = await get(key, cache).catch(() => undefined);
  if (cached instanceof Uint8Array) {
    const image = await decode(key, cached.slice()).catch(() => undefined);
    if (image) return image;
  }
  const response = await fetch(
    vanillaAssetPath + key.slice("minecraft:".length) + ".png",
    { ...options, signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok || response.headers.get("content-type") !== "image/png")
    return;
  const bytes = await bounded(response, vanillaPngLimit);
  const image = await decode(key, bytes);
  void set(key, bytes, cache).catch(() => {});
  return image;
}

// A single page-wide queue serves both renderers and coalesces repeated keys.
const pending = new Map<string, Promise<HTMLCanvasElement | undefined>>();
const queue: (() => Promise<void>)[] = [];
let active = 0;
function pump() {
  while (active < 8 && queue.length) {
    active++;
    void queue.shift()!().finally(() => {
      active--;
      pump();
    });
  }
}
export function loadVanillaAsset(key: string) {
  if (!vanillaAssetKey(key)) return Promise.resolve(undefined);
  let task = pending.get(key);
  if (!task) {
    task = new Promise((resolve) => {
      queue.push(async () => resolve(await load(key).catch(() => undefined)));
    });
    pending.set(key, task);
    pump();
  }
  return task;
}

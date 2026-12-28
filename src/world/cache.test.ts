import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { TileCache } from "./cache";
import { gzipSync } from "node:zlib";
it("coalesces reads, reopens from IDB, refreshes explicitly and evicts least recent tiles", async () => {
  const raw = new Uint8Array(56);
  raw.set([1, 1, 3]);
  raw.set(new TextEncoder().encode("position"), 8);
  raw[17] = 33;
  const bytes = Uint8Array.from(gzipSync(raw));
  let calls = 0;
  const download = async () => {
    calls++;
    return bytes.buffer;
  };
  const cache = new TileCache(download, bytes.length * 2),
    tile = { map: "world", x: 0, z: 0 };
  await Promise.all([cache.read(tile), cache.read(tile)]);
  expect(calls).toBe(1);
  await new TileCache(download).read(tile);
  expect(calls).toBe(1);
  await cache.read({ ...tile, x: 1 });
  await cache.read(tile, true);
  expect(calls).toBe(3);
  await cache.read({ ...tile, x: 2 });
  expect((await cache.stats()).entries).toBe(2);
  await cache.read(tile);
  expect(calls).toBe(4);
  await cache.clear("world");
  expect((await cache.stats()).bytes).toBe(0);
});

it("does not contact the map when restoring missing cached tiles", async () => {
  let calls = 0;
  const cache = new TileCache(async () => {
    calls++;
    throw Error("network");
  });
  await expect(cache.cached({ map: "world", x: 10, z: 2 })).rejects.toThrow(
    "Cache",
  );
  expect(calls).toBe(0);
});

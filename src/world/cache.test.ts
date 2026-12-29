import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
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
    return new Response(bytes.buffer, {
      headers: { "Content-Type": "application/gzip" },
    });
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
it("revalidates cached PRBM only on explicit refresh and keeps successful bytes on 304 or error", async () => {
  const raw = new Uint8Array(56);
  raw.set([1, 1, 3]);
  raw.set(new TextEncoder().encode("position"), 8);
  raw[17] = 33;
  const response = (headers: Record<string, string>) =>
    new Response(Uint8Array.from(gzipSync(raw)).buffer, {
      headers: { "Content-Type": "application/gzip", ...headers },
    });
  const lastModified = "Mon, 28 Dec 2026 10:00:00 GMT";
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      response({ ETag: 'W/"first"', "Last-Modified": lastModified }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 304 }))
    .mockResolvedValueOnce(response({ "Last-Modified": lastModified }))
    .mockResolvedValueOnce(new Response(null, { status: 502 }));
  const tile = { map: "world", x: 27, z: 15 };
  const first = await new TileCache(fetcher).read(tile);
  const cache = new TileCache(fetcher);
  expect(await cache.read(tile)).toEqual(first);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(await cache.read(tile, true)).toEqual(first);
  expect(
    new Headers(fetcher.mock.calls[1][1]?.headers).get("If-None-Match"),
  ).toBe('W/"first"');
  await cache.read(tile, true);
  expect(
    new Headers(fetcher.mock.calls[2][1]?.headers).get("If-None-Match"),
  ).toBe('W/"first"');
  await expect(cache.read(tile, true)).rejects.toThrow("nicht verfügbar");
  expect(
    new Headers(fetcher.mock.calls[3][1]?.headers).get("If-Modified-Since"),
  ).toBe(lastModified);
  expect((await cache.cached(tile)).positions).toEqual(first.positions);
  await cache.clear(tile.map);
  fetcher.mockResolvedValueOnce(new Response(null, { status: 304 }));
  await expect(cache.read(tile)).rejects.toThrow("nicht verfügbar");
  expect(
    new Headers(fetcher.mock.calls[4][1]?.headers).has("If-None-Match"),
  ).toBe(false);
});

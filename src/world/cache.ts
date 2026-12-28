import { createStore, get, promisifyRequest } from "idb-keyval";
import { inflate, type Tile, tilePath, maxPacked } from "./tiles";
type Entry = { map: string; key: string; bytes: number; time: number };
export type Result = { tile: Tile; positions: Float32Array; time: number };
const db = createStore("plancraft-terrain-v1", "tiles");
const index = "lru";
async function download(t: Tile) {
  const r = await fetch(`/api/terrain/${t.map}/${t.x}/${t.z}`, {
    headers: { "X-Plancraft": "terrain" },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok || r.headers.get("Content-Type") !== "application/gzip")
    throw Error("BlueMap-Tile nicht verfügbar");
  return r.arrayBuffer();
}
function change(action: (rows: Entry[], store: IDBObjectStore) => Entry[]) {
  return db("readwrite", (store) => {
    const req = store.get(index);
    req.onsuccess = () => {
      store.put(action(req.result ?? [], store), index);
    };
    return promisifyRequest(store.transaction);
  });
}
export class TileCache {
  private pending = new Map<string, Promise<Result>>();
  constructor(
    private fetchTile = download,
    private limit = 32 * 1024 * 1024,
  ) {}
  read(tile: Tile, refresh = false) {
    const key = tilePath(tile),
      existing = this.pending.get(key);
    if (existing) return existing;
    const task = this.load(tile, key, refresh).finally(() =>
      this.pending.delete(key),
    );
    this.pending.set(key, task);
    return task;
  }
  cached(tile: Tile) {
    return this.load(tile, tilePath(tile), false, true);
  }
  private async load(
    tile: Tile,
    key: string,
    refresh: boolean,
    localOnly = false,
  ) {
    const cached = refresh
      ? undefined
      : await get<{ data: ArrayBuffer; time: number }>(key, db);
    if (localOnly && !cached) throw Error("Tile nicht im Cache");
    const data = cached?.data ?? (await this.fetchTile(tile));
    if (data.byteLength > Math.min(this.limit, maxPacked))
      throw Error("Cache-Limit");
    const { positions } = await inflate(data),
      time = cached?.time ?? Date.now();
    await change((rows, store) => {
      const next = rows.filter((e) => e.key !== key);
      // A cache hit must not resurrect data removed by another tab.
      if (cached) {
        const row = rows.find((e) => e.key === key);
        if (row) next.push(row);
        return next;
      }
      store.put({ data, time }, key);
      next.push({ key, map: tile.map, time, bytes: data.byteLength });
      let bytes = next.reduce((n, e) => n + e.bytes, 0);
      while (bytes > this.limit) {
        const old = next.shift()!;
        store.delete(old.key);
        bytes -= old.bytes;
      }
      return next;
    });
    return { tile, positions, time };
  }
  async stats() {
    const rows = (await get<Entry[]>(index, db)) ?? [];
    return {
      entries: rows.length,
      bytes: rows.reduce((n, e) => n + e.bytes, 0),
    };
  }
  async clear(map: string) {
    await Promise.allSettled([...this.pending.values()]);
    await change((rows, store) =>
      rows.filter((r) => {
        if (r.map !== map) return true;
        store.delete(r.key);
        return false;
      }),
    );
  }
}

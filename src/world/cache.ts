import { createStore, get, promisifyRequest } from "idb-keyval";
import {
  inflate,
  type MaterialGroup,
  type Tile,
  tilePath,
  maxPacked,
} from "./tiles";
import {
  maxOverview,
  overviewPath,
  validateOverview,
  type OverviewTile,
} from "./overview";
import { conditions, validators } from "./validators";
type Payload = { data: ArrayBuffer; time: number } & Partial<
  ReturnType<typeof validators>
>;
type Entry = { map: string; key: string; bytes: number; time: number };
export type Result = {
  tile: Tile;
  positions: Float32Array;
  groups?: MaterialGroup[];
  sunlight?: Uint8Array;
  uv?: Float32Array;
  time: number;
};
const db = createStore("plancraft-terrain-v1", "tiles");
const index = "lru";
function change(action: (rows: Entry[], store: IDBObjectStore) => Entry[]) {
  return db("readwrite", (store) => {
    const req = store.get(index);
    req.onsuccess = () => {
      store.put(action(req.result ?? [], store), index);
    };
    return promisifyRequest(store.transaction);
  });
}
export type Overview = { tile: OverviewTile; data: ArrayBuffer; time: number };
export class TileCache {
  private previews = new Map<string, Promise<Overview>>();
  private pending = new Map<string, Promise<Result>>();
  constructor(
    private fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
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
    const cached = await get<Payload>(key, db);
    if (localOnly && !cached) throw Error("Tile nicht im Cache");
    const payload = await this.payload(
      `/api/terrain/${tile.map}/${tile.x}/${tile.z}`,
      "application/gzip",
      "BlueMap-Tile nicht verfügbar",
      cached,
      refresh,
    );
    if (payload.data.byteLength > Math.min(this.limit, maxPacked))
      throw Error("Cache-Limit");
    const decoded = await inflate(payload.data);
    await this.remember(tile, key, payload, payload === cached);
    return { tile, ...decoded, time: payload.time };
  }
  readOverview(tile: OverviewTile, refresh = false) {
    const key = overviewPath(tile);
    const existing = this.previews.get(key);
    if (existing) return existing;
    const task = this.loadOverview(tile, key, refresh).finally(() =>
      this.previews.delete(key),
    );
    this.previews.set(key, task);
    return task;
  }
  private async loadOverview(
    tile: OverviewTile,
    key: string,
    refresh: boolean,
  ): Promise<Overview> {
    const cached = await get<Payload>(key, db);
    const payload = await this.payload(
      `/api/terrain/overview/${tile.lod > 1 ? `${tile.lod}/` : ""}${tile.map}/${tile.x}/${tile.z}`,
      "image/png",
      "Keine Kartenvorschau für diese Kachel",
      cached,
      refresh,
    );
    if (payload.data.byteLength > Math.min(this.limit, maxOverview))
      throw Error("Cache-Limit");
    validateOverview(new Uint8Array(payload.data));
    await this.remember(tile, key, payload, payload === cached);
    return { tile, data: payload.data, time: payload.time };
  }
  private async payload(
    path: string,
    type: string,
    error: string,
    cached: Payload | undefined,
    refresh: boolean,
  ): Promise<Payload> {
    if (cached && !refresh) return cached;
    const conditional = conditions(cached?.etag, cached?.lastModified);
    const response = await this.fetcher(path, {
      headers: { "X-Plancraft": "terrain", ...conditional },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 304 && cached && Object.keys(conditional).length)
      return cached;
    if (
      response.status !== 200 ||
      response.headers.get("Content-Type") !== type
    )
      throw Error(error);
    return {
      data: await response.arrayBuffer(),
      time: Date.now(),
      ...validators(
        response.headers.get("ETag"),
        response.headers.get("Last-Modified"),
      ),
    };
  }
  private async remember(
    tile: Tile,
    key: string,
    payload: Payload,
    cached: boolean,
  ) {
    await change((rows, store) => {
      const next = rows.filter((e) => e.key !== key);
      // A cache hit must not resurrect data removed by another tab.
      if (cached) {
        const row = rows.find((e) => e.key === key);
        if (row) next.push(row);
        return next;
      }
      store.put(payload, key);
      next.push({
        key,
        map: tile.map,
        time: payload.time,
        bytes: payload.data.byteLength,
      });
      let bytes = next.reduce((n, e) => n + e.bytes, 0);
      while (bytes > this.limit) {
        const old = next.shift()!;
        store.delete(old.key);
        bytes -= old.bytes;
      }
      return next;
    });
  }
  async stats() {
    const rows = (await get<Entry[]>(index, db)) ?? [];
    return {
      entries: rows.length,
      bytes: rows.reduce((n, e) => n + e.bytes, 0),
    };
  }
  async clear(map: string) {
    await Promise.allSettled([
      ...this.pending.values(),
      ...this.previews.values(),
    ]);
    await change((rows, store) =>
      rows.filter((r) => {
        if (r.map !== map) return true;
        store.delete(r.key);
        return false;
      }),
    );
  }
}

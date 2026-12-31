import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { beforeEach, expect, it, vi } from "vitest";
import { terrain } from "./proxy";
import { vanillaAssetKey } from "./decorations";

const get = vi.hoisted(() => vi.fn());
vi.mock("node:https", () => ({ get }));
beforeEach(() => {
  get.mockReset();
});

it("keeps exact bounded vanilla block/entity asset keys and rejects path tricks", () => {
  expect(vanillaAssetKey("minecraft:block/oak_planks")).toBe(
    "minecraft:block/oak_planks",
  );
  expect(vanillaAssetKey("minecraft:entity/chest/normal_left")).toBe(
    "minecraft:entity/chest/normal_left",
  );
  expect(vanillaAssetKey("minecraft:item/diamond")).toBe(
    "minecraft:item/diamond",
  );
  for (const invalid of [
    "custom:block/oak_planks",
    "minecraft:gui/container",
    "minecraft:block/../secret",
    "minecraft:block/",
    "minecraft:block/a?url=https://evil",
    "minecraft:block/" + "a".repeat(250),
  ])
    expect(vanillaAssetKey(invalid)).toBeNull();
});

async function call(
  headers: Record<string, string>,
  status: number,
  reply: Record<string, string> = {},
  body?: Buffer,
  url = "/overview/2/world/0/0",
) {
  const request = {
    method: "GET",
    url,
    headers: { "x-plancraft": "terrain", ...headers },
  } as unknown as IncomingMessage;
  const result = await new Promise<{
    status: number;
    headers: Record<string, string>;
    body: unknown;
  }>((resolve) => {
    const responseHeaders: Record<string, string> = {};
    const response = Object.assign(new EventEmitter(), {
      statusCode: 200,
      setHeader: (name: string, value: string) => {
        responseHeaders[name] = value;
      },
      end(body: unknown) {
        resolve({ status: this.statusCode, headers: responseHeaders, body });
      },
    });
    get.mockImplementation((_url, _options, callback) => {
      const stream = Object.assign(Readable.from(body ? [body] : []), {
        statusCode: status,
        headers: reply,
      });
      queueMicrotask(() => callback(stream));
      return new EventEmitter();
    });
    terrain(request, response as unknown as ServerResponse);
  });
  return { ...result, upstream: get.mock.calls.at(-1)?.[1].headers };
}

it("relays conditional requests for allowed tiles and only accepts a solicited 304", async () => {
  const date = "Mon, 28 Dec 2026 10:00:00 GMT";
  expect(
    await call(
      {
        "if-none-match": 'W/"tile"',
        "if-modified-since": date,
        cookie: "private",
      },
      304,
    ),
  ).toMatchObject({
    status: 304,
    body: undefined,
    upstream: { "Accept-Encoding": "identity", "If-None-Match": 'W/"tile"' },
  });
  expect(get.mock.calls[0][1].headers).not.toHaveProperty("If-Modified-Since");
  expect(get.mock.calls[0][1].headers).not.toHaveProperty("cookie");
  expect(await call({ "if-modified-since": date }, 304)).toMatchObject({
    status: 304,
    upstream: { "If-Modified-Since": date },
  });
  expect(
    await call(
      { "if-none-match": "*", "if-modified-since": "not a date" },
      304,
    ),
  ).toMatchObject({ status: 502, upstream: { "Accept-Encoding": "identity" } });
  expect(get.mock.calls[2][1].headers).toEqual({
    "Accept-Encoding": "identity",
  });
});
it("forwards validated response metadata on 200 without relaying unrelated headers", async () => {
  const png = Buffer.alloc(33);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12);
  png.writeUInt32BE(501, 16);
  png.writeUInt32BE(1002, 20);
  const date = "Mon, 28 Dec 2026 10:00:00 GMT";
  const result = await call(
    {},
    200,
    {
      "content-type": "image/png",
      etag: '"v2"',
      "last-modified": date,
      "set-cookie": "ignored=true",
    },
    png,
  );
  expect(result).toMatchObject({ status: 200, body: png });
  expect(result.headers).toEqual({
    "Content-Type": "image/png",
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    ETag: '"v2"',
    "Last-Modified": date,
  });
});

it("projects only bounded material categories, not BlueMap texture data", async () => {
  const json = Buffer.from(
    JSON.stringify([
      { resourcePath: "minecraft:block/stone", texture: "private" },
      { resourcePath: "minecraft:block/oxeye_daisy" },
      { resourcePath: "custom:block/fake_torch" },
      { resourcePath: "minecraft:block/wheat_stage7" },
      { resourcePath: "minecraft:item/torch" },
      { resourcePath: "minecraft:block/soul_torch" },
      { resourcePath: "minecraft:block/torchflower_something_else" },
      { resourcePath: "minecraft:block/oak_leaves" },
    ]),
  );
  const result = await call(
    { cookie: "private", "if-none-match": '"ignored"' },
    200,
    {
      "content-type": "application/json; charset=utf-8",
      "set-cookie": "ignored",
    },
    json,
    "/decorations/world",
  );
  expect(result).toMatchObject({
    status: 200,
    body: '["stone","plant","stone","plant","stone","light","stone","leaves"]',
    upstream: { "Accept-Encoding": "identity" },
  });
  expect(get.mock.calls[0][0]).toBe(
    "https://minecraft.schreglmann.at/maps/world/textures.json",
  );
  expect(get.mock.calls[0][1].headers).toEqual({
    "Accept-Encoding": "identity",
  });
  expect(result.headers).not.toHaveProperty("set-cookie");
});

it("negotiates exact Plancraft texture slots without passing through custom paths or images", async () => {
  const json = Buffer.from(
    JSON.stringify([
      { resourcePath: "minecraft:block/grass_block_top", texture: "private" },
      { resourcePath: "minecraft:block/spruce_log_top" },
      { resourcePath: "minecraft:block/oak_planks" },
      { resourcePath: "minecraft:block/cobblestone" },
      { resourcePath: "custom:block/oak_planks" },
    ]),
  );
  const response = await call(
    { "x-plancraft-terrain-textures": "1" },
    200,
    { "content-type": "application/json" },
    json,
    "/decorations/world",
  );
  expect(JSON.parse(String(response.body))).toEqual({
    styles: ["grass", "trunk", "wood", "stone", "stone"],
    slots: [
      "minecraft:grass_block|top",
      "minecraft:spruce_log|end",
      "minecraft:oak_planks",
      "minecraft:cobblestone",
      null,
    ],
    assetKeys: [
      "minecraft:block/grass_block_top",
      "minecraft:block/spruce_log_top",
      "minecraft:block/oak_planks",
      "minecraft:block/cobblestone",
      null,
    ],
  });
  expect(response.upstream).toEqual({ "Accept-Encoding": "identity" });
});

it("keeps double chest atlas halves and crafting table faces distinct", async () => {
  const json = Buffer.from(
    JSON.stringify([
      { resourcePath: "minecraft:entity/chest/normal_left" },
      { resourcePath: "minecraft:entity/chest/normal_right" },
      { resourcePath: "minecraft:block/crafting_table_front" },
      { resourcePath: "minecraft:block/crafting_table_top" },
      { resourcePath: "minecraft:block/leaf_litter" },
      { resourcePath: "minecraft:block/bush" },
      { resourcePath: "minecraft:entity/other/normal_left" },
    ]),
  );
  const response = await call(
    { "x-plancraft-terrain-textures": "1" },
    200,
    { "content-type": "application/json" },
    json,
    "/decorations/world",
  );
  expect(JSON.parse(String(response.body))).toEqual({
    styles: ["wood", "wood", "wood", "wood", "plant", "plant", "stone"],
    slots: [
      "minecraft:chest|normal_left",
      "minecraft:chest|normal_right",
      "minecraft:crafting_table|front",
      "minecraft:crafting_table|top",
      "minecraft:leaf_litter",
      "minecraft:bush",
      null,
    ],
    assetKeys: [
      "minecraft:entity/chest/normal_left",
      "minecraft:entity/chest/normal_right",
      "minecraft:block/crafting_table_front",
      "minecraft:block/crafting_table_top",
      "minecraft:block/leaf_litter",
      "minecraft:block/bush",
      "minecraft:entity/other/normal_left",
    ],
  });
});

it("rejects unsafe catalogue URLs, oversized catalogues and malformed entries", async () => {
  const mime = { "content-type": "application/json" };
  for (const path of [
    "/decorations/other",
    "/decorations/world?url=http://example.org",
  ]) {
    expect(await call({}, 200, mime, Buffer.from("[]"), path)).toMatchObject({
      status: 400,
    });
  }
  expect(get).not.toHaveBeenCalled();
  const path = "/decorations/world";
  expect(
    await call(
      { "sec-fetch-site": "cross-site" },
      200,
      mime,
      Buffer.from("[]"),
      path,
    ),
  ).toMatchObject({ status: 403 });
  expect(await call({}, 200, mime, Buffer.from("[null]"), path)).toMatchObject({
    status: 502,
  });
  expect(
    await call({}, 200, mime, Buffer.alloc((4 << 20) + 1), path),
  ).toMatchObject({ status: 413 });
});

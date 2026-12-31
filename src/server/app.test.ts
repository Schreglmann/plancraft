import { afterEach, expect, it } from "vitest";
import { once } from "node:events";
import { app } from "./app";
import { vanillaModelPath } from "../render/vanillaModelWire";

const active: Array<ReturnType<typeof app>> = [];
afterEach(async () => {
  while (active.length) {
    const instance = active.pop()!;
    instance.server.closeAllConnections();
    await instance.close();
  }
});

async function serve(
  enableProjects?: boolean,
  modelCatalogue?: string,
  assets?: Map<string, Uint8Array>,
) {
  const instance = app(
    ":memory:",
    false,
    undefined,
    enableProjects,
    modelCatalogue,
    assets,
  );
  active.push(instance);
  instance.server.listen(0, "127.0.0.1");
  await once(instance.server, "listening");
  const address = instance.server.address();
  if (!address || typeof address === "string")
    throw Error("No listener address");
  return `http://127.0.0.1:${address.port}`;
}

it("serves the bounded archive model catalogue without exposing the JAR", async () => {
  const text = JSON.stringify({ version: 1, blockstates: [], models: [] });
  const origin = await serve(undefined, text);
  const response = await fetch(origin + vanillaModelPath);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-encoding")).toBe("gzip");
  expect(await response.text()).toBe(text);
  expect(
    (await fetch(origin + vanillaModelPath, { method: "POST" })).status,
  ).toBe(405);
  expect((await fetch(origin + "/minecraft-client.jar")).status).toBe(404);
});

it("serves only indexed vanilla PNG keys", async () => {
  const png = Uint8Array.of(137, 80, 78, 71);
  const origin = await serve(
    undefined,
    undefined,
    new Map([["minecraft:block/furnace_front", png]]),
  );
  const path = "/api/textures/vanilla/26.4.1/";
  const asset = await fetch(origin + path + "block/furnace_front.png");
  expect(asset.status).toBe(200);
  expect(asset.headers.get("content-type")).toBe("image/png");
  expect(new Uint8Array(await asset.arrayBuffer())).toEqual(png);
  expect((await fetch(origin + path + "block/unlisted.png")).status).toBe(404);
  expect((await fetch(origin + path + "block/%2e%2e%2fother.png")).status).toBe(
    404,
  );
  expect(
    (await fetch(origin + path + "block/furnace_front.png", { method: "POST" }))
      .status,
  ).toBe(405);
});

it("keeps project routes enabled by default for local callers", async () => {
  const origin = await serve();
  expect((await fetch(`${origin}/api/projects`)).status).toBe(200);
});

it("advertises BlueMap v1 marker support on enabled project-list responses", async () => {
  const origin = await serve();
  const response = await fetch(`${origin}/api/projects`);
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Plancraft-BlueMap")).toBe("1");
});

it("can disable project routes without disabling the HTTP app", async () => {
  const origin = await serve(false);
  expect((await fetch(`${origin}/api/projects`)).status).toBe(404);
  expect((await fetch(`${origin}/api/projects/`)).status).toBe(404);
});

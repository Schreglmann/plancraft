import { afterEach, expect, it } from "vitest";
import { once } from "node:events";
import { app } from "./app";

const active: Array<ReturnType<typeof app>> = [];
afterEach(async () => {
  while (active.length) {
    const instance = active.pop()!;
    instance.server.closeAllConnections();
    await instance.close();
  }
});

async function serve(enableProjects?: boolean) {
  const instance = app(":memory:", false, undefined, enableProjects);
  active.push(instance);
  instance.server.listen(0, "127.0.0.1");
  await once(instance.server, "listening");
  const address = instance.server.address();
  if (!address || typeof address === "string")
    throw Error("No listener address");
  return `http://127.0.0.1:${address.port}`;
}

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

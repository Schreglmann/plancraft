import { it, expect, afterEach, afterAll } from "vitest";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createServer } from "node:http";
import { syncStore } from "./sync";
import { serialize } from "../io/project";
import { cabin } from "../core/plan";
const secret = randomBytes(32).toString("hex");
const doc = serialize({ plan: cabin(), name: "Haus", done: new Set() });
const temp = mkdtempSync(join(tmpdir(), "pc-sync-"));
const file = join(temp, "local.sqlite");
const cleanup: (() => void)[] = [];
afterAll(() => rmSync(temp, { recursive: true, force: true }));
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
});
async function startTrusted() {
  const store = syncStore(":memory:", undefined, true);
  const server = createServer(store.handle);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  cleanup.push(() => {
    server.closeAllConnections();
    server.close();
    store.close();
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const origin = `http://127.0.0.1:${addr.port}`;
  const url = origin + "/api/projects";
  const req = (suffix = "", method = "GET", body?: string, headers: Record<string, string> = {}) =>
    fetch(url + suffix, { method, body, headers: { "Content-Type": "application/json", ...headers } });
  return { origin, url, req };
}
async function start(path = ":memory:") {
  const store = syncStore(path, secret);
  const server = createServer(store.handle);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  cleanup.push(() => {
    server.closeAllConnections();
    server.close();
    store.close();
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = "http://127.0.0.1:" + addr.port + "/api/projects";
  const req = (
    suffix = "",
    method = "GET",
    body?: string,
    headers: Record<string, string> = {},
  ) =>
    fetch(url + suffix, {
      method,
      body,
      headers: {
        Authorization: "Bearer " + secret,
        "Content-Type": "application/json",
        ...headers,
      },
    });
  return { url, store, req };
}
it("refuses missing, weak and incorrect credentials, cross-site requests and malformed projects", async () => {
  expect(() => syncStore(":memory:", "")).toThrow();
  expect(() => syncStore(":memory:", "short")).toThrow();
  const { req, url } = await start();
  expect((await fetch(url)).status).toBe(401);
  expect(
    (
      await req("", "GET", undefined, {
        Authorization: "Bearer " + secret.slice(1),
      })
    ).status,
  ).toBe(401);
  expect(
    (await req("", "POST", doc, { "Sec-Fetch-Site": "cross-site" })).status,
  ).toBe(403);
  expect(
    (await req("", "POST", doc, { "Content-Type": "text/plain" })).status,
  ).toBe(415);
  expect((await req("", "POST", "{}")).status).toBe(400);
  expect(await (await req()).json()).toEqual([]);
});
it("allows Pangolin identity only with opt-in, exact marker, and same-origin browser checks", async () => {
  const trusted = await startTrusted();
  expect((await trusted.req()).status).toBe(401);
  expect((await trusted.req("", "GET", undefined, { "Remote-User": "alice" })).status).toBe(401);
  expect((await trusted.req("", "GET", undefined, { "X-Plancraft": "projects", "Remote-User": "alice" })).status).toBe(200);
  expect((await trusted.req("", "GET", undefined, { "X-Plancraft": "Projects", "Remote-User": "alice" })).status).toBe(401);
  expect((await trusted.req("", "GET", undefined, { "X-Plancraft": "projects", "Remote-User": "alice", "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect((await trusted.req("", "GET", undefined, { "X-Plancraft": "projects", "Remote-User": "alice", Origin: "https://attacker.example" })).status).toBe(403);
  expect((await trusted.req("", "POST", doc, { "X-Plancraft": "projects", "Remote-User": "alice" })).status).toBe(403);
  expect((await trusted.req("", "POST", doc, { "X-Plancraft": "projects", "Remote-User": "alice", Origin: trusted.origin })).status).toBe(201);
});

it("retries a canonical UUID POST idempotently and rejects a different body without updating", async () => {
  const { req } = await start();
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const headers = { "X-Plancraft-Project-Id": id };
  expect(
    (await req("", "POST", doc, { "X-Plancraft-Project-Id": id.toUpperCase() }))
      .status,
  ).toBe(400);

  const first = await req("", "POST", doc, headers);
  expect(first.status).toBe(201);
  expect(await first.json()).toEqual({ id, revision: 1 });

  const retry = await req("", "POST", doc, headers);
  expect(retry.status).toBe(201);
  expect(await retry.json()).toEqual({ id, revision: 1 });

  const updatedDoc = doc.replace("Haus", "Hof");
  expect(
    (await req("/" + id, "PUT", updatedDoc, { "If-Match": '"1"' })).status,
  ).toBe(200);
  const retryUpdated = await req("", "POST", updatedDoc, headers);
  expect(retryUpdated.status).toBe(201);
  expect(await retryUpdated.json()).toEqual({ id, revision: 2 });

  const changed = await req("", "POST", doc.replace("Haus", "Turm"), headers);
  expect(changed.status).toBe(409);
  expect(await changed.json()).toEqual({ error: 409 });
  expect(await (await req("/" + id)).json()).toEqual(JSON.parse(updatedDoc));
});

it("uses atomic revisions, prevents blind overwrites, snapshots safely and reads back after restart", async () => {
  const { req, store } = await start(file);
  const result = await req("", "POST", doc);
  expect(result.status).toBe(201);
  const { id, revision } = await result.json();
  expect(revision).toBe(1);
  const path = "/" + id;
  const fetchOne = await req(path);
  expect(fetchOne.headers.get("cache-control")).toContain("no-store");
  expect(fetchOne.headers.get("etag")).toBe('"1"');
  expect(await fetchOne.json()).toEqual(JSON.parse(doc));
  expect((await req(path, "PUT", doc)).status).toBe(428);
  const put = (name: string) =>
    req(path, "PUT", doc.replace("Haus", name), { "If-Match": '"1"' });
  const results = await Promise.all([put("Hof"), put("Turm")]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 412]);
  const index = await (await req()).json();
  expect(index).toHaveLength(1);
  expect(index[0]).toMatchObject({ id, revision: 2 });
  expect(index[0]).not.toHaveProperty("blocks");
  const copy = join(temp, "backup.sqlite");
  await store.snapshot(copy);
  await expect(store.snapshot(copy)).rejects.toThrow();
  const restored = await start(copy);
  expect(await (await restored.req()).json()).toEqual(index);
  expect(await (await restored.req(path)).json()).toEqual(
    await (await req(path)).json(),
  );
});

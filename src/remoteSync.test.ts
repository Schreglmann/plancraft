import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { create, load, openRemote, projects } from "./storage";
import {
  createRemoteProject,
  pushLinkedProject,
  remoteEntries,
} from "./remoteSync";
import { serialize, type Portable } from "./io/project";
import { createStore, update } from "idb-keyval";

const projectId = "12345678-1234-4123-8123-123456789abc";
const syncKey = "a".repeat(64);
const portable: Portable = {
  name: "Sync test",
  plan: new Map(),
  done: new Set(),
};
const json = serialize(portable);

describe("remote project sync", () => {
  it("advances only the matching server revision after a confirmed save", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "abc", revision: 3 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(
      pushLinkedProject(fetcher, syncKey, { id: "abc", revision: 2 }, "{}"),
    ).resolves.toEqual({ id: "abc", revision: 3 });
    expect(fetcher.mock.calls[0][1].headers).toMatchObject({
      Authorization: `Bearer ${syncKey}`,
      "If-Match": '\"2\"',
    });
  });
  it("preserves the prior link on a conflict or malformed confirmation", async () => {
    const conflict = vi
      .fn()
      .mockResolvedValue(new Response("", { status: 412 }));
    await expect(
      pushLinkedProject(conflict, syncKey, { id: "abc", revision: 2 }, "{}"),
    ).rejects.toThrow(/Konflikt/);
    const malformed = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "other", revision: 3 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(
      pushLinkedProject(malformed, syncKey, { id: "abc", revision: 2 }, "{}"),
    ).rejects.toThrow(/bestätigt/);
  });
  it("retries unlinked creation with the same UUID and exact body", async () => {
    const fetcher = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ id: projectId, revision: 1 }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    await createRemoteProject(fetcher, syncKey, projectId, json);
    await createRemoteProject(fetcher, syncKey, projectId, json);
    expect(fetcher.mock.calls.map((call) => call[1].body)).toEqual([
      json,
      json,
    ]);
    expect(fetcher.mock.calls[0][1].headers).toMatchObject({
      "X-Plancraft-Project-Id": projectId,
    });
  });
  it("lists validated remote entries", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify([{ id: projectId, revision: 3, name: "Sync test" }]),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
    );
    expect(await remoteEntries(syncKey)).toEqual([
      { id: projectId, revision: 3, name: "Sync test" },
    ]);
    vi.unstubAllGlobals();
  });
  it("hydrates an existing clean linked draft rather than creating a duplicate", async () => {
    const local = await create("Local label", portable, {
      id: projectId,
      revision: 1,
    });
    const body = serialize({ ...portable, name: "Server name" });
    vi.stubGlobal("localStorage", { getItem: () => syncKey });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(body, {
          status: 200,
          headers: { "Content-Type": "application/json", ETag: '\"2\"' },
        }),
      ),
    );
    const opened = await openRemote({ id: projectId, revision: 1 });
    expect(opened.id).toBe(local.id);
    expect(opened.name).toBe("Server name");
    expect(opened.remote).toEqual({ id: projectId, revision: 2 });
    expect(
      (await projects()).filter((p) => p.remote?.id === projectId),
    ).toHaveLength(1);
    expect((await load(local.id, false)).id).toBe(local.id);
    vi.unstubAllGlobals();
  });
  it("exposes a conflict and preserves a dirty local draft", async () => {
    const remoteId = "98765432-4321-4321-8321-cba987654322";
    const local = await create("Clean", portable, {
      id: remoteId,
      revision: 1,
    });
    const store = createStore("plancraft-v1", "drafts");
    await update<typeof local>(
      local.id,
      (current) => ({ ...current!, name: "Local edits" }),
      store,
    );
    vi.stubGlobal("localStorage", { getItem: () => syncKey });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(
            new Response(json, {
              status: 200,
              headers: { "Content-Type": "application/json", ETag: '\"2\"' },
            }),
          ),
        ),
    );
    await expect(openRemote({ id: remoteId, revision: 2 })).rejects.toThrow(
      /Konflikt/,
    );
    expect((await load(local.id, false)).name).toBe("Local edits");
    vi.unstubAllGlobals();
  });
  it("opens a remote-only project once using its UUID as the local key", async () => {
    const remoteId = "98765432-4321-4321-8321-cba987654321";
    vi.stubGlobal("localStorage", { getItem: () => syncKey });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(json, {
            status: 200,
            headers: { "Content-Type": "application/json", ETag: '\"1\"' },
          }),
        ),
      ),
    );
    expect((await openRemote({ id: remoteId, revision: 1 })).id).toBe(remoteId);
    expect((await openRemote({ id: remoteId, revision: 1 })).id).toBe(remoteId);
    expect(
      (await projects()).filter((p) => p.remote?.id === remoteId),
    ).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});

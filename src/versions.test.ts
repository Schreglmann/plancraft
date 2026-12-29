import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { create, load } from "./storage";
import { stamp } from "./core/materials";
import { listVersions, restoreVersion, saveVersion } from "./versions";

it("opens a saved plan and its progress as a separate draft without overwriting the original", async () => {
  const b = {
    x: 0,
    y: 0,
    z: 0,
    id: "minecraft:oak_log",
    states: { axis: "x" },
  };
  const project = await create("Original", {
    name: "Original",
    plan: new Map([["0,0,0", b]]),
    origin: { x: -40, y: 70, z: 20 },
    done: new Set([stamp(b)]),
  });
  const saved = await saveVersion(project, "Grundriss");
  project.plan.clear();
  project.done.clear();
  const copy = await restoreVersion(project.id, saved.id);
  expect(copy.id).not.toBe(project.id);
  expect(copy.name).toBe("Original · Grundriss");
  expect(copy.plan.get("0,0,0")).toEqual(b);
  expect(copy.origin).toEqual({ x: -40, y: 70, z: 20 });
  expect(copy.done).toEqual(new Set([stamp(b)]));
  expect(copy.remote).toBeUndefined();
  expect((await load(project.id, false)).plan.size).toBe(1);
  expect(await listVersions(copy.id)).toEqual([]);
});

it("limits concurrent checkpoints per project without replacing any saved revision", async () => {
  const draft = await create("Concurrent");
  const out = await Promise.allSettled(
    Array.from({ length: 6 }, (_, i) => saveVersion(draft, `V${i}`)),
  );
  expect(out.filter((result) => result.status === "fulfilled")).toHaveLength(5);
  expect(out.filter((result) => result.status === "rejected")).toHaveLength(1);
  const versions = await listVersions(draft.id);
  expect(new Set(versions.map(({ id }) => id)).size).toBe(5);
  const another = await create("Another");
  const saved = await saveVersion(another, "Unabhängig");
  await expect(restoreVersion(draft.id, saved.id)).rejects.toThrow(/fehlt/);
  expect((await load()).id).toBe(another.id);
});

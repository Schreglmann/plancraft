import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadSyncKey } from "./key";

async function isolated(run: (path: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "plancraft-key-"));
  try {
    await run(join(dir, "sync.key"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("first start persists one random owner-only key even with simultaneous starts", async () => {
  await isolated(async (file) => {
    const values = await Promise.all(
      Array.from({ length: 5 }, () => loadSyncKey(file, true)),
    );
    expect(values[0]).toMatch(/^[a-f0-9]{64}$/);
    expect(new Set(values).size).toBe(1);
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(await loadSyncKey(file, false)).toBe(values[0]);
  });
});

test("never creates the explicit or backup key and never replaces an existing invalid file", async () => {
  await isolated(async (file) => {
    await expect(loadSyncKey(file, false)).rejects.toHaveProperty(
      "code",
      "ENOENT",
    );
    await writeFile(file, "invalid", { mode: 0o600 });
    await expect(loadSyncKey(file, true)).rejects.toThrow("Sync-Schlüssel");
    expect(await readFile(file, "utf8")).toBe("invalid");
  });
});

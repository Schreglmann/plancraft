import { randomBytes } from "node:crypto";
import { link, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

function hasCode(error: unknown, code: string) {
  return error instanceof Error && "code" in error && error.code === code;
}

async function readKey(file: string) {
  const key = (await readFile(file, "utf8")).trim();
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Ungültiger Sync-Schlüssel");
  return key;
}

export async function loadSyncKey(file: string, create: boolean) {
  try {
    return await readKey(file);
  } catch (error) {
    if (!create || !hasCode(error, "ENOENT")) throw error;
  }
  const temp = await mkdtemp(join(dirname(file), ".plancraft-key-"));
  try {
    const candidate = join(temp, "key");
    await writeFile(candidate, randomBytes(32).toString("hex") + "\n", {
      mode: 0o600,
      flag: "wx",
      flush: true,
    });
    // Publish only the complete file, without replacing an existing key.
    try {
      await link(candidate, file);
    } catch (error) {
      if (!hasCode(error, "EEXIST")) throw error;
    }
    return await readKey(file);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

import { access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { loadSyncKey } from "./key";
import { app } from "./app";
import { syncStore } from "./sync";
import { loadVanillaDefaults } from "./vanillaTextures";
process.umask(0o077);
const {
  PLANCRAFT_KEY_FILE,
  PLANCRAFT_CREATE_KEY,
  PLANCRAFT_DB,
  PLANCRAFT_PORT,
  PLANCRAFT_CONTAINER,
  PLANCRAFT_TERRAIN,
  PLANCRAFT_TRUST_PANGOLIN,
} = process.env;
if (!PLANCRAFT_DB) throw Error("PLANCRAFT_DB erforderlich");
const trustPangolin = PLANCRAFT_TRUST_PANGOLIN === "1";
const [command, target] = process.argv.slice(2);
if (command === "backup" && target) {
  await access(PLANCRAFT_DB);
  // This process never opens an HTTP listener; SQLite snapshots need no API credential.
  const store = syncStore(PLANCRAFT_DB, undefined);
  try {
    await store.snapshot(target);
    console.log("SQLite-Backup abgeschlossen");
  } finally {
    store.close();
  }
} else if (!command) {
  const port = Number(PLANCRAFT_PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Ungültiger Port");
  await access("dist/sw.js");
  if (!PLANCRAFT_KEY_FILE && !trustPangolin)
    throw Error("PLANCRAFT_KEY_FILE erforderlich, außer mit PLANCRAFT_TRUST_PANGOLIN=1");
  const key = PLANCRAFT_KEY_FILE
    ? await loadSyncKey(PLANCRAFT_KEY_FILE, PLANCRAFT_CREATE_KEY === "1")
    : undefined;
  const vanillaTextures = await loadVanillaDefaults(
    join(dirname(PLANCRAFT_DB), "minecraft-client.jar"),
  ).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT")
      console.warn(
        "Minecraft-Originaltexturen nicht geladen; Plancraft nutzt Standardtexturen.",
        error.message,
      );
    return undefined;
  });
  const { server, close } = app(
    PLANCRAFT_DB,
    key,
    PLANCRAFT_TERRAIN === "1",
    vanillaTextures,
    trustPangolin,
  );
  server.listen(
    port,
    PLANCRAFT_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1",
    () => console.log("Plancraft bereit auf Port", port),
  );
  let closing = false;
  function stop() {
    if (!closing) {
      closing = true;
      void close();
    }
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
} else throw Error("Nutzung: npm start [-- backup NEUE_DATEI]");

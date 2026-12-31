import { access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { app } from "./app";
import { syncStore } from "./sync";
import {
  loadVanillaDefaults,
  readVerifiedVanillaClient,
} from "./vanillaTextures";
import { vanillaTextureAssets } from "./vanillaTextureAssets";
import { loadVanillaModelCatalog } from "./vanillaModelCatalog";
process.umask(0o077);
const {
  PLANCRAFT_DB,
  PLANCRAFT_PORT,
  PLANCRAFT_CONTAINER,
  PLANCRAFT_TERRAIN,
  PLANCRAFT_PRIVATE_PROXY,
} = process.env;
if (!PLANCRAFT_DB) throw Error("PLANCRAFT_DB erforderlich");
const [command, target] = process.argv.slice(2);
if (command === "backup" && target) {
  await access(PLANCRAFT_DB);
  // This process never opens an HTTP listener; SQLite snapshots need no API credential.
  const store = syncStore(PLANCRAFT_DB);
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
  const enableProjects =
    PLANCRAFT_CONTAINER !== "1" || PLANCRAFT_PRIVATE_PROXY === "1";
  const clientJar = join(dirname(PLANCRAFT_DB), "minecraft-client.jar");
  const archive = await readVerifiedVanillaClient(clientJar).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT")
        console.warn(
          "Minecraft-Originaltexturen nicht geladen; Plancraft nutzt Standardtexturen.",
          error.message,
        );
      return undefined;
    },
  );
  const vanillaTextures = archive
    ? await loadVanillaDefaults(archive)
    : undefined;
  const assets = archive ? vanillaTextureAssets(archive) : undefined;
  const catalogue = archive
    ? await loadVanillaModelCatalog(archive).catch((error: Error) => {
        console.warn("Minecraft-Originalmodelle nicht geladen.", error.message);
        return undefined;
      })
    : undefined;
  const { server, close } = app(
    PLANCRAFT_DB,
    PLANCRAFT_TERRAIN === "1",
    vanillaTextures,
    enableProjects,
    catalogue &&
      JSON.stringify({
        version: 1,
        blockstates: [...catalogue.blockstates],
        models: [...catalogue.models],
      }),
    assets,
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

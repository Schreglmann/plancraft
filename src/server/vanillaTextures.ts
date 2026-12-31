import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { readPackTextures } from "../render/resourcePack";
import { serverTextureByteLimit } from "../render/serverTextureWire";

// Mojang Java 26.4.1 client. No vendor files are included in the Docker image.
const jarSize = 42_629_497;
const jarSha256 =
  "32a48281531d930e37901a7dda4bfa945f4ad92cbd3bd00308bfcc63a52809a1";

export async function readVerifiedVanillaClient(path: string) {
  const file = await open(path, "r");
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size !== jarSize)
      throw Error("Erwartet wird die Minecraft-Java-Client-JAR 26.4.1");
    const bytes = Buffer.alloc(jarSize);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(
        bytes,
        offset,
        bytes.length - offset,
        offset,
      );
      if (!bytesRead) throw Error("Client-JAR unvollständig");
      offset += bytesRead;
    }
    if (createHash("sha256").update(bytes).digest("hex") !== jarSha256)
      throw Error("Client-JAR: SHA-256 stimmt nicht");
    return bytes;
  } finally {
    await file.close();
  }
}

export async function loadVanillaDefaults(
  source: string | Buffer<ArrayBuffer>,
) {
  const bytes =
    typeof source === "string"
      ? await readVerifiedVanillaClient(source)
      : source;
  const textures = await readPackTextures(new Blob([bytes]), "client");
  const body = JSON.stringify({
    version: 1,
    textures: Array.from(textures, ([slot, png]) => [
      slot,
      Buffer.from(png).toString("base64"),
    ]),
  });
  if (Buffer.byteLength(body) > serverTextureByteLimit)
    throw Error("Texturantwort zu groß");
  return body;
}

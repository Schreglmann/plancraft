import { get } from "node:https";
import type { IncomingMessage, ServerResponse } from "node:http";
import { conditions, validators } from "./validators.ts";
import { maps, maxPacked, tilePath } from "./tiles.ts";
import {
  terrainMaterials,
  terrainPalette,
  maxCatalogueBytes,
} from "./decorations.ts";
import {
  maxOverview,
  overviewLod,
  overviewPath,
  validateOverview,
} from "./overview.ts";
export function terrain(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  const fail = (status: number) => {
    res.statusCode = status;
    res.end();
  };
  if (
    req.method !== "GET" ||
    req.headers["x-plancraft"] !== "terrain" ||
    (req.headers["sec-fetch-site"] &&
      req.headers["sec-fetch-site"] !== "same-origin")
  )
    return fail(403);
  const catalogue = /^\/decorations\/([a-z_]+)$/.exec(req.url ?? "");
  const parts =
    /^\/(overview\/(?:([123])\/)?)?([a-z_]+)\/(-?\d{1,7})\/(-?\d{1,7})$/.exec(
      req.url ?? "",
    );
  if (!parts && !catalogue) return fail(400);
  const overview = !!parts?.[1];
  const responseType = catalogue
    ? "application/json"
    : overview
      ? "image/png"
      : "application/gzip";
  const maxBytes = catalogue
    ? maxCatalogueBytes
    : overview
      ? maxOverview
      : maxPacked;
  let path: string;
  try {
    if (catalogue) {
      if (!maps.includes(catalogue[1])) return fail(400);
      path = `/maps/${catalogue[1]}/textures.json`;
    } else if (parts) {
      const tile = { map: parts[3], x: Number(parts[4]), z: Number(parts[5]) };
      path = overview
        ? overviewPath({ ...tile, lod: overviewLod(Number(parts[2] ?? 1)) })
        : tilePath(tile);
    } else return fail(400);
  } catch {
    return fail(400);
  }
  const conditional = catalogue
    ? {}
    : conditions(
        req.headers["if-none-match"],
        req.headers["if-modified-since"],
      );
  const upstream = get(
    "https://minecraft.schreglmann.at" + path,
    {
      headers: {
        "Accept-Encoding": overview || catalogue ? "identity" : "gzip",
        ...conditional,
      },
      signal: AbortSignal.timeout(15000),
    },
    async (r) => {
      if (r.statusCode === 304 && Object.keys(conditional).length) {
        r.destroy();
        return fail(304);
      }
      const encoding = r.headers["content-encoding"];
      const contentType = r.headers["content-type"]?.split(";", 1)[0].trim();
      if (
        r.statusCode !== 200 ||
        (overview || catalogue
          ? (encoding && encoding !== "identity") ||
            contentType !== responseType
          : encoding !== "gzip")
      ) {
        r.destroy();
        return fail(r.statusCode === 404 ? 404 : 502);
      }
      const chunks: Buffer[] = [];
      let size = 0;
      try {
        for await (const part of r) {
          size += part.length;
          if (size > maxBytes) return fail(413);
          chunks.push(part);
        }
        const data = Buffer.concat(chunks);
        if (catalogue) {
          const catalogue = JSON.parse(data.toString("utf8"));
          const ids =
            req.headers["x-plancraft-terrain-textures"] === "1"
              ? terrainPalette(catalogue)
              : terrainMaterials(catalogue);
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(ids));
          return;
        }
        if (overview) validateOverview(data);
        const { etag, lastModified } = validators(
          r.headers.etag,
          r.headers["last-modified"],
        );
        if (etag) res.setHeader("ETag", etag);
        if (lastModified) res.setHeader("Last-Modified", lastModified);
        res.setHeader("Content-Type", responseType);
        res.end(data);
      } catch {
        if (!res.writableEnded) fail(502);
      }
    },
  );
  upstream.on("error", () => {
    if (!res.writableEnded) fail(502);
  });
  res.on("close", () => upstream.destroy());
}

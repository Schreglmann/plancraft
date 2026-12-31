import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { terrain } from "../world/proxy";
import { syncStore } from "./sync";
import { vanillaAssetKey, vanillaAssetPath } from "../render/vanillaAssetWire";
import { serverTexturePath } from "../render/serverTextureWire";
import {
  vanillaModelByteLimit,
  vanillaModelPath,
} from "../render/vanillaModelWire";
const types: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css",
  webmanifest: "application/manifest+json",
  png: "image/png",
};
export function app(
  path: string,
  allowTerrain = false,
  vanillaTextures?: string,
  enableProjects = true,
  modelCatalogue?: string,
  assets?: ReadonlyMap<string, Uint8Array>,
) {
  if (
    modelCatalogue &&
    Buffer.byteLength(modelCatalogue) > vanillaModelByteLimit
  )
    throw Error("Original-Modellkatalog zu groß");
  const packedModels = modelCatalogue ? gzipSync(modelCatalogue) : undefined;
  const assetIndex = assets ? JSON.stringify([...assets.keys()]) : undefined;
  const store = syncStore(path);
  const server = createServer(
    { requestTimeout: 30000, headersTimeout: 10000 },
    async (req, res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Frame-Options", "DENY");
      const url = req.url ?? "";
      if (url.startsWith(vanillaAssetPath)) {
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.setHeader("Allow", "GET, HEAD");
          res.statusCode = 405;
          return res.end();
        }
        const name = url.slice(vanillaAssetPath.length);
        const index = name === "index.json";
        const key = "minecraft:" + name.slice(0, -4);
        const body = index
          ? assetIndex
          : name.endsWith(".png") && vanillaAssetKey(key)
            ? assets?.get(key)
            : undefined;
        if (!body) {
          res.statusCode = index ? 204 : 404;
          return res.end();
        }
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
        res.setHeader(
          "Cache-Control",
          index ? "private, no-store" : "private, max-age=31536000, immutable",
        );
        res.setHeader(
          "Content-Type",
          index ? "application/json; charset=utf-8" : "image/png",
        );
        res.setHeader("Content-Length", Buffer.byteLength(body));
        return res.end(req.method === "HEAD" ? undefined : body);
      }
      if (url === vanillaModelPath) {
        res.setHeader("Cache-Control", "private, no-store");
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.setHeader("Allow", "GET, HEAD");
          res.statusCode = 405;
          return res.end();
        }
        if (!packedModels || !modelCatalogue) {
          res.statusCode = 204;
          return res.end();
        }
        const encoding = req.headers["accept-encoding"]
          ?.split(",")
          .some((value) => {
            const [name, q] = value.trim().split(";", 2);
            return (
              name === "gzip" &&
              (q === undefined ||
                /^\s*q\s*=\s*(?:1(?:\.0+)?|0\.\d*[1-9]\d*)\s*$/.test(q))
            );
          });
        const body = encoding ? packedModels : modelCatalogue;
        if (encoding) res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Length", Buffer.byteLength(body));
        return res.end(req.method === "HEAD" ? undefined : body);
      }
      if (url === serverTexturePath) {
        res.setHeader("Cache-Control", "private, no-store");
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.setHeader("Allow", "GET, HEAD");
          res.statusCode = 405;
          return res.end();
        }
        if (!vanillaTextures) {
          res.statusCode = 204;
          return res.end();
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Length", Buffer.byteLength(vanillaTextures));
        return res.end(req.method === "HEAD" ? undefined : vanillaTextures);
      }
      if (url === "/api/projects" || url.startsWith("/api/projects/")) {
        if (!enableProjects) {
          res.statusCode = 404;
          return res.end();
        }
        return store.handle(req, res);
      }
      if (allowTerrain && url.startsWith("/api/terrain/")) {
        req.url = url.slice("/api/terrain".length);
        terrain(req, res);
        return;
      }
      const asset = url === "/" ? "/index.html" : url;
      const fail = () => {
        res.statusCode = 404;
        res.end();
      };
      if (
        !["GET", "HEAD"].includes(req.method ?? "") ||
        !/^\/(?:index\.html|manifest\.webmanifest|sw\.js|icon-(?:180|192|512)\.png|assets\/[A-Za-z0-9_-]+\.(?:js|css))$/.test(
          asset,
        )
      )
        return fail();
      try {
        const body = await readFile("dist" + asset);
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob: data:; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
        );
        res.setHeader("Content-Type", types[asset.split(".").at(-1)!]);
        res.setHeader(
          "Cache-Control",
          asset.startsWith("/assets/")
            ? "public, max-age=31536000, immutable"
            : "no-store",
        );
        res.setHeader("Content-Length", body.length);
        res.end(req.method === "HEAD" ? undefined : body);
      } catch {
        fail();
      }
    },
  );
  function close() {
    return new Promise<void>((resolve, reject) =>
      server.close((err) => {
        store.close();
        if (err) reject(err);
        else resolve();
      }),
    );
  }
  return { server, close };
}

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { terrain } from "../world/proxy";
import { syncStore } from "./sync";
import { serverTexturePath } from "../render/serverTextureWire";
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
) {
  const store = syncStore(path);
  const server = createServer(
    { requestTimeout: 30000, headersTimeout: 10000 },
    async (req, res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Frame-Options", "DENY");
      const url = req.url ?? "";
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

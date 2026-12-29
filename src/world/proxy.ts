import { get } from "node:https";
import type { IncomingMessage, ServerResponse } from "node:http";
import { conditions, validators } from "./validators.ts";
import { maxPacked, tilePath } from "./tiles.ts";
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
  const parts =
    /^\/(overview\/(?:([123])\/)?)?([a-z_]+)\/(-?\d{1,7})\/(-?\d{1,7})$/.exec(
      req.url ?? "",
    );
  if (!parts) return fail(400);
  const overview = !!parts[1];
  const responseType = overview ? "image/png" : "application/gzip";
  const maxBytes = overview ? maxOverview : maxPacked;
  let path: string;
  try {
    const tile = { map: parts[3], x: Number(parts[4]), z: Number(parts[5]) };
    path = overview
      ? overviewPath({ ...tile, lod: overviewLod(Number(parts[2] ?? 1)) })
      : tilePath(tile);
  } catch {
    return fail(400);
  }
  const conditional = conditions(
    req.headers["if-none-match"],
    req.headers["if-modified-since"],
  );
  const upstream = get(
    "https://minecraft.schreglmann.at" + path,
    {
      headers: {
        "Accept-Encoding": overview ? "identity" : "gzip",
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
      if (
        r.statusCode !== 200 ||
        (overview
          ? (encoding && encoding !== "identity") ||
            r.headers["content-type"] !== "image/png"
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

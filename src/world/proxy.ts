import { get } from "node:https";
import type { IncomingMessage, ServerResponse } from "node:http";
import { maxPacked, tilePath } from "./tiles.ts";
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
  const parts = /^\/([a-z_]+)\/(-?\d{1,7})\/(-?\d{1,7})$/.exec(req.url ?? "");
  if (!parts) return fail(400);
  let path: string;
  try {
    path = tilePath({
      map: parts[1],
      x: Number(parts[2]),
      z: Number(parts[3]),
    });
  } catch {
    return fail(400);
  }
  const upstream = get(
    "https://minecraft.schreglmann.at" + path,
    {
      headers: { "Accept-Encoding": "gzip" },
      signal: AbortSignal.timeout(15000),
    },
    async (r) => {
      if (r.statusCode !== 200 || r.headers["content-encoding"] !== "gzip") {
        r.destroy();
        return fail(r.statusCode === 404 ? 404 : 502);
      }
      const chunks: Buffer[] = [];
      let size = 0;
      try {
        for await (const part of r) {
          size += part.length;
          if (size > maxPacked) return fail(413);
          chunks.push(part);
        }
        res.setHeader("Content-Type", "application/gzip");
        res.end(Buffer.concat(chunks));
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

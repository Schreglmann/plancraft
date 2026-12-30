import { timingSafeEqual, randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import { backup, DatabaseSync } from "node:sqlite";
import type { IncomingMessage, ServerResponse } from "node:http";
import { maxJSON, parseProject, serialize } from "../io/project";

// One private library per installation. Bearer auth remains available for agents and legacy deployments.
export function syncStore(path: string, secret: string | undefined, trustPangolin = false) {
  if (secret !== undefined && !/^[a-f0-9]{64}$/.test(secret))
    throw Error("64 hex digits required");
  const expected = secret === undefined ? undefined : Buffer.from("Bearer " + secret);
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, name TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL) STRICT;`);
  const index = db.prepare(
    "SELECT id,name,revision FROM projects ORDER BY name,id",
  );
  const read = db.prepare("SELECT revision,body FROM projects WHERE id=?");
  const create = db.prepare(
    "INSERT INTO projects(id,name,revision,body) VALUES(?,?,1,?)",
  );
  const update = db.prepare(
    "UPDATE projects SET body=?, name=?,revision=revision+1 WHERE id=? AND revision=?",
  );
  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    function send(code: number, data: unknown) {
      res.statusCode = code;
      res.end(JSON.stringify(data));
    }
    function error(code: number) {
      send(code, { error: code });
    }
    try {
      const supplied = Buffer.from(req.headers.authorization ?? "");
      const bearerAuthorized =
        expected !== undefined &&
        supplied.length === expected.length &&
        timingSafeEqual(expected, supplied);
      const remoteUser = req.headers["remote-user"];
      const pangolinAuthorized =
        trustPangolin &&
        req.headers["x-plancraft"] === "projects" &&
        typeof remoteUser === "string" &&
        remoteUser.trim().length > 0;
      if (!bearerAuthorized && !pangolinAuthorized) return error(401);
      const site = req.headers["sec-fetch-site"];
      if (site && site !== "same-origin") return error(403);
      if (pangolinAuthorized) {
        const origin = req.headers.origin;
        if (origin !== undefined) {
          const host = req.headers.host;
          if (
            typeof host !== "string" ||
            (origin !== `https://${host}` && origin !== `http://${host}`)
          ) return error(403);
        } else if (req.method === "POST" || req.method === "PUT") {
          return error(403);
        }
      }
      const match = /^\/api\/projects(?:\/([a-f0-9-]{36}))?$/.exec(
        req.url ?? "",
      );
      if (!match) return error(404);
      const id = match[1];
      if (req.method === "GET") {
        if (!id) return send(200, index.all());
        const row = read.get(id);
        if (!row) return error(404);
        res.setHeader("ETag", `"${row.revision}"`);
        res.end(row.body as string);
        return;
      }
      if (req.method !== (id ? "PUT" : "POST")) return error(405);
      const requestedId =
        req.method === "POST"
          ? req.headers["x-plancraft-project-id"]
          : undefined;
      if (
        requestedId !== undefined &&
        (typeof requestedId !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
            requestedId,
          ))
      )
        return error(400);
      if (
        req.headers["content-type"]?.split(";")[0].trim() !== "application/json"
      )
        return error(415);
      const tag = /^"([1-9]\d{0,14})"$/.exec(req.headers["if-match"] ?? "");
      if (id && !tag) return error(428);
      if (Number(req.headers["content-length"]) > maxJSON) return error(413);
      let size = 0;
      const chunks: Buffer[] = [];
      for await (const part of req) {
        size += part.length;
        if (size > maxJSON) return error(413);
        chunks.push(part);
      }
      let name: string, body: string;
      try {
        const project = parseProject(
          new TextDecoder("utf-8", { fatal: true }).decode(
            Buffer.concat(chunks),
          ),
        );
        name = project.name;
        body = serialize(project);
      } catch {
        return error(400);
      }
      if (!id) {
        if (requestedId) {
          const existing = read.get(requestedId) as
            { revision: number; body: string } | undefined;
          if (existing) {
            if (existing.body !== body) return error(409);
            return send(201, { id: requestedId, revision: existing.revision });
          }
          create.run(requestedId, name, body);
          return send(201, { id: requestedId, revision: 1 });
        }
        const fresh = randomUUID();
        create.run(fresh, name, body);
        return send(201, { id: fresh, revision: 1 });
      }
      const revision = Number(tag![1]);
      if (!update.run(body, name, id, revision).changes) return error(412);
      send(200, { id, revision: revision + 1 });
    } catch {
      if (!res.headersSent && !res.destroyed) error(500);
      else res.destroy();
    }
  }
  async function snapshot(target: string) {
    const reservation = await open(target, "wx", 0o600);
    await reservation.close();
    await backup(db, target);
  }
  return { handle, snapshot, close: () => db.close() };
}

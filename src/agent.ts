import { groupName } from "./core/groups";
import { schematic } from "./io/schem";
import { analyze } from "./core/space";
import { createReadStream } from "node:fs";
import { basename } from "node:path";
import {
  parseProject,
  serialize,
  maxJSON,
  type BlueMapIntent,
  type Portable,
} from "./io/project";
import { convert } from "./io/convert";
import { maxFile, decode } from "./io/nbt";
import { bounds, visible, key } from "./core/plan";
import { applyOps } from "./core/operations";
import { materials } from "./core/materials";
import { preview } from "./core/preview";
async function read(path: string, limit = maxJSON) {
  if (!path) throw Error("Datei fehlt");
  const input = path === "-" ? process.stdin : createReadStream(path);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const part of input) {
    size += part.length;
    if (size > limit) throw Error("Eingabelimit überschritten");
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}
function number(s: string) {
  if (!/^-?\d+$/.test(s) || !Number.isSafeInteger(+s))
    throw Error("Ganzzahl erwartet");
  return +s;
}
async function generate(d: Portable) {
  const text = process.stdin.isTTY
    ? ""
    : (await read("-", 2 * 1024 * 1024)).toString().trim();
  return serialize({
    ...d,
    plan: applyOps(d.plan, text ? JSON.parse(text) : []),
  });
}
async function main() {
  const [cmd, file, ...args] = process.argv.slice(2);
  if (cmd === "create_project")
    return generate({ name: file, plan: new Map(), done: new Set() });
  if (cmd === "set_bluemap") {
    if (args.length !== 5)
      throw Error("Erwartet: set_bluemap DATEI MAP RADIUS X Y Z");
    const d = parseProject((await read(file)).toString());
    return serialize({
      ...d,
      blueMap: { map: args[0] as BlueMapIntent["map"], radius: number(args[1]) },
      origin: { x: number(args[2]), y: number(args[3]), z: number(args[4]) },
    });
  }
  if (cmd === "import_schematic" || cmd === "import_litematic") {
    const { plan, ...source } = convert(
      await decode(Uint8Array.from(await read(file, maxFile))),
    );
    if ((cmd === "import_litematic") !== (source.format === "Litematica"))
      throw Error("Falsches Format");
    return serialize({ name: basename(file), plan, source, done: new Set() });
  }
  if (
    ![
      "validate_project",
      "calculate_excavation",
      "get_block",
      "get_layer",
      "get_materials",
      "render_preview",
      "apply",
      "export_project",
      "export_schematic",
    ].includes(cmd)
  )
    throw Error("Unbekannter Befehl, siehe docs/AGENT.md");
  if (cmd === "apply" && file === "-")
    throw Error("apply benötigt eine Projektdatei");
  const d = parseProject((await read(file)).toString()),
    blocks = [...d.plan.values()];
  switch (cmd) {
    case "calculate_excavation":
      return JSON.stringify(analyze(d.zones ?? [], d.plan));
    case "apply":
      return generate(d);
    case "export_schematic":
      if (process.stdout.isTTY)
        throw Error("Binärdaten in eine Datei umleiten");
      return schematic(
        d,
        args[0] === undefined ? (d.source?.dataVersion ?? 0) : number(args[0]),
      );
    case "export_project":
      return serialize(d);
    case "validate_project":
      return JSON.stringify({
        ok: true,
        blocks: blocks.length,
        built: d.done.size,
        bounds: bounds(blocks),
        scope: "project-v1",
        minecraftTested: false,
      });
    case "get_block":
      return JSON.stringify(
        d.plan.get(
          key({ x: number(args[0]), y: number(args[1]), z: number(args[2]) }),
        ) ?? null,
      );
    case "get_layer":
      return JSON.stringify(visible(blocks, number(args[0]), "single"));
    case "get_materials": {
      let scope = blocks;
      if (args[0] === "--group" || args[1] === "--group") {
        const index = args.indexOf("--group");
        if (args.length !== index + 2)
          throw Error("Erwartet: [Y] --group NAME");
        const name = groupName(args[index + 1]);
        args.splice(index);
        scope = blocks.filter((b) => b.group === name);
        if (!scope.length) throw Error("Gruppe nicht gefunden");
      }
      if (args.length > 1) throw Error("Erwartet: [Y] [--group NAME]");
      if (args.length) scope = visible(scope, number(args[0]), "single");
      return JSON.stringify(
        Object.fromEntries(materials(scope, d.done, d.packed)),
      );
    }
    case "render_preview":
      return preview(d.plan, args[0]);
    default:
      throw Error("Unbekannter Befehl");
  }
}
try {
  const out = await main();
  process.stdout.write(typeof out === "string" ? out + "\n" : out);
} catch (e) {
  process.stderr.write(
    JSON.stringify({
      ok: false,
      error: e instanceof Error ? e.message : "Fehler",
    }) + "\n",
  );
  process.exitCode = 1;
}

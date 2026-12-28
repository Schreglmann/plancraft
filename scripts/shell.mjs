import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
const assets = (await readdir("dist/assets"))
  .filter((n) => /^[a-zA-Z0-9._-]+\.(css|js)$/.test(n))
  .sort();
const files = [
  "index.html",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  ...assets.map((n) => "assets/" + n),
];
const template = await readFile("scripts/service-worker.js", "utf8");
const hash = createHash("sha256")
  .update(template)
  .update(JSON.stringify(files));
const integrity = {};
for (const file of files) {
  const bytes = await readFile("dist/" + file);
  hash.update(bytes);
  integrity[file] =
    "sha256-" + createHash("sha256").update(bytes).digest("base64");
}
const header = `const integrity=${JSON.stringify(integrity)},version="${hash.digest("hex")}";\n`;
await writeFile("dist/sw.js", header + template);

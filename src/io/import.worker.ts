import { decode, maxFile } from "./nbt";
import { parseProject, maxJSON } from "./project";
import { convert } from "./convert";
self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  try {
    if (/\.json$/i.test(file.name)) {
      if (file.size > maxJSON) throw Error("Projekt größer als 32 MiB");
      self.postMessage({ bp: parseProject(await file.text()) });
      return;
    }
    if (file.size > maxFile) throw Error("Datei größer als 8 MiB");
    const bp = convert(await decode(new Uint8Array(await file.arrayBuffer())));
    if (!bp.plan.size) throw Error("Keine platzierbaren Blocks");
    const { plan, ...source } = bp;
    self.postMessage({
      bp: { name: file.name, plan, done: new Set(), source },
    });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Ungültige Datei",
    });
  }
};

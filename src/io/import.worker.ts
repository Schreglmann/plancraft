import { decode, maxFile } from "./nbt";
import { convert } from "./convert";
self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  try {
    if (file.size > maxFile) throw Error("Datei größer als 8 MiB");
    const bp = convert(await decode(new Uint8Array(await file.arrayBuffer())));
    if (!bp.plan.size) throw Error("Keine platzierbaren Blocks");
    self.postMessage({ bp });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Ungültige Datei",
    });
  }
};

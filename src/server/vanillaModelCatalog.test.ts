import { describe, expect, it } from "vitest";
import { loadVanillaModelCatalog } from "./vanillaModelCatalog";

const archive = process.env.PLANCRAFT_CLIENT_JAR;
describe("loadVanillaModelCatalog", () => {
  it.skipIf(!archive)(
    "loads and audits the official client archive within catalog limits",
    async () => {
      const catalog = await loadVanillaModelCatalog(archive!);
      expect(catalog.blockCount).toBe(1313);
      expect(catalog.modelCount).toBe(2953);
      expect(catalog.byteLength).toBeLessThan(6 * 1024 * 1024);
      expect(catalog.blockstates.has("minecraft:oak_log")).toBe(true);
      expect(catalog.models.has("minecraft:block/oak_log")).toBe(true);
      expect(catalog.audit.resolved + catalog.audit.unsupported).toBe(
        catalog.audit.blocks,
      );
      expect(catalog.audit.unsupported).toBe(0);
      expect(
        catalog.audit.modelsWithGeometry +
          catalog.audit.modelsWithoutGeometry +
          catalog.audit.unresolvedModels,
      ).toBe(catalog.modelCount);
      expect(catalog.audit.unresolvedTextureBindings).toBeGreaterThan(0);
      expect(catalog.audit.referencedTextures).toBeGreaterThan(0);
    },
  );
});

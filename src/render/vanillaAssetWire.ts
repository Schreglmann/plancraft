export const vanillaAssetPath = "/api/textures/vanilla/26.4.1/";
export const vanillaPngLimit = 64 * 1024;
export const vanillaAssetCountLimit = 4096;
export const vanillaAssetKey = (id: string) =>
  id.length <= 180 &&
  /^minecraft:(?:block|entity|item)\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(id);

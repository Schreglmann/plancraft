// Generated header supplies the build version and the complete static allowlist.
const scope = self.registration.scope;
const prefix = "plancraft-shell-" + encodeURIComponent(scope) + "-";
const name = prefix + version;
const shell = new URL("index.html", scope).href;
const entries = Object.entries(integrity).map(([path, digest]) => [
  new URL(path, scope).href,
  digest,
]);
const urls = new Set(entries.map(([url]) => url));
async function populate() {
  const cache = await caches.open(name);
  await cache.addAll(
    entries.map(
      ([url, integrity]) =>
        new Request(url, { cache: "reload", redirect: "error", integrity }),
    ),
  );
}
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await populate();
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("message", (event) => {
  const port = event.ports[0];
  if (!port || !["check-shell", "repair-shell"].includes(event.data)) return;
  event.waitUntil(
    (async () => {
      try {
        if (event.data === "repair-shell") await populate();
        const cache = await caches.open(name);
        const present = new Set((await cache.keys()).map((req) => req.url));
        port.postMessage(entries.every(([url]) => present.has(url)));
      } catch {
        port.postMessage(false);
      }
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // An existing editor can still import a chunk from its original build.
      // Never delete its cache just because the next worker is ready.
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      if (!windows.some((client) => client.url.startsWith(scope))) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== name)
            .map((k) => caches.delete(k)),
        );
      }
      await self.clients.claim();
    })(),
  );
});
async function pruneOlderCaches(event) {
  try {
    const excluded = new Set(
      [event.resultingClientId, event.replacesClientId].filter(Boolean),
    );
    const windows = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    if (
      windows.some(
        (client) =>
          client.url.startsWith(scope) && !excluded.has(client.id),
      )
    )
      return;

    const keys = await caches.keys();
    const current = keys.indexOf(name);
    if (current <= 0) return;
    await Promise.all(
      keys
        .slice(0, current)
        .filter((key) => key.startsWith(prefix))
        .map((key) => caches.delete(key)),
    );
  } catch {
    // Cache cleanup is best-effort; navigation must remain available offline.
  }
}
self.addEventListener("fetch", (event) => {
  const r = event.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  if (r.mode === "navigate" && (r.url === scope || r.url === shell)) {
    event.waitUntil(pruneOlderCaches(event));
    event.respondWith(
      (async () => {
        const live = await fetch(r, {
          cache: "no-store",
          signal: AbortSignal.timeout(4500),
        }).catch(() => undefined);
        // Do not hide authentication responses behind a stale page.
        if (live && live.status < 500) return live;
        return (
          (await (await caches.open(name)).match(shell)) ??
          live ??
          Response.error()
        );
      })(),
    );
    return;
  }
  const url = r.url;
  const assetBase = new URL("assets/", scope).href;
  if (
    !urls.has(url) &&
    url.startsWith(assetBase) &&
    /^[A-Za-z0-9_-]+\.(?:js|css)$/.test(url.slice(assetBase.length))
  ) {
    event.respondWith(
      (async () => {
        const keys = await caches.keys();
        for (const key of keys) {
          if (!key.startsWith(prefix) || key === name) continue;
          const asset = await (await caches.open(key)).match(url);
          if (asset) return asset;
        }
        return fetch(r);
      })(),
    );
    return;
  }
  if (!urls.has(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      return (await cache.match(url)) ?? fetch(r);
    })(),
  );
});

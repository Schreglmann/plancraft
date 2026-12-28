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
self.addEventListener("install", (event) => event.waitUntil(populate()));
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
// No skipWaiting: older pages keep their matching shell until they close.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== name)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const r = event.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  const url = r.mode === "navigate" && r.url === scope ? shell : r.url;
  if (!urls.has(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      return (await cache.match(url)) ?? fetch(r);
    })(),
  );
});

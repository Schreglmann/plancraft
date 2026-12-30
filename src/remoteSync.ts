import type { Link } from "./storage";
export function forgetLegacySyncKey() {
  try {
    localStorage.removeItem("plancraft.sync.key.v1");
  } catch {
    // Storage can be blocked; no key is read or sent regardless.
  }
}

export function syncAvailable() {
  return (
    import.meta.env.PROD &&
    window.isSecureContext &&
    location.protocol !== "file:"
  );
}
export class LibraryUnavailable extends Error {}
export class StaleProjectRevision extends Error {}

const validLink = (v: unknown): v is Link => {
  const x = v as Link;
  return (
    !!x &&
    typeof x.id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      x.id,
    ) &&
    Number.isSafeInteger(x.revision) &&
    x.revision > 0
  );
};
export async function requestProject(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit = {},
) {
  const response = await fetcher(url, {
    ...init,
    mode: "same-origin",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers: { ...init.headers, "X-Plancraft": "projects" },
    signal: init.signal ?? AbortSignal.timeout(20000),
  });
  if (
    [401, 403, 404, 405].includes(response.status) ||
    response.headers.get("Content-Type")?.startsWith("text/html")
  )
    throw new LibraryUnavailable("Serverbibliothek nicht verfügbar");
  return response;
}
export async function pushLinkedProject(
  fetcher: typeof fetch,
  link: Link,
  body: string,
): Promise<Link> {
  const response = await requestProject(fetcher, "/api/projects/" + link.id, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "If-Match": `"${link.revision}"`,
    },
    body,
  });
  if (response.status === 412)
    throw new StaleProjectRevision(
      "Konflikt – Serveränderung bleibt erhalten; lokale Änderungen bleiben gespeichert",
    );
  if (
    !response.ok ||
    !response.headers.get("Content-Type")?.startsWith("application/json")
  )
    throw Error("Sync offline – lokal gespeichert");
  const value = (await response.json()) as Link;
  if (value.id !== link.id || value.revision !== link.revision + 1)
    throw Error("Serverrevision nicht bestätigt");
  return value;
}
export async function createRemoteProject(
  fetcher: typeof fetch,
  id: string,
  body: string,
): Promise<Link> {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
  )
    throw Error("Ungültige Projekt-ID");
  const response = await requestProject(fetcher, "/api/projects", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Plancraft-Project-Id": id,
    },
    body,
  });
  if (response.status === 409)
    throw Error("Konflikt – Serverprojekt mit abweichendem Inhalt");
  if (
    !response.ok ||
    !response.headers.get("Content-Type")?.startsWith("application/json")
  )
    throw Error("Sync offline – lokal gespeichert");
  const value = (await response.json()) as Link;
  if (
    value.id !== id ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 1
  )
    throw Error("Serverrevision nicht bestätigt");
  return value;
}
export type RemoteEntry = Link & { name: string };
export async function remoteEntries(): Promise<RemoteEntry[]> {
  const response = await requestProject(fetch, "/api/projects");
  if (
    !response.ok ||
    !response.headers.get("Content-Type")?.startsWith("application/json")
  )
    throw Error("Sync offline – lokal gespeichert");
  const entries: unknown = await response.json();
  if (
    !Array.isArray(entries) ||
    !entries.every(
      (v) => validLink(v) && typeof (v as RemoteEntry).name === "string",
    )
  )
    throw Error("Ungültige Serverliste");
  return entries;
}

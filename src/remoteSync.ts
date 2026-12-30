import type { Link } from "./storage";
export const SYNC_KEY = "plancraft.sync.key.v1";
export function savedSyncKey() {
  try {
    return localStorage.getItem(SYNC_KEY) ?? "";
  } catch {
    return "";
  }
}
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
async function request(
  fetcher: typeof fetch,
  key: string,
  url: string,
  init: RequestInit = {},
) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Sync nicht eingerichtet");
  const response = await fetcher(url, {
    ...init,
    mode: "same-origin",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers: { Authorization: "Bearer " + key, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 401) throw Error("Sync-Schlüssel abgelehnt");
  return response;
}
export async function pushLinkedProject(
  fetcher: typeof fetch,
  key: string,
  link: Link,
  body: string,
): Promise<Link> {
  const response = await request(fetcher, key, "/api/projects/" + link.id, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "If-Match": `"${link.revision}"`,
    },
    body,
  });
  if (response.status === 412)
    throw Error(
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
  key: string,
  id: string,
  body: string,
): Promise<Link> {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
  )
    throw Error("Ungültige Projekt-ID");
  const response = await request(fetcher, key, "/api/projects", {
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
export async function remoteEntries(key: string): Promise<RemoteEntry[]> {
  const response = await request(fetch, key, "/api/projects");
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

import { createStore, get, update, keys, set, setMany } from "idb-keyval";
import { useEffect, useMemo, useRef, useState } from "react";
import { cabin, type Plan } from "./core/plan";
import { parseProject, serialize, type Portable } from "./io/project";
import {
  createRemoteProject,
  pushLinkedProject,
  requestProject,
  syncAvailable,
  LibraryUnavailable,
  StaleProjectRevision,
} from "./remoteSync";
import type { Bookmark } from "./render/bookmarks";
import type { Site } from "./world/World";
export type Link = { id: string; revision: number };
export type Draft = Portable & {
  bookmarks?: (Bookmark | null)[];
  remote?: Link;
  /** Canonical portable snapshot last confirmed by the server. */
  syncBody?: string;
  pendingBody?: string;
  /** Stable target UUID for retrying the cabin's first remote creation. */
  syncId?: string;
  site?: Site;
  id: string;
  name: string;
  plan: Plan;
  revision: number;
  done: Set<string>;
};
const store = createStore("plancraft-v1", "drafts");
const cabinName = "Waldhütte";
const syncFlights = new Map<string, Promise<void>>();
function withDraftLock<T>(
  id: string,
  operation: () => Promise<T>,
  signal?: AbortSignal,
) {
  const queued = () => withSyncFlight(id, operation);
  if (typeof navigator !== "undefined" && navigator.locks)
    return navigator.locks.request(`plancraft-sync:${id}`, { signal }, queued);
  return queued();
}
function withSyncFlight<T>(
  id: string,
  operation: () => Promise<T>,
): Promise<T> {
  const prior = syncFlights.get(id) ?? Promise.resolve();
  const flight = prior.catch(() => {}).then(operation);
  const queued = flight.then(
    () => undefined,
    () => undefined,
  );
  syncFlights.set(id, queued);
  void queued.finally(() => {
    if (syncFlights.get(id) === queued) syncFlights.delete(id);
  });
  return flight;
}
/** Upload every existing local user draft without opening it. The bundled cabin is
 * deliberately excluded unless it has an actual pending edit. */
export async function migrateLocalDrafts() {
  if (!syncAvailable() || !navigator.onLine) return;
  const ids = (await keys<string>(store)).filter(
    (id) => !id.startsWith("name:") && !["active"].includes(id),
  );
  for (const id of ids) {
    try {
      if (id === "cabin") {
        const draft = await get<Draft>(id, store);
        if (!draft?.syncId || !draft.pendingBody) continue;
      }
      await syncLocalDraft(id);
    } catch {
      // A failed draft must not block retries for the rest of the library.
    }
  }
}
async function syncLocalDraft(id: string) {
  return withDraftLock(id, async () => {
    const draft = await get<Draft>(id, store);
    if (!draft) return;
    if (id === "cabin" && !draft.remote && !draft.syncId) return;
    const body =
      draft.pendingBody ?? (!draft.remote ? portableBody(draft) : undefined);
    const result = (status: string) => ({ revision: draft.revision, status });
    const synced = (link: Link) =>
      result(`Gespeichert · synchronisiert Revision ${link.revision}`);
    if (!body || body === draft.syncBody)
      return draft.remote ? synced(draft.remote) : undefined;
    try {
      const link = draft.remote
        ? await pushPending(draft.remote, body, draft.syncBody)
        : await createRemoteProject(fetch, draft.syncId ?? draft.id, body);
      await update<Draft>(
        id,
        (current) => {
          if (
            !current ||
            current.remote?.id !== draft.remote?.id ||
            current.remote?.revision !== draft.remote?.revision
          )
            return current!;
          return {
            ...current,
            remote: link,
            syncBody: body,
            pendingBody:
              current.pendingBody === body ? undefined : current.pendingBody,
          };
        },
        store,
      );
      return synced(link);
    } catch (e) {
      if (e instanceof LibraryUnavailable && !draft.remote) return undefined;
      return result(
        e instanceof Error && e.message.startsWith("Konflikt")
          ? e.message
          : "Lokal gespeichert · noch nicht synchronisiert",
      );
    }
  });
}
export async function projects() {
  const index = (await keys<string>(store)).filter((k) =>
    k.startsWith("name:"),
  );
  const result = await Promise.all(
    index.map(async (k) => {
      const id = k.slice(5);
      const draft = await get<Draft>(id, store);
      return {
        id,
        name: (await get<string>(k, store)) ?? "Projekt",
        ...(draft?.remote ? { remote: draft.remote } : {}),
      };
    }),
  );
  const cabinDraft = await get<Draft>("cabin", store);
  return [
    {
      id: "cabin",
      name: cabinName,
      ...(cabinDraft?.remote ? { remote: cabinDraft.remote } : {}),
    },
    ...result,
  ].sort(
    (a, b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id),
  );
}
export async function create(name: string, project?: Portable, remote?: Link) {
  const id = crypto.randomUUID();
  const draft: Draft = {
    id,
    name,
    plan: new Map(),
    done: new Set(),
    revision: 1,
  };
  if (project) {
    draft.remote = remote;
    draft.plan = project.plan;
    draft.done = project.done;
    draft.packed = project.packed;
    draft.source = project.source;
    draft.origin = project.origin;
    draft.blueMap = project.blueMap;
    draft.zones = project.zones;
    if (remote) draft.syncBody = serialize({ ...project, name });
  }
  if (!remote) draft.pendingBody = portableBody(draft);
  await setMany(
    [
      [id, draft],
      ["name:" + id, name],
      ["active", id],
    ],
    store,
  );
  return draft;
}
export async function load(id?: string, activate = true): Promise<Draft> {
  const key = id ?? (await get<string>("active", store)) ?? "cabin";
  const d = await get<Draft>(key, store);
  if (d === undefined && key !== "cabin") throw Error("Projekt fehlt");
  if (
    d !== undefined &&
    (!(d?.plan instanceof Map) ||
      !Number.isSafeInteger(d.revision) ||
      (d.packed !== undefined && !(d.packed instanceof Set)) ||
      (d.done !== undefined && !(d.done instanceof Set)))
  )
    throw Error("Ungültiger Entwurf");
  if (id && activate) await set("active", id, store);
  if (!d)
    return {
      id: key,
      name: cabinName,
      plan: cabin(),
      revision: 0,
      done: new Set(),
    };
  return {
    ...d,
    id: key,
    name: d.name ?? cabinName,
    done: d.done ?? new Set(),
  };
}
class Conflict extends Error {}
function portable(
  d: Pick<
    Draft,
    | "name"
    | "plan"
    | "done"
    | "packed"
    | "source"
    | "origin"
    | "blueMap"
    | "zones"
  >,
): Portable {
  return {
    name: d.name,
    plan: d.plan,
    done: d.done,
    packed: d.packed,
    source: d.source,
    origin: d.origin,
    blueMap: d.blueMap,
    zones: d.zones,
  };
}
function portableBody(draft: Draft) {
  try {
    return serialize(portable(draft));
  } catch {
    return undefined;
  }
}
async function fetchProject(entry: Link, signal?: AbortSignal) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      entry.id,
    ) ||
    !Number.isSafeInteger(entry.revision) ||
    entry.revision < 1
  )
    throw Error("Ungültiger Servereintrag");
  const response = await requestProject(fetch, "/api/projects/" + entry.id, {
    signal,
  });
  if (
    !response.ok ||
    !response.headers.get("Content-Type")?.startsWith("application/json")
  )
    throw Error("Serverprojekt nicht verfügbar");
  const body = await response.text();
  const etag = /^"([1-9]\d{0,14})"$/.exec(response.headers.get("ETag") ?? "");
  if (!etag) throw Error("Serverrevision fehlt");
  const latest: Link = {
    id: entry.id,
    revision: Number(etag[1]),
  };
  const project = parseProject(body);
  return { latest, project, syncedBody: serialize(project) };
}
type RemoteProject = Awaited<ReturnType<typeof fetchProject>>;

async function pushPending(link: Link, body: string, base?: string) {
  try {
    return await pushLinkedProject(fetch, link, body);
  } catch (e) {
    if (!(e instanceof StaleProjectRevision)) throw e;
    const remote = await fetchProject(link);
    // A previous write may have succeeded even though its response was lost.
    if (remote.syncedBody === body) return remote.latest;
    if (remote.syncedBody !== base) throw e;
    // The revision changed, but the project contents did not.
    return pushLinkedProject(fetch, remote.latest, body);
  }
}

export class ProjectConflict extends Error {
  constructor(
    readonly localId: string,
    readonly localRevision: number,
    readonly remote: Link,
  ) {
    super(
      "Konflikt – beide Stände wurden geändert oder der gemeinsame Ausgangsstand fehlt",
    );
  }
}

async function acceptRemote(
  id: string,
  revision: number,
  remote: RemoteProject,
) {
  await update<Draft>(
    id,
    (current) => {
      if (!current) throw Error("Projekt fehlt");
      if (current.revision !== revision)
        throw new ProjectConflict(id, current.revision, remote.latest);
      return {
        ...current,
        ...remote.project,
        packed: remote.project.packed,
        blueMap: remote.project.blueMap,
        id,
        remote: remote.latest,
        syncBody: remote.syncedBody,
        pendingBody: undefined,
        revision: revision + 1,
      };
    },
    store,
  );
  await set("name:" + id, remote.project.name, store);
  return load(id);
}

export async function resolveProjectConflict(
  conflict: ProjectConflict,
  choice: "server" | "mine",
): Promise<Draft> {
  return withDraftLock(conflict.localId, async () => {
    const remote = await fetchProject(conflict.remote);
    const existing = await load(conflict.localId, false);
    if (existing.remote?.id !== remote.latest.id)
      throw Error("Projektverknüpfung geändert");
    if (
      existing.revision !== conflict.localRevision ||
      remote.latest.revision !== conflict.remote.revision
    )
      throw new ProjectConflict(existing.id, existing.revision, remote.latest);
    if (choice === "server")
      return acceptRemote(existing.id, existing.revision, remote);

    const body = serialize(portable(existing));
    let latest = remote.latest;
    if (body !== remote.syncedBody) {
      try {
        latest = await pushLinkedProject(fetch, remote.latest, body);
      } catch (e) {
        if (!(e instanceof StaleProjectRevision)) throw e;
        const fresh = await fetchProject(remote.latest);
        throw new ProjectConflict(existing.id, existing.revision, fresh.latest);
      }
    }
    // Keep edits saved in another tab while the PUT was in flight queued.
    await update<Draft>(
      existing.id,
      (current) => {
        if (!current) throw Error("Projekt fehlt");
        return {
          ...current,
          remote: latest,
          syncBody: body,
          pendingBody:
            current.revision === existing.revision
              ? undefined
              : current.pendingBody,
        };
      },
      store,
    );
    return load(existing.id);
  });
}

export async function openRemote(
  entry: Link,
  signal?: AbortSignal,
): Promise<Draft> {
  const all = await projects();
  const localId = all.find((p) => p.remote?.id === entry.id)?.id;
  return withDraftLock(
    localId ?? entry.id,
    async () => {
      const remote = await fetchProject(entry, signal);
      const { latest, project, syncedBody } = remote;
      if (localId) {
        const existing = await get<Draft>(localId, store);
        if (!existing) throw Error("Lokaler Entwurf fehlt");
        const oldLink = existing.remote;
        if (oldLink?.revision === latest.revision) return load(localId);
        const localBody = portableBody(existing);
        if (syncedBody === existing.syncBody && localBody !== syncedBody)
          return load(localId); // Mounting the editor retries the queued change.
        const clean =
          !!localBody &&
          (localBody === existing.syncBody || localBody === syncedBody);
        if (!clean)
          throw new ProjectConflict(localId, existing.revision, latest);
        return acceptRemote(localId, existing.revision, remote);
      }
      const draft: Draft = {
        ...project,
        id: entry.id,
        remote: latest,
        syncBody: syncedBody,
        revision: 1,
      };
      // Use the remote UUID as the local key so concurrent menu opens converge on one record.
      await update<Draft>(entry.id, (current) => current ?? draft, store);
      const saved = await get<Draft>(entry.id, store);
      if (!saved) throw Error("Lokaler Entwurf konnte nicht angelegt werden");
      if (saved.remote?.id !== entry.id)
        throw Error("Konflikt – lokale Projekt-ID belegt");
      await set("name:" + entry.id, saved.name, store);
      return load(saved.id);
    },
    signal,
  );
}
export function useSave(
  initial: Draft,
  plan: Plan,
  done: Set<string>,
  origin: Draft["origin"],
  site?: Site,
  zones?: Draft["zones"],
  packed?: Set<string>,
  blueMap?: Draft["blueMap"],
  bookmarks?: Draft["bookmarks"],
) {
  const snapshot = useMemo(
    () => ({ plan, done, origin, site, zones, packed, blueMap, bookmarks }),
    [plan, done, origin, site, zones, packed, blueMap, bookmarks],
  );
  const localQueue = useRef(Promise.resolve());
  const revision = useRef(initial.revision);
  const last = useRef(snapshot);
  const schedule = useRef(() => {});
  const [local, reportLocal] = useState({
    snapshot,
    status: initial.revision ? "Gespeichert" : "Lokal",
  });
  const [cloud, reportCloud] = useState<{ revision: number; status: string }>();

  useEffect(() => {
    let mounted = true;
    let running = false;
    let again = false;
    const publish = (revision: number, status: string) => {
      if (mounted) reportCloud({ revision, status });
    };
    async function retry() {
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        do {
          again = false;
          if (!syncAvailable() || !navigator.onLine) break;
          const result = await syncLocalDraft(initial.id);
          if (result) publish(result.revision, result.status);
        } while (again && mounted);
      } catch {
        publish(
          revision.current,
          "Lokal gespeichert · noch nicht synchronisiert",
        );
      } finally {
        running = false;
      }
    }
    schedule.current = () => {
      void retry();
    };
    const resume = () => schedule.current();
    const visible = () => {
      if (!document.hidden) resume();
    };
    const events = ["online", "focus"];
    events.forEach((ev) => window.addEventListener(ev, resume));
    document.addEventListener("visibilitychange", visible);
    resume();
    return () => {
      mounted = false;
      schedule.current = () => {};
      events.forEach((ev) => window.removeEventListener(ev, resume));
      document.removeEventListener("visibilitychange", visible);
    };
  }, [initial.id]);

  useEffect(() => {
    const prior = last.current;
    if (prior === snapshot) return;
    last.current = snapshot;
    const portableChange =
      prior.plan !== plan ||
      prior.done !== done ||
      prior.origin !== origin ||
      prior.packed !== packed ||
      prior.blueMap !== blueMap ||
      prior.zones !== zones;
    localQueue.current = localQueue.current.then(async () => {
      try {
        await update<Draft>(
          initial.id,
          (current) => {
            if ((current?.revision ?? 0) !== revision.current)
              throw new Conflict();
            const next = {
              ...(current ?? initial),
              ...snapshot,
              revision: revision.current + 1,
            };
            if (portableChange) {
              const body = portableBody(next);
              next.pendingBody = body;
              if (body && !next.remote && next.id === "cabin")
                next.syncId ??= crypto.randomUUID();
            }
            return next;
          },
          store,
        );
        revision.current++;
        reportLocal({ snapshot, status: "Gespeichert" });
        schedule.current();
      } catch (e) {
        reportLocal({
          snapshot,
          status:
            e instanceof Conflict
              ? "Konflikt – nicht gespeichert"
              : "Speicherfehler – nicht gespeichert",
        });
      }
    });
  }, [snapshot]);

  if (local.snapshot !== snapshot) return "Speichert …";
  if (local.status === "Gespeichert" && cloud?.revision === revision.current)
    return cloud.status;
  return local.status;
}

import { createStore, get, update, keys, set, setMany } from "idb-keyval";
import { useEffect, useMemo, useRef, useState } from "react";
import { cabin, type Plan } from "./core/plan";
import { parseProject, serialize, type Portable } from "./io/project";
import {
  createRemoteProject,
  pushLinkedProject,
  savedSyncKey,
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
  ];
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
    "name" | "plan" | "done" | "packed" | "source" | "origin" | "zones"
  >,
): Portable {
  return {
    name: d.name,
    plan: d.plan,
    done: d.done,
    packed: d.packed,
    source: d.source,
    origin: d.origin,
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
export async function openRemote(entry: Link): Promise<Draft> {
  const key = savedSyncKey();
  if (!key) throw Error("Sync nicht eingerichtet");
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      entry.id,
    ) ||
    !Number.isSafeInteger(entry.revision) ||
    entry.revision < 1
  )
    throw Error("Ungültiger Servereintrag");
  const response = await fetch("/api/projects/" + entry.id, {
    mode: "same-origin",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers: { Authorization: "Bearer " + key },
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 401) throw Error("Sync-Schlüssel abgelehnt");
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
  const all = await projects();
  const localId = all.find((p) => p.remote?.id === entry.id)?.id;
  if (localId) {
    const existing = await get<Draft>(localId, store);
    if (!existing) throw Error("Lokaler Entwurf fehlt");
    const oldLink = existing.remote;
    if (oldLink?.revision === latest.revision) return load(localId);
    const localBody = portableBody(existing);
    const syncedBody = serialize(project);
    const clean =
      !!localBody &&
      (localBody === existing.syncBody || localBody === syncedBody);
    if (!clean)
      throw Error(
        "Konflikt – lokale Änderungen oder unbekannter Altstand bleiben erhalten",
      );
    const expected = existing.revision;
    await update<Draft>(
      localId,
      (current) => {
        if (!current || current.revision !== expected)
          throw new Error("Konflikt – lokaler Entwurf wurde geändert");
        return {
          ...current,
          ...project,
          id: localId,
          remote: latest,
          syncBody: syncedBody,
          pendingBody: undefined,
          revision: current.revision + 1,
        };
      },
      store,
    );
    await set("name:" + localId, project.name, store);
    return load(localId);
  }
  const draft: Draft = {
    ...project,
    id: entry.id,
    remote: latest,
    syncBody: serialize(project),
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
}
export function useSave(
  initial: Draft,
  plan: Plan,
  done: Set<string>,
  origin: Draft["origin"],
  site?: Site,
  zones?: Draft["zones"],
  packed?: Set<string>,
  bookmarks?: Draft["bookmarks"],
) {
  const snapshot = useMemo(
    () => ({ plan, done, origin, site, zones, packed, bookmarks }),
    [plan, done, origin, site, zones, packed, bookmarks],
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
          const key = savedSyncKey();
          if (!key) {
            if (mounted) reportCloud(undefined);
            break;
          }
          const draft = await get<Draft>(initial.id, store);
          if (!mounted || !draft || key !== savedSyncKey()) break;
          const preexisting = !draft.remote && initial.id !== "cabin";
          const body =
            draft.pendingBody ??
            (preexisting ? portableBody(draft) : undefined);
          if (!body) break;
          if (body === draft.syncBody) {
            await update<Draft>(
              draft.id,
              (current) =>
                current?.pendingBody === body && current.syncBody === body
                  ? { ...current, pendingBody: undefined }
                  : current!,
              store,
            );
            if (draft.remote)
              publish(
                draft.revision,
                `Gespeichert · synchronisiert Revision ${draft.remote.revision}`,
              );
            continue;
          }
          try {
            const link = draft.remote
              ? await pushLinkedProject(fetch, key, draft.remote, body)
              : await createRemoteProject(
                  fetch,
                  key,
                  draft.syncId ?? draft.id,
                  body,
                );
            await update<Draft>(
              draft.id,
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
                    current.pendingBody === body
                      ? undefined
                      : current.pendingBody,
                };
              },
              store,
            );
            if (key === savedSyncKey())
              publish(
                draft.revision,
                `Gespeichert · synchronisiert Revision ${link.revision}`,
              );
          } catch (e) {
            publish(
              draft.revision,
              e instanceof Error && e.message.startsWith("Konflikt")
                ? e.message
                : "Lokal gespeichert · noch nicht synchronisiert",
            );
          }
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
    const events = ["online", "focus", "plancraft-sync-changed", "storage"];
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

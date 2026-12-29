import { createStore, get, update, keys, set, setMany } from "idb-keyval";
import { useEffect, useMemo, useRef, useState } from "react";
import { cabin, type Plan } from "./core/plan";
import type { Portable } from "./io/project";
import type { Bookmark } from "./render/bookmarks";
import type { Site } from "./world/World";
export type Link = { id: string; revision: number };
export type Draft = Portable & {
  bookmarks?: (Bookmark | null)[];
  remote?: Link;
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
    index.map(async (k) => ({
      id: k.slice(5),
      name: (await get<string>(k, store)) ?? "Projekt",
    })),
  );
  return [{ id: "cabin", name: cabinName }, ...result];
}
export async function create(name: string, project?: Portable, remote?: Link) {
  const id = crypto.randomUUID(),
    draft: Draft = { id, name, plan: new Map(), done: new Set(), revision: 1 };
  if (project) {
    draft.remote = remote;
    draft.plan = project.plan;
    draft.done = project.done;
    draft.packed = project.packed;
    draft.source = project.source;
    draft.origin = project.origin;
    draft.zones = project.zones;
  }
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
export function useSave(
  initial: Draft,
  plan: Plan,
  done: Set<string>,
  origin: Draft["origin"],
  site?: Site,
  zones?: Draft["zones"],
  remote?: Link,
  packed?: Set<string>,
  bookmarks?: Draft["bookmarks"],
) {
  // A prior transaction cannot attest to a later render, even before effects run.
  const snapshot = useMemo(
    () => ({ plan, done, origin, site, zones, remote, packed, bookmarks }),
    [plan, done, origin, site, zones, remote, packed, bookmarks],
  );
  const queue = useRef(Promise.resolve()),
    revision = useRef(initial.revision),
    previous = useRef(snapshot);
  const [result, report] = useState({
    snapshot,
    status: initial.revision ? "Gespeichert" : "Lokal",
  });
  useEffect(() => {
    if (previous.current === snapshot) return;
    previous.current = snapshot;
    queue.current = queue.current.then(async () => {
      try {
        await update<Draft>(
          initial.id,
          (current) => {
            if ((current?.revision ?? 0) !== revision.current)
              throw new Conflict();
            return {
              ...initial,
              plan,
              done,
              origin,
              site,
              zones,
              remote,
              packed,
              bookmarks,
              revision: revision.current + 1,
            };
          },
          store,
        );
        revision.current++;
        report({ snapshot, status: "Gespeichert" });
      } catch (e) {
        report({
          snapshot,
          status:
            e instanceof Conflict
              ? "Konflikt – nicht gespeichert"
              : "Speicherfehler – nicht gespeichert",
        });
      }
    });
  }, [snapshot]);
  return snapshot === result.snapshot ? result.status : "Speichert …";
}

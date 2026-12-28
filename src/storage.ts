import { createStore, get, update } from "idb-keyval";
import { useEffect, useRef, useState } from "react";
import { cabin, type Plan } from "./core/plan";
export type Draft = { plan: Plan; revision: number; done: Set<string> };
const store = createStore("plancraft-v1", "drafts");
const key = "cabin";
export async function load(): Promise<Draft> {
  const d = await get<Draft>(key, store);
  if (d === undefined) return { plan: cabin(), revision: 0, done: new Set() };
  if (!(d?.plan instanceof Map) || !Number.isSafeInteger(d.revision))
    throw Error("Ungültiger Entwurf");
  return { ...d, done: d.done ?? new Set() };
}
class Conflict extends Error {}
export function useSave(initial: Draft, plan: Plan, done: Set<string>) {
  const queue = useRef(Promise.resolve()),
    revision = useRef(initial.revision),
    previous = useRef({ plan: initial.plan, done: initial.done });
  const [status, setStatus] = useState(
    initial.revision ? "Gespeichert" : "Lokal",
  );
  useEffect(() => {
    if (previous.current.plan === plan && previous.current.done === done)
      return;
    const snapshot = { plan, done };
    previous.current = snapshot;
    setStatus("Speichert …");
    queue.current = queue.current.then(async () => {
      try {
        await update<Draft>(
          key,
          (current) => {
            if ((current?.revision ?? 0) !== revision.current)
              throw new Conflict();
            return { plan, done, revision: revision.current + 1 };
          },
          store,
        );
        revision.current++;
        if (snapshot === previous.current) setStatus("Gespeichert");
      } catch (e) {
        setStatus(
          e instanceof Conflict
            ? "Konflikt – nicht gespeichert"
            : "Speicherfehler – nicht gespeichert",
        );
      }
    });
  }, [plan, done]);
  return status;
}

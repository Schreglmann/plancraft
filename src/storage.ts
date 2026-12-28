import { createStore, get, update } from "idb-keyval";
import { useEffect, useRef, useState } from "react";
import { cabin, type Plan } from "./core/plan";
export type Draft = { plan: Plan; revision: number };
const store = createStore("plancraft-v1", "drafts");
const key = "cabin";
export async function load(): Promise<Draft> {
  const d = await get<Draft>(key, store);
  if (d === undefined) return { plan: cabin(), revision: 0 };
  if (!(d?.plan instanceof Map) || !Number.isSafeInteger(d.revision))
    throw Error("Ungültiger Entwurf");
  return d;
}
class Conflict extends Error {}
export function useSave(initial: Draft, plan: Plan) {
  const queue = useRef(Promise.resolve()),
    revision = useRef(initial.revision),
    previous = useRef(initial.plan);
  const [status, setStatus] = useState(
    initial.revision ? "Gespeichert" : "Lokal",
  );
  useEffect(() => {
    if (previous.current === plan) return;
    previous.current = plan;
    setStatus("Speichert …");
    queue.current = queue.current.then(async () => {
      try {
        await update<Draft>(
          key,
          (current) => {
            if ((current?.revision ?? 0) !== revision.current)
              throw new Conflict();
            return { plan, revision: revision.current + 1 };
          },
          store,
        );
        revision.current++;
        if (plan === previous.current) setStatus("Gespeichert");
      } catch (e) {
        setStatus(
          e instanceof Conflict
            ? "Konflikt – nicht gespeichert"
            : "Speicherfehler – nicht gespeichert",
        );
      }
    });
  }, [plan]);
  return status;
}

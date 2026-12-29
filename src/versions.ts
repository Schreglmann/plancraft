import { createStore, get, update } from "idb-keyval";
import { parseProject, serialize, type Portable } from "./io/project";
import { create, type Draft } from "./storage";

const store = createStore("plancraft-history-v1", "checkpoints");
export const versionLimit = 5;
export const labelLimit = 70;
const byteLimit = 16 * 1024 * 1024;
export type Version = {
  id: string;
  label: string;
  date: number;
  bytes: number;
};
type Checkpoint = Version & { json: string };
const summary = ({ id, label, date, bytes }: Checkpoint): Version => ({
  id,
  label,
  date,
  bytes,
});

export async function listVersions(projectId: string): Promise<Version[]> {
  return ((await get<Checkpoint[]>(projectId, store)) ?? []).map(summary);
}

export async function saveVersion(
  project: Portable & Pick<Draft, "id">,
  raw: string,
): Promise<Version> {
  const label = raw.trim();
  if (!label || label.length > labelLimit)
    throw Error("Ungültiger Versionsname");
  const json = serialize(project);
  const bytes = new TextEncoder().encode(json).length;
  const version = {
    id: crypto.randomUUID(),
    label,
    date: Date.now(),
    bytes,
    json,
  };
  await update<Checkpoint[]>(
    project.id,
    (items = []) => {
      if (items.length >= versionLimit)
        throw Error(`Maximal ${versionLimit} Sicherungspunkte je Projekt`);
      if (bytes + items.reduce((sum, item) => sum + item.bytes, 0) > byteLimit)
        throw Error("Sicherungspunkte überschreiten 16 MiB je Projekt");
      return [version, ...items];
    },
    store,
  );
  return summary(version);
}

export async function restoreVersion(
  projectId: string,
  versionId: string,
): Promise<Draft> {
  const entry = (await get<Checkpoint[]>(projectId, store))?.find(
    (item) => item.id === versionId,
  );
  if (!entry) throw Error("Sicherungspunkt fehlt");
  const project = parseProject(entry.json);
  return create(`${project.name.slice(0, 430)} · ${entry.label}`, project);
}

export async function removeVersion(projectId: string, versionId: string) {
  await update<Checkpoint[]>(
    projectId,
    (items = []) => items.filter((item) => item.id !== versionId),
    store,
  );
}

import { useState } from "react";
import { create, type Draft, type Link } from "./storage";
import { parseProject, serialize, type Portable } from "./io/project";
type Entry = Link & { name: string };
function valid(v: Link) {
  return (
    v &&
    typeof v.id === "string" &&
    /^[a-f0-9-]{36}$/.test(v.id) &&
    Number.isSafeInteger(v.revision) &&
    v.revision > 0
  );
}
export function Sync({
  current,
  remote,
  link,
  busy,
  show,
  localStatus,
}: {
  current: Portable;
  remote?: Link;
  link: (v: Link) => void;
  busy: (v: boolean) => void;
  show: (d: Draft) => void;
  localStatus: string;
}) {
  const [key, setKey] = useState(""),
    [list, setList] = useState<Entry[]>(),
    [notice, report] = useState(""),
    [error, warn] = useState("");
  const disconnect = () => {
    setList(undefined);
    setKey("");
    report("");
    warn("");
  };
  async function request(suffix = "", init: RequestInit = {}) {
    const response = await fetch("/api/projects" + suffix, {
      ...init,
      headers: { Authorization: "Bearer " + key, ...init.headers },
      mode: "same-origin",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 401) throw Error("Schlüssel abgelehnt");
    if (response.status === 412 && init.method === "PUT") {
      // Refresh only the visible catalog. Never adopt the winner's revision as our own.
      let hint = "Aktuellen Stand als Kopie öffnen oder separat anlegen.";
      try {
        await refresh();
      } catch {
        hint = "Liste nicht erreichbar. Später neu laden.";
      }
      throw Error(
        "Konflikt: Serverstand geändert. Lokal bleibt alles erhalten. " + hint,
      );
    }
    if (
      !response.ok ||
      !response.headers.get("Content-Type")?.startsWith("application/json")
    )
      throw Error("Abgleich nicht verfügbar oder Projekt abgelehnt");
    return response;
  }
  async function run(action: () => Promise<void>) {
    busy(true);
    report("");
    warn("");
    try {
      await action();
    } catch (e) {
      warn(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Übertragung nicht bestätigt. Vor erneutem Senden Liste prüfen.",
      );
    } finally {
      busy(false);
    }
  }
  async function refresh() {
    if (!/^[a-f0-9]{64}$/.test(key))
      throw Error("64 kleine Hex-Zeichen erforderlich");
    const entries = await (await request()).json();
    if (
      !Array.isArray(entries) ||
      !entries.every((e) => valid(e) && typeof e.name === "string")
    )
      throw Error("Ungültige Serverliste");
    setList(entries);
  }
  async function upload(target?: Link) {
    const response = await request(target ? "/" + target.id : "", {
      method: target ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(target ? { "If-Match": `"${target.revision}"` } : {}),
      },
      body: serialize(current),
    });
    const ref: Link = await response.json();
    if (
      !valid(ref) ||
      ref.revision !== (target?.revision ?? 0) + 1 ||
      (target && ref.id !== target.id)
    )
      throw Error("Revision nicht bestätigt");
    const { id, revision } = ref;
    link({ id, revision });
    setList([
      { id, revision, name: current.name },
      ...(list ?? []).filter((e) => e.id !== id),
    ]);
    report("Gesendet · Revision " + revision);
  }
  async function download(id: string) {
    const response = await request("/" + id);
    const revision = Number(
      response.headers.get("etag")?.match(/^"(\d+)"$/)?.[1],
    );
    if (!valid({ id, revision })) throw Error("Serverrevision fehlt");
    const project = parseProject(await response.text());
    show(await create(project.name, project, { id, revision }));
  }
  return (
    <details className="sponge sync">
      <summary>Geräteabgleich</summary>
      <small>
        Private Bibliothek auf diesem Server. Nur Anlegen oder Aktualisieren
        überträgt den Plan, inklusive Fortschritt, Weltursprung und Importdaten.
        Kein Terrain.
      </small>
      {!list ? (
        <>
          <label>
            Sync-Schlüssel
            <input
              type="password"
              autoComplete="off"
              value={key}
              maxLength={64}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <button onClick={() => run(refresh)}>Verbinden</button>
        </>
      ) : (
        <>
          <div className="row">
            <b>Verbunden</b>
            <button onClick={disconnect}>Trennen</button>
          </div>
          {remote && (
            <small>
              Lokale Basis · Revision {remote.revision} ·{" "}
              {remote.id.slice(0, 8)}
            </small>
          )}
          <fieldset
            disabled={
              localStatus === "Speichert …" || localStatus.includes("nicht")
            }
          >
            {remote && (
              <button
                className="primary"
                onClick={() => run(() => upload(remote))}
              >
                Serverstand aktualisieren
              </button>
            )}
            <button onClick={() => run(() => upload())}>
              {remote ? "Separat anlegen" : "Als Serverprojekt anlegen"}
            </button>
            {notice && (
              <p role="status">
                {localStatus === "Speichert …"
                  ? "Server bestätigt · Speichert lokal …"
                  : notice}
              </p>
            )}
            <div className="row">
              <b>Als lokale Kopie öffnen</b>
              <button onClick={() => run(refresh)}>Liste laden</button>
            </div>
            {list.map((e) => (
              <button
                className="entry"
                key={e.id}
                onClick={() => run(() => download(e.id))}
              >
                {e.name} · Revision {e.revision} · {e.id.slice(0, 8)}
              </button>
            ))}
          </fieldset>
          {localStatus.includes("nicht") && (
            <p role="alert">{localStatus} – lokale Verknüpfung prüfen.</p>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

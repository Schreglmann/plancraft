import { useEffect, useRef, useState } from "react";
import { Versions } from "./Versions";
import { Sync } from "./Sync";
import { remoteEntries, savedSyncKey, SYNC_KEY } from "./remoteSync";
import { useOffline } from "./offline";
import { schematic } from "./io/schem";
import {
  FileUp,
  X,
  Plus,
  Download,
  Upload,
  Copy,
  Archive,
  History,
  Cloud,
} from "lucide-react";
import {
  projects,
  create,
  load,
  openRemote,
  migrateLocalDrafts,
  type Draft,
} from "./storage";
import Importer from "./io/import.worker?worker&inline";
import { bounds, type Plan } from "./core/plan";
import { color } from "./core/registry";
import { serialize, type Portable } from "./io/project";
function draw(c: HTMLCanvasElement, plan: Plan) {
  const blocks = [...plan.values()],
    { min, max } = bounds(blocks),
    width = max.x - min.x + 1,
    length = max.z - min.z + 1;
  const g = c.getContext("2d")!,
    scale = Math.min(c.width / width, c.height / length);
  g.clearRect(0, 0, c.width, c.height);
  for (const b of blocks.sort((a, b) => a.y - b.y)) {
    g.fillStyle = color(b.id);
    g.fillRect(
      (c.width - width * scale) / 2 + (b.x - min.x) * scale,
      (c.height - length * scale) / 2 + (b.z - min.z) * scale,
      Math.max(1, scale),
      Math.max(1, scale),
    );
  }
}
function Thumbnail({ id }: { id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    let disposed = false;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      load(id, false)
        .then((d) => {
          if (!disposed) draw(el, d.plan);
        })
        .catch(() => {
          el.title = "Vorschau nicht verfügbar";
        });
    });
    observer.observe(el);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, [id]);
  return <canvas aria-hidden ref={canvas} width={64} height={64} />;
}
function Preview({ bp }: { bp: Portable }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    blocks = [...bp.plan.values()],
    { min, max } = bounds(blocks),
    width = max.x - min.x + 1,
    length = max.z - min.z + 1;
  useEffect(() => draw(canvas.current!, bp.plan), [bp]);
  return (
    <>
      <canvas
        ref={canvas}
        width={600}
        height={240}
        aria-label="Vorschau von oben"
      />
      <p>
        {blocks.length.toLocaleString("de")} Blocks · {width} ×{" "}
        {max.y - min.y + 1} × {length} · {bp.source?.regions.length ?? 0}{" "}
        Region(en)
      </p>
      <small>
        {bp.source?.format ?? "Plancraft"} v{bp.source?.version ?? 1} ·
        DataVersion {bp.source?.dataVersion ?? "unbekannt"} ·{" "}
        {bp.source?.regions.reduce((a, r) => a + r.blockEntities.length, 0) ??
          0}{" "}
        Block Entities
      </small>
      {bp.source && bp.source.unknown.length > 0 && (
        <p>
          {bp.source.unknown.length} Typen ohne registriertes Modell (violett).
          Materialbedarf teilweise geschätzt.
        </p>
      )}
    </>
  );
}
export function Projects({
  localStatus,
  current,
  close,
  show,
}: {
  localStatus: string;
  current: Portable & Pick<Draft, "id">;
  close: () => void;
  show: (d: Draft) => void;
}) {
  const offline = useOffline();
  const [version, setVersion] = useState(
    String(current.source?.dataVersion ?? ""),
  );
  const dialog = useRef<HTMLDialogElement>(null),
    importPanel = useRef<HTMLDetailsElement>(null),
    [list, setList] = useState<Awaited<ReturnType<typeof projects>>>([]),
    [shared, setShared] = useState<Awaited<ReturnType<typeof remoteEntries>>>(
      [],
    ),
    [key, setKey] = useState(savedSyncKey),
    [sharedUnavailable, setSharedUnavailable] = useState(false),
    [localAlternative, setLocalAlternative] = useState<{
      id: string;
      reason: string;
    }>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [file, setFile] = useState<File>(),
    [bp, setBp] = useState<Portable>(),
    [name, setName] = useState(""),
    [saving, setSaving] = useState(false),
    [versionsOpened, setVersionsOpened] = useState(false);
  const locked = saving || localStatus === "Speichert …";
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  useEffect(() => {
    let active = true;
    let generation = 0;
    const refresh = () => {
      const current = ++generation;
      if (key) void migrateLocalDrafts(key);
      const valid = () => active && generation === current;
      projects()
        .then((items) => {
          if (valid()) setList(items);
        })
        .catch(() => {
          if (valid()) setError("Projektliste nicht lesbar");
        });
      if (key)
        remoteEntries(key)
          .then((entries) => {
            if (valid()) {
              setShared(entries);
              setSharedUnavailable(false);
            }
          })
          .catch(() => {
            if (valid()) setSharedUnavailable(true);
          });
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [key, localStatus]);
  async function connect(token: string) {
    const entries = await remoteEntries(token);
    localStorage.setItem(SYNC_KEY, token);
    await migrateLocalDrafts(token);
    setShared(entries);
    setKey(token);
    window.dispatchEvent(new Event("plancraft-sync-changed"));
  }
  function disconnect() {
    try {
      localStorage.removeItem(SYNC_KEY);
    } catch {
      setError("Verbindung konnte nicht entfernt werden.");
      return;
    }
    setKey("");
    setShared([]);
    setSharedUnavailable(false);
    window.dispatchEvent(new Event("plancraft-sync-changed"));
  }
  useEffect(() => {
    if (!file) return;
    let worker: Worker;
    try {
      worker = new Importer();
    } catch {
      setError("Import-Worker nicht verfügbar");
      setBusy(false);
      return;
    }
    const stop = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const finish = (message: string) => {
      stop();
      setBusy(false);
      setError(message);
    };
    const timer = setTimeout(() => finish("Import dauert zu lange"), 20000);
    worker.onerror = () => finish("Datei nicht lesbar");
    worker.onmessage = ({ data }) => {
      finish(data.error ?? "");
      setBp(data.bp);
    };
    worker.postMessage(file);
    return stop;
  }, [file]);
  function saveFile(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  async function sponge() {
    setSaving(true);
    setError("");
    try {
      const bytes = await schematic(current, Number(version));
      saveFile(
        new Blob([bytes], { type: "application/octet-stream" }),
        "projekt.schem",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }
  function download() {
    try {
      saveFile(
        new Blob([serialize(current)], { type: "application/json" }),
        "projekt.plancraft.json",
      );
    } catch {
      setError("Export fehlgeschlagen: Projekt außerhalb der Formatgrenzen.");
    }
  }
  function select(f?: File) {
    if (!f || locked) return;
    if (importPanel.current) importPanel.current.open = true;
    setError("");
    setBp(undefined);
    setBusy(false);
    setFile(undefined);
    if (!/\.(schem|litematic|json)$/i.test(f.name)) {
      setError("Bitte .schem, .litematic oder .json wählen");
      return;
    }
    setBusy(true);
    setFile(f);
  }
  async function open(action: () => Promise<Draft>, fallbackId?: string) {
    if (locked) return;
    setSaving(true);
    setLocalAlternative(undefined);
    try {
      show(await action());
    } catch (e) {
      if (fallbackId)
        setLocalAlternative({
          id: fallbackId,
          reason:
            e instanceof Error && e.message.startsWith("Konflikt")
              ? "Konflikt: Auf dem Server gibt es einen neueren Stand. Dein lokaler Entwurf wurde nicht überschrieben."
              : "Serverstand nicht verfügbar. Dein lokaler Entwurf ist weiterhin verfügbar.",
        });
      else setError("Projekt konnte nicht gespeichert oder geöffnet werden.");
      setSaving(false);
    }
  }
  const catalog = [
    ...list.map((p) => ({
      kind: "local" as const,
      id: p.id,
      name: p.name,
      local: p,
      remote:
        key && p.remote
          ? (shared.find((e) => e.id === p.remote?.id) ?? p.remote)
          : undefined,
    })),
    ...(key
      ? shared
          .filter((entry) => !list.some((p) => p.remote?.id === entry.id))
          .map((entry) => ({
            kind: "remote" as const,
            id: entry.id,
            name: entry.name,
            entry,
          }))
      : []),
  ];
  const catalogById = new Map<string, (typeof catalog)[number]>();
  for (const item of catalog)
    if (!catalogById.has(item.id)) catalogById.set(item.id, item);
  const orderedCatalog = [...catalogById.values()].sort(
    (a, b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id),
  );
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        select(e.dataTransfer.files[0]);
      }}
    >
      <div className="row">
        <h1>Projekte</h1>
        <button
          aria-label="Projekte schließen"
          disabled={locked}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="project-meta row">
        <small aria-label="Plancraft-Version">
          v{import.meta.env.VITE_PLANCRAFT_VERSION}{" "}
          {import.meta.env.VITE_PLANCRAFT_REVISION.slice(0, 7) || "lokal"}
        </small>
        {offline.visible && (
          <small role="status" aria-label="Offline-Start">
            {offline.status}
          </small>
        )}
        {offline.repair && (
          <button onClick={offline.repair}>Offline-Start reparieren</button>
        )}
      </div>
      <fieldset disabled={locked} className="project-menu">
        <h2 className="project-list-title">Deine Projekte</h2>
        <div className="project-list" aria-label="Projektliste">
          {orderedCatalog.map((item) =>
            item.kind === "local" ? (
              <button
                className="entry"
                key={item.id}
                onClick={() =>
                  item.remote && navigator.onLine
                    ? open(() => openRemote(item.remote!), item.id)
                    : open(() => load(item.id))
                }
              >
                <Thumbnail id={item.id} />
                <span>{item.name}</span>
              </button>
            ) : (
              <button
                key={item.id}
                className="entry"
                onClick={() => open(() => openRemote(item.entry))}
              >
                <Cloud size={24} aria-hidden /> <span>{item.name}</span>
              </button>
            ),
          )}
        </div>
        {localAlternative && (
          <div>
            <p role="alert">{localAlternative.reason}</p>
            <button onClick={() => open(() => load(localAlternative.id))}>
              Lokal gespeicherten Stand öffnen
            </button>
          </div>
        )}
        {key && sharedUnavailable && (
          <small role="status">
            Server nicht erreichbar. Lokal gespeicherte Pläne bleiben verfügbar.
          </small>
        )}
        {import.meta.env.PROD &&
          window.isSecureContext &&
          location.protocol !== "file:" && (
            <Sync connected={!!key} connect={connect} disconnect={disconnect} />
          )}
        <form
          className="row new-project"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) open(() => create(name.trim()));
          }}
        >
          <input
            aria-label="Projektname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Projektname eingeben"
            maxLength={70}
          />
          <button className="primary" disabled={!name.trim()}>
            <Plus /> Neues Projekt
          </button>
        </form>
        <div className="project-primary-actions">
          <details
            ref={importPanel}
            className="project-action"
            onToggle={(e) => {
              if (e.currentTarget.open)
                document
                  .querySelectorAll<HTMLDetailsElement>(
                    "dialog .project-action",
                  )
                  .forEach((item) => {
                    if (item !== e.currentTarget) item.open = false;
                  });
            }}
          >
            <summary>
              <Upload aria-hidden /> Import
            </summary>
            <div className="project-action-content">
              <p>Projektdatei auswählen oder hier ablegen.</p>
              <label className="drop">
                <FileUp aria-hidden /> .schem · .litematic · .json
                <input
                  aria-label="Datei wählen oder hier ablegen"
                  type="file"
                  accept=".schem,.litematic,.json"
                  onChange={(e) => {
                    select(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              {busy && <p>Import wird geprüft …</p>}
              {file && bp && (
                <article>
                  <b>{file.name}</b>
                  <Preview bp={bp} />
                  <button
                    className="primary"
                    onClick={() =>
                      open(() =>
                        create(
                          list.some((p) => p.name === bp.name)
                            ? bp.name.slice(0, 490) + " (Import)"
                            : bp.name,
                          bp,
                        ),
                      )
                    }
                  >
                    Als neues Projekt importieren
                  </button>
                </article>
              )}
            </div>
          </details>
          <details
            className="project-action"
            onToggle={(e) => {
              if (e.currentTarget.open)
                document
                  .querySelectorAll<HTMLDetailsElement>(
                    "dialog .project-action",
                  )
                  .forEach((item) => {
                    if (item !== e.currentTarget) item.open = false;
                  });
            }}
          >
            <summary>
              <Download aria-hidden /> Export
            </summary>
            <div className="project-action-content">
              <p>Projekt sichern oder in ein Minecraft-Format exportieren.</p>
              <button className="project-subaction" onClick={download}>
                <Download aria-hidden /> JSON herunterladen
              </button>
              <details className="sponge">
                <summary>
                  <Archive aria-hidden /> Sponge v3 (.schem)
                </summary>
                <small>
                  Aktueller Plan mit lokalen Koordinaten, ohne Baufortschritt
                  oder Welt. Lücken werden Air: beim Einfügen Air ignorieren, um
                  das Gelände zu schützen. Keine Versionskonvertierung.
                </small>
                <label>
                  Minecraft DataVersion
                  <input
                    type="number"
                    min="1"
                    placeholder="Ganzzahl der Zielversion"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                  />
                </label>
                <button className="primary" onClick={sponge}>
                  .schem herunterladen
                </button>
              </details>
            </div>
          </details>
        </div>
        {error && !file && <p role="alert">{error}</p>}
        <details className="project-secondary">
          <summary>
            <span>
              <History aria-hidden /> Weitere Projektaktionen
            </span>
            <small>Duplizieren · lokale Versionen</small>
          </summary>
          <div className="project-action-content">
            <button
              className="project-subaction"
              onClick={() =>
                open(() =>
                  create(current.name.slice(0, 490) + " (Kopie)", current),
                )
              }
            >
              <Copy aria-hidden /> Duplizieren
            </button>
            <details
              className="versions"
              onToggle={(e) => {
                if (e.currentTarget.open) setVersionsOpened(true);
              }}
            >
              <summary>Lokale Projektversionen</summary>
              {versionsOpened && (
                <Versions project={current} busy={setSaving} open={open} />
              )}
            </details>
          </div>
        </details>
      </fieldset>
    </dialog>
  );
}

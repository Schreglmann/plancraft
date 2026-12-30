import { useEffect, useRef, useState } from "react";
import { Versions } from "./Versions";
import { Sync } from "./Sync";
import type { Link } from "./storage";
import { useOffline } from "./offline";
import { schematic } from "./io/schem";
import { FileUp, X, Plus } from "lucide-react";
import { projects, create, load, type Draft } from "./storage";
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
  remote,
  link,
  localStatus,
  current,
  close,
  show,
}: {
  remote?: Link;
  link: (v: Link) => void;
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
    [list, setList] = useState<{ name: string; id: string }[]>([]),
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
    projects()
      .then(setList)
      .catch(() => setError("Projektliste nicht lesbar"));
  }, []);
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
  async function open(action: () => Promise<Draft>) {
    if (locked) return;
    setSaving(true);
    try {
      show(await action());
    } catch {
      setError("Projekt konnte nicht gespeichert oder geöffnet werden.");
      setSaving(false);
    }
  }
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
      <fieldset disabled={locked}>
        <div className="row">
          <button onClick={download}>JSON exportieren</button>
          <button
            onClick={() =>
              open(() =>
                create(current.name.slice(0, 490) + " (Kopie)", current),
              )
            }
          >
            Duplizieren
          </button>
        </div>
        {import.meta.env.PROD &&
          window.isSecureContext &&
          location.protocol !== "file:" && (
            <Sync
              current={current}
              remote={remote}
              link={link}
              localStatus={localStatus}
              busy={setSaving}
              show={show}
            />
          )}
        <details
          className="sponge versions"
          onToggle={(e) => {
            if (e.currentTarget.open) setVersionsOpened(true);
          }}
        >
          <summary>Lokale Projektversionen</summary>
          {versionsOpened && (
            <Versions project={current} busy={setSaving} open={open} />
          )}
        </details>
        <details className="sponge">
          <summary>Sponge v3 exportieren</summary>
          <small>
            Aktueller Plan mit lokalen Koordinaten, ohne Baufortschritt oder
            Welt. Lücken werden Air: beim Einfügen Air ignorieren, um das
            Gelände zu schützen. Keine Versionskonvertierung.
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
        <label className="drop">
          <FileUp /> Datei wählen oder hier ablegen · .schem / .litematic /
          .json
          <input
            type="file"
            accept=".schem,.litematic,.json"
            onChange={(e) => {
              select(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {busy && <p>Datei wird geprüft …</p>}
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
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) open(() => create(name.trim()));
          }}
        >
          <input
            aria-label="Projektname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Neuer Projektname"
            maxLength={70}
          />
          <button disabled={!name.trim()}>
            <Plus />
            Leer starten
          </button>
        </form>
        {list.map((p) => (
          <button
            className="entry"
            key={p.id}
            onClick={() => open(() => load(p.id))}
          >
            <Thumbnail id={p.id} />
            {p.name}
          </button>
        ))}
      </fieldset>
    </dialog>
  );
}

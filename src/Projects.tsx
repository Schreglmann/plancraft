import { useEffect, useRef, useState } from "react";
import { FileUp, X, FolderOpen, Plus } from "lucide-react";
import { projects, create, load, type Draft } from "./storage";
import Importer from "./io/import.worker?worker&inline";
import { bounds } from "./core/plan";
import { color } from "./core/registry";
import type { Blueprint } from "./io/convert";
function Preview({ bp }: { bp: Blueprint }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    blocks = [...bp.plan.values()],
    { min, max } = bounds(blocks),
    width = max.x - min.x + 1,
    length = max.z - min.z + 1;
  useEffect(() => {
    const c = canvas.current!,
      g = c.getContext("2d")!,
      scale = Math.min(c.width / width, c.height / length);
    g.clearRect(0, 0, c.width, c.height);
    for (const b of blocks.sort((a, b) => a.y - b.y)) {
      g.fillStyle = color(b.id);
      g.fillRect(
        (c.width - width * scale) / 2 + (b.x - min.x) * scale,
        (b.z - min.z) * scale,
        Math.max(1, scale),
        Math.max(1, scale),
      );
    }
  }, [bp]);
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
        {max.y - min.y + 1} × {length} · {bp.regions.length} Region(en)
      </p>
      <small>
        {bp.format} v{bp.version} · DataVersion {bp.dataVersion ?? "unbekannt"}{" "}
        · {bp.regions.reduce((a, r) => a + r.blockEntities.length, 0)} Block
        Entities
      </small>
      {bp.unknown.length > 0 && (
        <p>
          {bp.unknown.length} Typen ohne registriertes Modell (violett).
          Materialbedarf teilweise geschätzt.
        </p>
      )}
    </>
  );
}
export function Projects({
  close,
  show,
}: {
  close: () => void;
  show: (d: Draft) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [list, setList] = useState<{ name: string; id: string }[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [file, setFile] = useState<File>(),
    [bp, setBp] = useState<Blueprint>(),
    [name, setName] = useState(""),
    [saving, setSaving] = useState(false);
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
  function select(f?: File) {
    if (!f || saving) return;
    setError("");
    setBp(undefined);
    setBusy(false);
    setFile(undefined);
    if (!/\.(schem|litematic)$/i.test(f.name)) {
      setError("Bitte .schem oder .litematic wählen");
      return;
    }
    setBusy(true);
    setFile(f);
  }
  async function open(action: () => Promise<Draft>) {
    if (saving) return;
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
        if (!saving) close();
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
          disabled={saving}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <fieldset disabled={saving}>
        <label className="drop">
          <FileUp /> Datei wählen oder hier ablegen · .schem / .litematic
          <input
            type="file"
            accept=".schem,.litematic"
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
              onClick={() => open(() => create(file.name, bp))}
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
            <FolderOpen />
            {p.name}
          </button>
        ))}
      </fieldset>
    </dialog>
  );
}

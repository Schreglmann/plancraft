import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { label } from "./core/registry";
import {
  storeTexture,
  textureBlocks,
  type LocalTextures,
  type TextureBlock,
} from "./render/textures";

export function TextureSettings({
  textures,
  update,
  close,
}: {
  textures: LocalTextures;
  update: (id: TextureBlock, image?: HTMLCanvasElement) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [block, setBlock] = useState<TextureBlock>(textureBlocks[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  async function save(file?: File) {
    setBusy(true);
    setError("");
    try {
      update(block, await storeTexture(block, file));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Textur konnte nicht gespeichert werden.",
      );
    } finally {
      setBusy(false);
    }
  }
  const custom = textures.has(block);
  return (
    <dialog
      ref={dialog}
      aria-label="Lokale Blocktexturen"
      className="positions texture-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <h2>Lokale Blocktexturen</h2>
        <button aria-label="Schließen" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Wähle eine PNG, die du verwenden darfst. Sie bleibt in diesem Browser,
        wird nicht synchronisiert und gilt für alle Projekte. Je Block nutzt
        Plancraft dasselbe Bild auf allen Seiten.
      </p>
      <label>
        Block
        <select
          value={block}
          disabled={busy}
          onChange={(event) => {
            setError("");
            setBlock(event.target.value as TextureBlock);
          }}
        >
          {textureBlocks.map((id) => (
            <option key={id} value={id}>
              {label(id)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {custom ? "PNG-Datei ersetzen" : "PNG-Datei"}
        <input
          aria-label="PNG-Datei"
          type="file"
          accept="image/png,.png"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void save(file);
          }}
        />
      </label>
      <p role="status">
        {busy
          ? "Bitte warten …"
          : custom
            ? "Lokale PNG aktiv"
            : "Standardtextur aktiv"}
      </p>
      {error && <p role="alert">{error}</p>}
      {custom && (
        <button disabled={busy} onClick={() => void save()}>
          Standardtextur wiederherstellen
        </button>
      )}
    </dialog>
  );
}

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { label } from "./core/registry";
import { isLog } from "./render/logFaces";
import {
  storeTexture,
  textureBlocks,
  type LocalTextures,
  type TextureBlock,
  type TextureSlot,
} from "./render/textures";

export function TextureSettings({
  textures,
  update,
  close,
}: {
  textures: LocalTextures;
  update: (id: TextureSlot, image?: HTMLCanvasElement) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [block, setBlock] = useState<TextureBlock>(textureBlocks[0]);
  const [face, setFace] = useState<"side" | "end">("side");
  const slot =
    isLog(block) && face === "end" ? (`${block}|end` as const) : block;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  async function save(file?: File) {
    setBusy(true);
    setError("");
    try {
      update(slot, await storeTexture(slot, file));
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
  const custom = textures.has(slot);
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
        wird nicht synchronisiert und gilt für alle Projekte. Bei Stämmen lassen
        sich Rinde und Schnittflächen getrennt wählen.
      </p>
      <label>
        Block
        <select
          value={block}
          disabled={busy}
          onChange={(event) => {
            setError("");
            setBlock(event.target.value as TextureBlock);
            setFace("side");
          }}
        >
          {textureBlocks.map((id) => (
            <option key={id} value={id}>
              {label(id)}
            </option>
          ))}
        </select>
      </label>
      {isLog(block) && (
        <label>
          Fläche
          <select
            value={face}
            disabled={busy}
            onChange={(event) => {
              setError("");
              setFace(event.target.value === "end" ? "end" : "side");
            }}
          >
            <option value="side">Rinde</option>
            <option value="end">Schnittfläche</option>
          </select>
        </label>
      )}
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

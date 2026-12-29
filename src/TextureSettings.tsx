import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { label } from "./core/registry";
import { isLog } from "./render/logFaces";
import {
  storeTexture,
  storeTextureBatch,
  textureBlocks,
  type LocalTextures,
  type TextureBlock,
  type TextureBatch,
  type TextureSlot,
} from "./render/textures";

export function TextureSettings({
  textures,
  update,
  apply,
  close,
}: {
  textures: LocalTextures;
  update: (id: TextureSlot, image?: HTMLCanvasElement) => void;
  apply: (batch: LocalTextures) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [block, setBlock] = useState<TextureBlock>(textureBlocks[0]);
  const [face, setFace] = useState<"side" | "end">("side");
  const slot =
    isLog(block) && face === "end" ? (`${block}|end` as const) : block;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [batch, setBatch] = useState<TextureBatch>();
  const [packStatus, setPackStatus] = useState("");
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  async function save(file?: File) {
    setBusy(true);
    setError("");
    setBatch(undefined);
    setPackStatus("");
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
  async function loadPack(file: File) {
    setBusy(true);
    setError("");
    setBatch(undefined);
    setPackStatus("");
    try {
      const { previewTexturePack } = await import("./render/resourcePack");
      setBatch(await previewTexturePack(file));
    } catch (e) {
      setError(
        e instanceof Error && /Resource Pack|PNG/.test(e.message)
          ? e.message
          : "ZIP konnte nicht gelesen werden.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function savePack() {
    if (!batch) return;
    setBusy(true);
    setError("");
    try {
      apply(await storeTextureBatch(batch));
      setBatch(undefined);
      setPackStatus(`${batch.size} lokal übernommen.`);
    } catch {
      setError("Resource Pack konnte nicht gespeichert werden.");
    } finally {
      setBusy(false);
    }
  }
  const custom = textures.has(slot);
  const replaced = batch
    ? [...batch.keys()].filter((id) => textures.has(id)).length
    : 0;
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
        Wähle eine PNG oder ein Resource Pack, das du verwenden darfst. Die
        Texturen bleiben in diesem Browser und gelten für alle Projekte. Bei
        Stämmen lassen sich Rinde und Schnittflächen getrennt wählen.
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
      {custom && (
        <button disabled={busy} onClick={() => void save()}>
          Standardtextur wiederherstellen
        </button>
      )}
      <label>
        Resource Pack (ZIP)
        <input
          type="file"
          accept=".zip,application/zip"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void loadPack(file);
          }}
        />
      </label>
      {batch && (
        <>
          <p aria-live="polite">
            {batch.size === 1
              ? "1 passende Textur"
              : `${batch.size} passende Texturen`}
            .
            {replaced > 0 &&
              (replaced === 1
                ? " 1 vorhandene Textur wird ersetzt."
                : ` ${replaced} vorhandene Texturen werden ersetzt.`)}
          </p>
          <button disabled={busy} onClick={() => void savePack()}>
            Texturen übernehmen
          </button>
        </>
      )}
      {packStatus && <p aria-live="polite">{packStatus}</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}

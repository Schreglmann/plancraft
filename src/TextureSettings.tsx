import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { label } from "./core/registry";
import { isLog } from "./render/logFaces";
import { modelIds, type LocalModels, type ModelId } from "./render/localModels";
import {
  storeTexture,
  storePackBatch,
  removeModel,
  textureBlocks,
  grassOverlay,
  grassTop,
  doorTextureSlot,
  isTexturedDoor,
  type LocalTextures,
  type TextureBlock,
  type PackBatch,
  type TextureSlot,
} from "./render/textures";
import { grassId } from "./render/logFaces";

export function TextureSettings({
  textures,
  serverTextures,
  update,
  models,
  remove,
  apply,
  close,
}: {
  textures: LocalTextures;
  serverTextures: LocalTextures;
  update: (id: TextureSlot, image?: HTMLCanvasElement) => void;
  models: LocalModels;
  remove: (id: ModelId) => void;
  apply: (batch: Awaited<ReturnType<typeof storePackBatch>>) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [block, setBlock] = useState<TextureBlock>(textureBlocks[0]);
  const [face, setFace] = useState<"side" | "end">("side");
  const [half, setHalf] = useState<"lower" | "upper">("lower");
  const [grassFace, setGrassFace] = useState<"side" | "top" | "overlay">(
    "side",
  );
  const slot = isTexturedDoor(block)
    ? doorTextureSlot(block, half)
    : isLog(block) && face === "end"
      ? (`${block}|end` as const)
      : block === grassId && grassFace !== "side"
        ? grassFace === "top"
          ? grassTop
          : grassOverlay
        : block;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [batch, setBatch] = useState<PackBatch>();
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
  async function loadPack(file: File, source: "pack" | "client" = "pack") {
    setBusy(true);
    setError("");
    setBatch(undefined);
    setPackStatus("");
    try {
      const { previewTexturePack } = await import("./render/resourcePack");
      setBatch(await previewTexturePack(file, source));
    } catch (e) {
      setError(
        e instanceof Error && /Resource Pack|Client-JAR|PNG/.test(e.message)
          ? e.message
          : source === "client"
            ? "Client-JAR konnte nicht gelesen werden."
            : "ZIP konnte nicht gelesen werden.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function savePack() {
    if (!batch || !(batch.textures.size || batch.models.size)) return;
    setBusy(true);
    setError("");
    try {
      apply(await storePackBatch(batch));
      setBatch(undefined);
      setPackStatus("Ausgewählte Dateien lokal übernommen.");
    } catch {
      setError("Resource Pack konnte nicht gespeichert werden.");
    } finally {
      setBusy(false);
    }
  }
  async function resetModel(id: ModelId) {
    setBusy(true);
    setError("");
    setBatch(undefined);
    setPackStatus("");
    try {
      await removeModel(id);
      remove(id);
    } catch {
      setError("Standardmodell konnte nicht wiederhergestellt werden.");
    } finally {
      setBusy(false);
    }
  }
  const custom = textures.has(slot);
  const model = modelIds.find((id) => id === block && models.has(id));
  const replaced = batch
    ? [...batch.textures.keys()].filter((id) => textures.has(id)).length
    : 0;
  const replacedModels = batch
    ? [...batch.models.keys()].filter((id) => models.has(id)).length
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
        Stämmen und Türen lassen sich die Texturen pro Fläche bzw. Hälfte
        getrennt wählen. ZIPs können außerdem einfache Modelle für Stone und
        Cobblestone enthalten.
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
            setHalf("lower");
            setGrassFace("side");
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
      {isTexturedDoor(block) && (
        <label>
          Türhälfte
          <select
            value={half}
            disabled={busy}
            onChange={(event) => {
              setError("");
              setHalf(event.target.value === "upper" ? "upper" : "lower");
            }}
          >
            <option value="lower">Untere Hälfte</option>
            <option value="upper">Obere Hälfte</option>
          </select>
        </label>
      )}
      {block === grassId && (
        <label>
          Grasfläche
          <select
            value={grassFace}
            disabled={busy}
            onChange={(event) => {
              setError("");
              const value = event.target.value;
              setGrassFace(
                value === "top" || value === "overlay" ? value : "side",
              );
            }}
          >
            <option value="side">Seite</option>
            <option value="top">Oberseite</option>
            <option value="overlay">Graskante an der Seite</option>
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
            : serverTextures.has(slot)
              ? "Servertextur aktiv"
              : "Standardtextur aktiv"}
      </p>
      {custom && (
        <button disabled={busy} onClick={() => void save()}>
          Standardtextur wiederherstellen
        </button>
      )}
      {model && (
        <button disabled={busy} onClick={() => void resetModel(model)}>
          Standardmodell wiederherstellen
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
      <label>
        Minecraft Java (Client-JAR)
        <input
          type="file"
          accept=".jar,application/java-archive,application/zip"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void loadPack(file, "client");
          }}
        />
      </label>
      {batch && (
        <>
          {batch.textures.size > 0 && (
            <p aria-live="polite">
              {batch.textures.size === 1
                ? "1 passende Textur"
                : `${batch.textures.size} passende Texturen`}
              .
              {replaced > 0 &&
                (replaced === 1
                  ? " 1 vorhandene Textur wird ersetzt."
                  : ` ${replaced} vorhandene Texturen werden ersetzt.`)}
            </p>
          )}
          {(batch.models.size > 0 || batch.unsupportedModels > 0) && (
            <p aria-live="polite">
              {batch.models.size === 1
                ? "1 passendes Modell"
                : `${batch.models.size} passende Modelle`}
              .
              {replacedModels > 0 &&
                (replacedModels === 1
                  ? " 1 vorhandenes Modell wird ersetzt."
                  : ` ${replacedModels} vorhandene Modelle werden ersetzt.`)}
              {batch.unsupportedModels > 0 &&
                (batch.unsupportedModels === 1
                  ? " 1 nicht unterstütztes Modell ignoriert."
                  : ` ${batch.unsupportedModels} nicht unterstützte Modelle ignoriert.`)}
            </p>
          )}
          {(batch.textures.size > 0 || batch.models.size > 0) && (
            <button disabled={busy} onClick={() => void savePack()}>
              {batch.models.size === 0
                ? "Texturen übernehmen"
                : batch.textures.size === 0
                  ? "Modelle übernehmen"
                  : "Texturen und Modelle übernehmen"}
            </button>
          )}
        </>
      )}
      {packStatus && <p aria-live="polite">{packStatus}</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}

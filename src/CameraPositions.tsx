import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import type { Bookmark } from "./render/bookmarks";
export function CameraPositions({
  slots,
  label,
  close,
  save,
  restore,
}: {
  slots: (Bookmark | null)[];
  label: (slot: Bookmark) => string;
  close: () => void;
  save: (i: number) => void;
  restore: (slot: Bookmark) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [replace, setReplace] = useState<number | null>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label="Kamerapositionen"
      className="positions"
    >
      <div className="row">
        <Camera />
        <h2>Kamerapositionen</h2>
        <button aria-label="Schließen" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Nur in diesem Browser für dieses Projekt. Beim Laden bleibt dein Layer
        erhalten.
      </p>
      {slots.map((slot, i) => {
        const name = `Position ${i + 1}`;
        return (
          <article key={i}>
            <div>
              <b>{name}</b>
              <small>{slot ? label(slot) : "Frei"}</small>
            </div>
            {replace === i ? (
              <>
                <b>Aktuelle Ansicht übernehmen?</b>
                <button onClick={() => setReplace(null)}>Abbrechen</button>
                <button className="accent" onClick={() => save(i)}>
                  Ersetzen
                </button>
              </>
            ) : slot ? (
              <>
                <button
                  aria-label={`${name} ersetzen`}
                  onClick={() => setReplace(i)}
                >
                  Ersetzen
                </button>
                <button
                  className="accent"
                  aria-label={`${name} laden`}
                  onClick={() => restore(slot)}
                >
                  Laden
                </button>
              </>
            ) : (
              <button
                className="accent"
                aria-label={`${name} speichern`}
                onClick={() => save(i)}
              >
                Speichern
              </button>
            )}
          </article>
        );
      })}
    </dialog>
  );
}

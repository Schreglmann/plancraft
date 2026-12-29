import { useEffect, useState } from "react";
import {
  labelLimit,
  listVersions,
  removeVersion,
  restoreVersion,
  saveVersion,
  versionLimit,
  type Version,
} from "./versions";
import type { Draft } from "./storage";
import type { Portable } from "./io/project";

const dateFormat = new Intl.DateTimeFormat("de-AT", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function Versions({
  project,
  busy,
  open,
}: {
  project: Portable & Pick<Draft, "id">;
  busy: (locked: boolean) => void;
  open: (action: () => Promise<Draft>) => Promise<void>;
}) {
  const [list, setList] = useState<Version[]>();
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState("");
  useEffect(() => {
    listVersions(project.id)
      .then(setList)
      .catch(() => setError("Sicherungspunkte nicht lesbar."));
  }, [project.id]);
  async function change(action: () => Promise<unknown>) {
    busy(true);
    setError("");
    try {
      await action();
      setList(await listVersions(project.id));
      setConfirm("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Sicherungspunkte konnten nicht gespeichert werden.",
      );
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <p className="muted">
        Bis zu {versionLimit} Sicherungspunkte nur in diesem Browser.
        Wiederherstellen öffnet eine Kopie und verändert das Original nicht.
      </p>
      <form
        className="version-actions"
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim() && list && list.length < versionLimit)
            void change(async () => {
              await saveVersion(project, label);
              setLabel("");
            });
        }}
      >
        <input
          aria-label="Versionsname"
          placeholder="Name des Sicherungspunkts"
          maxLength={labelLimit}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          disabled={!label.trim() || !list || list.length >= versionLimit}
        >
          Sicherungspunkt speichern
        </button>
      </form>
      {list?.length === versionLimit && (
        <small>
          Limit erreicht. Zum Speichern zuerst einen Sicherungspunkt löschen.
        </small>
      )}
      {error && <p role="alert">{error}</p>}
      {list?.length === 0 && <p>Noch keine Sicherungspunkte.</p>}
      {!!list?.length && (
        <ul aria-label="Sicherungspunkte" className="version-list">
          {list.map((v) => (
            <li key={v.id}>
              <b>{v.label}</b>
              <small>{dateFormat.format(v.date)}</small>
              {confirm === v.id ? (
                <div
                  className="version-actions"
                  role="group"
                  aria-label={`${v.label} wirklich löschen?`}
                >
                  <button onClick={() => setConfirm("")}>Abbrechen</button>
                  <button
                    onClick={() =>
                      void change(() => removeVersion(project.id, v.id))
                    }
                  >
                    Endgültig löschen
                  </button>
                </div>
              ) : (
                <div className="version-actions">
                  <button
                    onClick={() =>
                      void open(() => restoreVersion(project.id, v.id))
                    }
                  >
                    Als Kopie öffnen
                  </button>
                  <button onClick={() => setConfirm(v.id)}>
                    Sicherungspunkt löschen
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

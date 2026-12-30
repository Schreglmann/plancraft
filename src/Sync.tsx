import { useState } from "react";
import { Cloud } from "lucide-react";

export function Sync({
  connected,
  connect,
  disconnect,
}: {
  connected: boolean;
  connect: (key: string) => Promise<void>;
  disconnect: () => void;
}) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <details className="project-connection">
      <summary>
        <Cloud aria-hidden />{" "}
        {connected
          ? "Automatisches Speichern aktiv"
          : "Auf allen Geräten weiterbauen"}
      </summary>
      {connected ? (
        <>
          <p>
            Pläne und Baufortschritt werden auf deinem Plancraft-Server
            gespeichert. Öffne auf deinem anderen Gerät denselben Plan unter
            „Deine Projekte“.
          </p>
          <button onClick={disconnect}>Dieses Gerät trennen</button>
        </>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            try {
              await connect(key);
              setKey("");
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Server nicht erreichbar.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <p>
            Einmal pro Browser verbinden. Neue und hier geöffnete eigene Pläne
            werden mit ihrem Baufortschritt automatisch auf deinen
            Plancraft-Server übertragen. Offline bleibt dein Entwurf lokal
            gespeichert.
          </p>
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
          <button disabled={busy || !/^[a-f0-9]{64}$/.test(key)}>
            Automatisches Speichern einschalten
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </details>
  );
}

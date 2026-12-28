import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { addZone, analyze, type Zone } from "./core/space";
import type { Plan, Point } from "./core/plan";
import { surfaceHits } from "./world/intersection";
import type { Result } from "./world/cache";
export type Inspection = {
  plan: Plan;
  tiles: Result[];
  origin: Point;
  hits: Point[];
  limited: boolean;
};
export function Spaces({
  zones,
  setZones,
  close,
  plan,
  tiles,
  origin,
  report,
  inspect,
}: {
  zones: Zone[];
  setZones: (v: Zone[]) => void;
  close: () => void;
  plan: Plan;
  tiles: Result[];
  origin: Point;
  report?: Inspection;
  inspect: (s: Inspection) => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null),
    [coords, setCoords] = useState(["0", "0", "0", "0", "0", "0"]),
    [kind, setKind] = useState<Zone["kind"]>("dig"),
    [error, setError] = useState("");
  const info = analyze(zones, plan);
  useEffect(() => dlg.current!.showModal(), []);
  function add() {
    try {
      if (coords.some((v) => !v.trim())) throw Error("Alle Werte erforderlich");
      const [x, y, z, a, b, c] = coords.map(Number);
      setZones(
        addZone(zones, { kind, min: { x, y, z }, max: { x: a, y: b, z: c } }),
      );
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ungültige Zone");
    }
  }
  return (
    <dialog ref={dlg} onCancel={close} className="world spaces">
      <div className="row">
        <h1>Aushubplanung</h1>
        <button aria-label="Planung schließen" onClick={close}>
          <X />
        </button>
      </div>
      <p>Lokale Ecken, beide inklusive. Bereiche ändern keine Blocks.</p>
      <select
        aria-label="Zonentyp"
        value={kind}
        onChange={(e) => setKind(e.target.value as Zone["kind"])}
      >
        <option value="dig">Aushub · Rot</option>
        <option value="clear">Freihalten · Blau</option>
      </select>
      <div className="coords">
        {["Von X", "Von Y", "Von Z", "Bis X", "Bis Y", "Bis Z"].map((l, i) => (
          <label key={l}>
            {l}
            <input
              type="number"
              value={coords[i]}
              onChange={(e) =>
                setCoords(coords.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
          </label>
        ))}
      </div>
      <button className="primary" onClick={add}>
        Bereich hinzufügen
      </button>
      {error && <p role="alert">{error}</p>}
      <p data-testid="dig">
        Aushub: {info.requested} Zellen geplant · tatsächlich unbekannt.
        Freihalten: {info.clear} · {info.conflicts.length} Plankonflikte.
      </p>
      {tiles.length > 0 && (
        <button
          onClick={() =>
            inspect({
              plan,
              origin,
              tiles,
              ...surfaceHits(plan, origin, tiles),
            })
          }
        >
          Oberfläche prüfen
        </button>
      )}
      {report && (
        <p data-testid="crossings">
          {report.hits.length} Zellen schneiden geladene Oberflächen.{" "}
          {report.limited ? "Unvollständig: Rechenlimit erreicht." : ""} Kein
          Nachweis über den Untergrund.
        </p>
      )}
      {zones.map(({ min, max, kind }, i) => (
        <div className="row" key={i}>
          <small>
            {kind === "clear" ? "Frei" : "Aushub"} · {min.x}/{min.y}/{min.z} →{" "}
            {max.x}/{max.y}/{max.z}
          </small>
          <button
            aria-label={`Bereich ${i + 1} entfernen`}
            onClick={() => setZones(zones.filter((_, index) => index !== i))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </dialog>
  );
}

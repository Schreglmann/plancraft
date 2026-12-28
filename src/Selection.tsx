import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { bounds, type Plan, type Point } from "./core/plan";
import { applyOps } from "./core/operations";
export function Selection({
  plan,
  point,
  close,
  apply,
}: {
  plan: Plan;
  point?: Point;
  close: () => void;
  apply: (v: Plan) => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const { min, max } = bounds([...plan.values()]);
  const coords = (p: Point) => [p.x, p.y, p.z].map(String);
  const all = [...coords(min), ...coords(max)];
  const [values, set] = useState(
      point ? [...coords(point), ...coords(point)] : all,
    ),
    [delta, shift] = useState(["0", "0", "0"]),
    [op, choose] = useState("rotate_selection"),
    [error, warn] = useState("");
  useEffect(() => dlg.current!.showModal(), []);
  const moving = op === "copy_selection" || op === "move_selection";
  function row(
    labels: string[],
    v: string[],
    change: (array: string[]) => void,
  ) {
    return (
      <div className="coords">
        {labels.map((l, i) => (
          <label key={l}>
            {l}
            <input
              type="number"
              value={v[i]}
              onChange={(e) => {
                warn("");
                change(v.map((s, j) => (j === i ? e.target.value : s)));
              }}
            />
          </label>
        ))}
      </div>
    );
  }
  const [x, y, z, a, b, c] = values.map(Number);
  const count = [...plan.values()].filter(
    (p) => p.x >= x && p.x <= a && p.y >= y && p.y <= b && p.z >= z && p.z <= c,
  ).length;
  function run() {
    try {
      if ([...values, ...(moving ? delta : [])].some((s) => !s.trim()))
        throw Error("Alle Werte erforderlich");
      const mirror = op.startsWith("mirror_");
      apply(
        applyOps(plan, [
          {
            op: mirror ? "mirror_selection" : op,
            axis: mirror ? op.slice(-1) : undefined,
            from: [x, y, z],
            to: [a, b, c],
            delta: delta.map(Number),
          },
        ]),
      );
      close();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Ungültige Auswahl");
    }
  }
  return (
    <dialog ref={dlg} onCancel={close} className="world spaces">
      <div className="row">
        <h1>Bereich bearbeiten</h1>
        <button aria-label="Bereich schließen" onClick={close}>
          <X />
        </button>
      </div>
      <div className="row">
        <b>{count} Blocks</b>
        <button
          onClick={() => {
            set(all);
            warn("");
          }}
        >
          Gesamter Plan
        </button>
      </div>
      <p>
        Lokale Ecken inklusive, auch für ausgeblendete Layer. Markierungen
        bleiben am Bauort. Zonen und Quelldaten werden nicht mitbewegt.
      </p>
      {row(["Von X", "Von Y", "Von Z", "Bis X", "Bis Y", "Bis Z"], values, set)}
      <select
        aria-label="Aktion"
        value={op}
        onChange={(e) => {
          choose(e.target.value);
          warn("");
        }}
      >
        <option value="rotate_selection">
          90° im Uhrzeigersinn · ab Minimum
        </option>
        <option value="mirror_x">Spiegeln · X umkehren</option>
        <option value="mirror_z">Spiegeln · Z umkehren</option>
        <option value="move_selection">Verschieben</option>
        <option value="copy_selection">Kopieren</option>
      </select>
      {moving && row(["Versatz X", "Versatz Y", "Versatz Z"], delta, shift)}
      {error && <p role="alert">{error}</p>}
      <button className="primary" onClick={run}>
        Anwenden
      </button>
    </dialog>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { label, replacements } from "./core/registry";
import { selectedBlocks } from "./core/selection";
import { groupNames } from "./core/groups";
import { X } from "lucide-react";
import { bounds, type Plan, type Point, type Block } from "./core/plan";
import { applyOps } from "./core/operations";
export function Selection({
  plan,
  brush,
  point,
  cells,
  close,
  apply,
}: {
  plan: Plan;
  brush: Pick<Block, "id" | "states">;
  point?: Point;
  cells?: Block[];
  close: () => void;
  apply: (v: Plan) => void;
}) {
  const names = groupNames(plan.values());
  const [filter, selectGroup] = useState(""),
    [name, rename] = useState("");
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
  const [source, pickSource] = useState(""),
    [target, pickTarget] = useState("");
  const swapping = op === "replace_blocks";
  const [solid, setSolid] = useState(false);
  const round = op === "draw_circle" || op === "draw_sphere";
  const drawing =
    round ||
    ["draw_line", "draw_rectangle", "fill_region", "create_room"].includes(op);
  const preview = useMemo(() => {
    if (!drawing) return null;
    if (values.some((s) => !s.trim()))
      return { error: "Alle Werte erforderlich" };
    const coords = values.map(Number);
    try {
      const next = applyOps(plan, [
        {
          op,
          ...brush,
          ...(round ? { solid } : {}),
          from: coords.slice(0, 3),
          to: coords.slice(3),
        },
      ]);
      return { next };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Ungültige Form" };
    }
  }, [drawing, plan, brush, op, values, round, solid]);
  const selected = drawing
    ? []
    : (cells ??
      selectedBlocks(
        plan,
        { x, y, z },
        { x: a, y: b, z: c },
        filter || undefined,
      ));
  const count = selected.length;
  const types = swapping
    ? [...new Set((cells ?? [...plan.values()]).map((block) => block.id))]
        .filter((id) => replacements(id).length)
        .sort()
    : [];
  const matches = swapping
    ? selected.filter((block) => block.id === source).length
    : 0;
  function run() {
    try {
      if (
        [...(cells ? [] : values), ...(moving ? delta : [])].some(
          (s) => !s.trim(),
        )
      )
        throw Error("Alle Werte erforderlich");
      if (preview) {
        if (!preview.next) return;
        apply(preview.next);
        close();
        return;
      }
      const mirror = op.startsWith("mirror_");
      apply(
        applyOps(plan, [
          {
            op:
              op === "ungroup"
                ? "group_selection"
                : mirror
                  ? "mirror_selection"
                  : op,
            ...(swapping ? { source, id: target } : {}),
            ...(cells
              ? { cells: cells.map(({ x, y, z }) => [x, y, z]) }
              : {
                  from: [x, y, z],
                  to: [a, b, c],
                  onlyGroup: filter || undefined,
                }),
            name: op === "ungroup" ? null : name.trim(),
            axis: mirror ? op.slice(-1) : undefined,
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
        <h1>{cells ? "Auswahl bearbeiten" : "Bereich bearbeiten"}</h1>
        <button aria-label="Bereich schließen" onClick={close}>
          <X />
        </button>
      </div>
      <div className="row">
        <b>{drawing ? "Zeichnen" : `${count} Blocks`}</b>
        {!cells && (
          <button
            onClick={() => {
              set(all);
              selectGroup("");
              warn("");
            }}
          >
            Gesamter Plan
          </button>
        )}
      </div>
      <p>
        {cells
          ? "Nur markierte Einzelzellen. Drehen und Spiegeln beziehen sich auf die Ecken dieser Auswahl."
          : drawing
            ? op === "draw_line"
              ? "Lokaler Start- und Endpunkt, beliebige Richtung."
              : "Lokale Ecken von klein nach groß, inklusive."
            : "Lokale Ecken inklusive, auch für ausgeblendete Layer. Markierungen bleiben am Bauort. Zonen und Quelldaten werden nicht mitbewegt."}
      </p>
      {!cells &&
        row(
          ["Von X", "Von Y", "Von Z", "Bis X", "Bis Y", "Bis Z"],
          values,
          set,
        )}
      {!cells && !drawing && names.length > 0 && (
        <label>
          Nur Gruppe
          <select
            value={filter}
            onChange={(e) => {
              selectGroup(e.target.value);
              warn("");
            }}
          >
            <option value="">Alle im Bereich</option>
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      <select
        aria-label="Aktion"
        value={op}
        onChange={(e) => {
          choose(e.target.value);
          warn("");
        }}
      >
        <option value="group_selection">Gruppe zuweisen</option>
        {names.length > 0 && (
          <option value="ungroup">Zuordnung entfernen</option>
        )}
        <option value="rotate_selection">
          90° im Uhrzeigersinn · ab Minimum
        </option>
        <option value="mirror_x">Spiegeln · X umkehren</option>
        <option value="mirror_z">Spiegeln · Z umkehren</option>
        <option value="move_selection">Verschieben</option>
        <option value="copy_selection">Kopieren</option>
        <option value="replace_blocks">Material ersetzen</option>
        {!cells && (
          <optgroup label="Mit aktuellem Block zeichnen">
            <option value="draw_line">Linie</option>
            <option value="draw_rectangle">Rechteck · Rahmen</option>
            <option value="fill_region">Fläche / Volumen füllen</option>
            <option value="create_room">Hohlquader</option>
            <option value="draw_circle">Kreis</option>
            <option value="draw_sphere">Kugel</option>
          </optgroup>
        )}
      </select>
      {round && (
        <label>
          Ausführung
          <select
            value={solid ? "solid" : "shell"}
            onChange={(e) => setSolid(e.target.value === "solid")}
          >
            <option value="shell">
              {op === "draw_circle" ? "Nur Rand" : "Nur Hülle"}
            </option>
            <option value="solid">Gefüllt</option>
          </select>
        </label>
      )}
      {preview && (
        <article data-testid="drawing">
          <b>
            {preview.next ? `${preview.next.size - plan.size} × ` : ""}
            {label(brush.id)}
          </b>
          {Object.keys(brush.states).length > 0 && (
            <p>
              {Object.entries(brush.states)
                .map(([k, v]) => `${k}=${v}`)
                .join(", ")}
            </p>
          )}
          <p>
            Nur freie Planpositionen, auch auf ausgeblendeten Layern. Kein
            Aushub.
          </p>
          {preview.error && <div role="alert">{preview.error}</div>}
        </article>
      )}
      {swapping && (
        <>
          <label>
            Ausgangsblock
            <select
              value={source}
              onChange={(e) => {
                pickSource(e.target.value);
                pickTarget("");
                warn("");
              }}
            >
              <option value="">
                {types.length ? "Block wählen" : "Keine unterstützten Blocks"}
              </option>
              {types.map((id) => (
                <option key={id} value={id}>
                  {label(id)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Zielblock
            <select
              value={target}
              disabled={!source}
              onChange={(e) => {
                pickTarget(e.target.value);
                warn("");
              }}
            >
              <option value="">Ersatz wählen</option>
              {replacements(source).map((id) => (
                <option key={id} value={id}>
                  {label(id)}
                </option>
              ))}
            </select>
          </label>
          <p>
            <b data-testid="replace-count">{matches} Blocks ersetzen</b>
            <br />
            Nur kompatible Typen. Position, Gruppe und States bleiben erhalten.
            Fortschritt und Einkauf gelten für den ursprünglichen Block.
          </p>
        </>
      )}
      {op === "group_selection" && (
        <label>
          Gruppenname
          <input
            value={name}
            maxLength={64}
            placeholder="z. B. Fundament"
            list="group_names"
            onChange={(e) => {
              rename(e.target.value);
              warn("");
            }}
          />
          <datalist id="group_names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      )}
      {moving && row(["Versatz X", "Versatz Y", "Versatz Z"], delta, shift)}
      {error && <p role="alert">{error}</p>}
      <button
        className="primary"
        disabled={!!preview?.error || (swapping && (!target || !matches))}
        onClick={run}
      >
        Anwenden
      </button>
    </dialog>
  );
}

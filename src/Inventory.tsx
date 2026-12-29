import { useState } from "react";
import { groupNames } from "./core/groups";
import { Download, X, Square, SquareCheck, SquareMinus } from "lucide-react";
import type { Block } from "./core/plan";
import { materials, stacks, supply } from "./core/materials";
import { label } from "./core/registry";
import { Cube } from "./Palette";
export function Inventory({
  blocks,
  layer,
  done,
  packed,
  setPacked,
  focus,
  setFocus,
  close,
}: {
  blocks: Block[];
  layer: Block[];
  done: Set<string>;
  packed: Set<string>;
  focus: string;
  setFocus: (id: string) => void;
  setPacked: (value: Set<string>) => void;
  close: () => void;
}) {
  const [all, setAll] = useState(false),
    [search, setSearch] = useState("");
  const [group, select] = useState("");
  const names = groupNames(blocks),
    scope = all ? blocks : layer,
    chosen = group ? scope.filter((b) => b.group === group) : scope;
  const items = [...materials(chosen, done, packed)].sort(
    (a, b) => b[1].total - a[1].total,
  );
  function csv() {
    const rows = [
      "id,total,built,remaining,stack_size,packed,missing",
      ...items.map(([id, i]) =>
        [
          id,
          i.total,
          i.built,
          i.total - i.built,
          i.size,
          i.supplied,
          i.total - i.built - i.supplied,
        ].join(","),
      ),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" }),
    );
    a.download = all ? "projekt.csv" : "layer.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return (
    <aside className="inventory">
      <div className="row">
        <h2>Materialien</h2>
        <button aria-label="CSV exportieren" onClick={csv}>
          <Download />
        </button>
        <button aria-label="Schließen" onClick={close}>
          <X />
        </button>
      </div>
      <div className="row">
        <button aria-pressed={!all} onClick={() => setAll(false)}>
          Layer
        </button>
        <button aria-pressed={all} onClick={() => setAll(true)}>
          Bauwerk
        </button>
      </div>
      {names.length > 0 && (
        <select
          aria-label="Materialgruppe"
          value={group}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Alle Gebäudeteile</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      )}
      <input
        type="search"
        aria-label="Material suchen"
        placeholder="Material suchen"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <small>
        <span>Eingepackt</span>
        <span>Zu bauen / Gesamt</span>
      </small>
      <div className="list">
        {!items.length && <p>Kein Material in dieser Auswahl.</p>}
        {items
          .filter(([id]) =>
            label(id).toLowerCase().includes(search.trim().toLowerCase()),
          )
          .map(([id, i]) => {
            const pending = i.total - i.built,
              missing = pending - i.supplied;
            const checked = pending > 0 && missing === 0;
            return (
              <div key={id} className="row item">
                <button
                  className="pack"
                  role="checkbox"
                  aria-label={`${label(id)} eingepackt`}
                  aria-checked={checked ? true : i.supplied ? "mixed" : false}
                  disabled={!pending}
                  onClick={() =>
                    setPacked(supply(chosen, done, packed, id, !checked))
                  }
                >
                  {checked ? (
                    <SquareCheck />
                  ) : i.supplied ? (
                    <SquareMinus />
                  ) : (
                    <Square />
                  )}
                </button>
                <button
                  className="focus-item"
                  aria-pressed={id === focus}
                  title={`${label(id)} hervorheben`}
                  aria-label={`${label(id)} hervorheben`}
                  onClick={() => setFocus(focus === id ? "" : id)}
                >
                  <Cube id={id} />
                  <span>
                    {label(id)}
                    <small>
                      {!pending
                        ? "Verbaut"
                        : checked
                          ? "Eingepackt"
                          : i.supplied
                            ? `${i.supplied} dabei · ${stacks(missing, i.size)} ${missing === 1 ? "fehlt" : "fehlen"}`
                            : `Fehlt: ${stacks(missing, i.size)}`}
                    </small>
                  </span>
                  <b>
                    {i.total - i.built} / {i.total}
                  </b>
                </button>
              </div>
            );
          })}
      </div>
    </aside>
  );
}

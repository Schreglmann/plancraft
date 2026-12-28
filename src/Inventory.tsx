import { useState } from "react";
import { groupNames } from "./core/groups";
import { Download, X } from "lucide-react";
import type { Block } from "./core/plan";
import { materials, stacks } from "./core/materials";
import { label } from "./core/registry";
import { Cube } from "./Palette";
export function Inventory({
  blocks,
  layer,
  done,
  close,
}: {
  blocks: Block[];
  layer: Block[];
  done: Set<string>;
  close: () => void;
}) {
  const [all, setAll] = useState(false),
    [search, setSearch] = useState("");
  const [group, select] = useState("");
  const names = groupNames(blocks),
    scope = all ? blocks : layer;
  const items = [
    ...materials(group ? scope.filter((b) => b.group === group) : scope, done),
  ].sort((a, b) => b[1].total - a[1].total);
  function csv() {
    const rows = [
      "id,total,built,remaining,stack_size",
      ...items.map(([id, i]) =>
        [id, i.total, i.built, i.total - i.built, i.size].join(","),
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
      <small>Offen / Gesamt · Stacks für Restmenge</small>
      <div className="list">
        {!items.length && <p>Kein Material in dieser Auswahl.</p>}
        {items
          .filter(([id]) =>
            label(id).toLowerCase().includes(search.trim().toLowerCase()),
          )
          .map(([id, i]) => (
            <div key={id} className="row item">
              <Cube id={id} />
              <div>
                {label(id)}
                {i.total - i.built >= i.size && i.size > 1 && (
                  <small>{stacks(i.total - i.built, i.size)}</small>
                )}
              </div>
              <b>
                {i.total - i.built} / {i.total}
              </b>
            </div>
          ))}
      </div>
    </aside>
  );
}

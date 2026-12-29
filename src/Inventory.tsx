import { useState } from "react";
import { groupNames } from "./core/groups";
import {
  Download,
  FileText,
  X,
  Square,
  SquareCheck,
  SquareMinus,
} from "lucide-react";
import type { Block } from "./core/plan";
import { materials, missing, packing, stacks, supply } from "./core/materials";
import { stackVersion } from "./core/stackSizes";
import { label } from "./core/registry";
import { Cube } from "./Palette";
import { Ingredients } from "./Ingredients";
export function Inventory({
  blocks,
  layer,
  layerY,
  done,
  packed,
  setPacked,
  focus,
  setFocus,
  close,
}: {
  blocks: Block[];
  layer: Block[];
  layerY: number;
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
  const { slots, boxes, separate } = packing(items);
  const boxLabel = (n: number) => `${n} Shulker ${n === 1 ? "Box" : "Boxes"}`;
  const packSummary = `${slots} ${slots === 1 ? "Slot" : "Slots"} · ${boxLabel(boxes)}`;
  const separateSummary = separate ? `${boxLabel(separate)} separat` : "";
  function download(body: string, type: string, filename: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function text() {
    const lines = items.flatMap(([id, item]) => {
      const count = missing(item);
      if (!count) return [];
      const asStacks =
        item.size > 1 && count >= item.size
          ? ` (${stacks(count, item.size)})`
          : "";
      return [`${count} × ${label(id)}${asStacks} [${id}]`];
    });
    download(
      [
        `Fehlmengen · ${all ? "Bauwerk" : `Lokaler Layer Y ${layerY}`}`,
        ...(group ? [`Gruppe: ${group}`] : []),
        `Packbedarf (27 Slots je Shulker Box): ${packSummary}`,
        ...(separateSummary ? [separateSummary] : []),
        "",
        ...(lines.length ? lines : ["Keine Fehlmengen."]),
        "",
      ].join("\r\n"),
      "text/plain;charset=utf-8",
      all ? "projekt-fehlmengen.txt" : "layer-fehlmengen.txt",
    );
  }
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
          missing(i),
        ].join(","),
      ),
    ];
    download(
      rows.join("\r\n"),
      "text/csv;charset=utf-8",
      all ? "projekt.csv" : "layer.csv",
    );
  }
  return (
    <aside className="inventory">
      <div className="row">
        <h2>Materialien</h2>
        <button aria-label="CSV exportieren" onClick={csv}>
          <Download />
        </button>
        <button aria-label="Text exportieren" onClick={text}>
          <FileText />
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
      <div
        className="packing"
        role="status"
        aria-label="Packbedarf"
        title={`27 Slots je Shulker Box; keine Verschachtelung. Java ${stackVersion}; bei unbekannten Items wird mit 64 geschätzt.`}
      >
        <div>
          Noch zu packen: <b>{packSummary}</b>
        </div>
        {separateSummary && <small>{separateSummary}</small>}
      </div>
      <small>
        <span>Eingepackt</span>
        <span>Zu bauen / Gesamt</span>
      </small>
      <div className="list">
        <Ingredients items={items} />
        {!items.length && <p>Kein Material in dieser Auswahl.</p>}
        {items
          .filter(([id]) =>
            label(id).toLowerCase().includes(search.trim().toLowerCase()),
          )
          .map(([id, i]) => {
            const pending = i.total - i.built,
              lacking = missing(i);
            const checked = pending > 0 && lacking === 0;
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
                            ? `${i.supplied} dabei · ${stacks(lacking, i.size)} ${lacking === 1 ? "fehlt" : "fehlen"}`
                            : `Fehlt: ${stacks(lacking, i.size)}`}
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

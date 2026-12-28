import { useState } from "react";
import { color, label, palette } from "./core/registry";
import { X } from "lucide-react";
export function Cube({ id }: { id: string }) {
  return <i className="cube" style={{ backgroundColor: color(id) }} />;
}
export function Palette({
  pick,
  close,
}: {
  pick: (id: string) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const ids = Object.keys(palette).filter((n) =>
    label(n).toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <aside className="palette">
      <h2>
        Blockpalette
        <button aria-label="Palette schließen" onClick={close}>
          <X />
        </button>
      </h2>
      <input
        type="search"
        value={query}
        placeholder="Block suchen"
        aria-label="Block suchen"
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="list">
        {ids.map((id) => (
          <button
            className="item"
            key={id}
            onClick={() => pick("minecraft:" + id)}
          >
            <Cube id={id} />
            {label(id)}
          </button>
        ))}
        {!ids.length && <p>Keine Treffer</p>}
      </div>
    </aside>
  );
}

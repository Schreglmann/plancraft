import { useState } from "react";
import { color, label } from "./core/registry";
import { Star, X } from "lucide-react";
import { matchesPalette, paletteIds, type PalettePrefs } from "./palettePrefs";
const filters = [
  ["all", "Alle"],
  ["favorites", "Favoriten"],
  ["recent", "Zuletzt"],
] as const;
export function Cube({ id }: { id: string }) {
  return <i className="cube" style={{ backgroundColor: color(id) }} />;
}
export function Palette({
  pick,
  close,
  prefs,
  favorite,
}: {
  pick: (id: string) => void;
  close: () => void;
  prefs: PalettePrefs;
  favorite: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const term = query.toLowerCase().trim();
  const ids = (filter === "all" ? paletteIds : prefs[filter]).filter(
    (id) => label(id).toLowerCase().includes(term) || matchesPalette(id, term),
  );
  return (
    <aside className="palette" aria-label="Blockpalette">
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
      <div className="palette-filters" role="group" aria-label="Palettenfilter">
        {filters.map(([id, title]) => (
          <button
            key={id}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {title}
          </button>
        ))}
      </div>
      <div className="list">
        {ids.map((id) => (
          <div className="palette-row" key={id}>
            <button className="item" onClick={() => pick(id)}>
              <Cube id={id} />
              {label(id)}
            </button>
            <button
              className="favorite"
              aria-label={`${label(id)} als Favorit`}
              aria-pressed={prefs.favorites.includes(id)}
              onClick={() => favorite(id)}
            >
              <Star />
            </button>
          </div>
        ))}
        {!ids.length && (
          <p>
            {term || filter === "all"
              ? "Keine Treffer"
              : filter === "favorites"
                ? "Keine Favoriten"
                : "Keine zuletzt verwendeten Blocks"}
          </p>
        )}
      </div>
    </aside>
  );
}

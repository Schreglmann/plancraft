import { estimateIngredients, recipeVersion } from "./core/crafting";
import { missing, type Item } from "./core/materials";
import { label } from "./core/registry";

export function Ingredients({ items }: { items: [string, Item][] }) {
  const rows = estimateIngredients(
    items.map(([id, item]) => [id, missing(item)]),
  );
  return (
    <details className="ingredients">
      <summary>Rohmaterial-Schätzung</summary>
      <div role="region" aria-label="Rohmaterial-Schätzung">
        <p>
          Java {recipeVersion} · ausgewählte Crafting-Rezepte. Ohne Vorräte,
          Brennstoff oder Alternativrezepte. Bei Holz- und Kohle-Alternativen
          rechnet Plancraft mit Oak Planks bzw. Coal.
        </p>
        {rows.length ? (
          <ul>
            {rows.map(({ id, count, unresolved }) => (
              <li key={id}>
                {count} × {label(id)}
                {unresolved > 0 && (
                  <small>{unresolved} ohne ausgewertetes Rezept</small>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>Keine Fehlmengen.</p>
        )}
      </div>
    </details>
  );
}

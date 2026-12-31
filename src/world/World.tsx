import { useEffect, useRef, useState } from "react";
import { X, RefreshCw, Trash2 } from "lucide-react";
import { TileCache, type Result } from "./cache";
import { area, maps } from "./tiles";
import {
  maxCatalogueEntries,
  terrainStyles,
  type TerrainStyle,
} from "./decorations";
import { MapOverview } from "./Overview";
import type { Point } from "../core/plan";
import { textureSlots, type TextureSlot } from "../render/textures";
const cache = new TileCache();
const paletteRevision = 2;
type TerrainPalette = {
  materials: TerrainStyle[];
  materialSlots: (TextureSlot | null)[];
  materialRevision: number;
};
async function loadMaterials(map: string): Promise<TerrainPalette | undefined> {
  try {
    const response = await fetch(`/api/terrain/decorations/${map}`, {
      headers: {
        "X-Plancraft": "terrain",
        "X-Plancraft-Terrain-Textures": "1",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return undefined;
    const data: unknown = await response.json();
    const palette =
      data && typeof data === "object" && "styles" in data && "slots" in data
        ? data
        : undefined;
    const styles = palette ? palette.styles : data;
    if (
      !Array.isArray(styles) ||
      styles.length > maxCatalogueEntries ||
      !styles.every((id) => terrainStyles.includes(id))
    )
      return undefined;
    const slots = palette?.slots;
    if (
      palette &&
      (!Array.isArray(slots) ||
        slots.length !== styles.length ||
        !slots.every((slot) => slot === null || textureSlots.includes(slot)))
    )
      return undefined;
    return {
      materials: styles,
      materialSlots: Array.isArray(slots) ? slots : [],
      materialRevision: paletteRevision,
    };
  } catch {
    return undefined;
  }
}
export type Landscape = {
  tiles: Result[];
  visible: boolean;
  opacity?: number;
  map: string;
  center: Point;
  radius: number;
  requested: number;
  materials?: TerrainStyle[];
  materialSlots?: (TextureSlot | null)[];
  materialRevision?: number;
  hideDecorations?: boolean;
  showUnderground?: boolean;
};
export type Site = Omit<Landscape, "tiles">;
export function hasCurrentTerrainPalette(site: Site) {
  return site.materialRevision === paletteRevision && !!site.materialSlots;
}
export async function restore(site: Site) {
  const tiles: Result[] = [];
  let used = 0;
  for (const t of area(site.map, site.center.x, site.center.z, site.radius)) {
    const item = await cache.cached(t).catch(() => undefined);
    if (!item) continue;
    used +=
      item.positions.byteLength +
      (item.sunlight?.byteLength ?? 0) +
      (item.uv?.byteLength ?? 0);
    if (used > 24 * 1024 * 1024) break;
    tiles.push(item);
  }
  return { ...site, tiles, visible: site.visible && tiles.length > 0 };
}
export function upgradeTerrainMaterials(land: Landscape) {
  return land.tiles.length &&
    !hasCurrentTerrainPalette(land) &&
    navigator.onLine
    ? loadMaterials(land.map)
    : Promise.resolve(undefined);
}
export function World({
  land,
  center,
  location,
  hasSite,
  setLand,
  close,
  place,
  autoLoad,
  map: intendedMap,
  radius: intendedRadius,
}: {
  land: Landscape;
  center: Point;
  location?: Point;
  hasSite: boolean;
  setLand: (l: Landscape) => void;
  close: () => void;
  place: (p: Point) => void;
  autoLoad?: boolean;
  map?: string;
  radius?: number;
}) {
  const cancelled = useRef(false);
  const initialCenter = !hasSite && location ? location : land.center;
  const dlg = useRef<HTMLDialogElement>(null);
  const [filterDecorations, setFilterDecorations] = useState(
    land.hideDecorations ?? true,
  );
  const [map, setMap] = useState(intendedMap ?? land.map),
    [coords, setCoords] = useState(
      [
        initialCenter.x,
        initialCenter.y,
        initialCenter.z,
        intendedRadius ?? (!hasSite && location ? 16 : land.radius),
      ].map(String),
    ),
    [movePlan, setMovePlan] = useState(!location && !hasSite),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [stats, setStats] = useState({ bytes: 0, entries: 0 });
  const update = () =>
    cache
      .stats()
      .then(setStats)
      .catch(() => setError("Cache nicht lesbar"));
  useEffect(() => {
    dlg.current!.showModal();
    void update();
    if (autoLoad) void load(false, true);
    return () => {
      cancelled.current = true;
    };
  }, []);
  async function load(refresh: boolean, automatic = false) {
    setBusy(true);
    setError("");
    try {
      const [x, y, z, r] = coords.map(Number);
      if (
        coords.some((v) => !v.trim()) ||
        !Number.isSafeInteger(y) ||
        Math.abs(y) > 4096
      )
        throw Error("Ganzzahlige Koordinaten erforderlich");
      const selected = area(map, x, z, r),
        tiles: Result[] = [];
      let used = 0;
      for (const tile of selected) {
        if (cancelled.current) return;
        try {
          const item = await cache.read(tile, refresh);
          used +=
            item.positions.byteLength +
            (item.sunlight?.byteLength ?? 0) +
            (item.uv?.byteLength ?? 0);
          if (used > 24 * 1024 * 1024) break;
          tiles.push(item);
        } catch {
          /* missing surfaces remain unknown */
        }
      }
      if (cancelled.current) return;
      if (!tiles.length)
        throw Error(
          "Keine Tiles verfügbar. Karte, Bereich und lokalen Plancraft-Server prüfen.",
        );
      const known =
        land.map === map
          ? {
              materials: land.materials,
              materialSlots: land.materialSlots,
              materialRevision: land.materialRevision,
            }
          : {
              materials: undefined,
              materialSlots: undefined,
              materialRevision: undefined,
            };
      const palette =
        !refresh && land.map === map && hasCurrentTerrainPalette(land)
          ? known
          : ((await loadMaterials(map)) ?? known);
      if (cancelled.current) return;
      if (tiles.length < selected.length)
        setError("Teilweise geladen. Fehlende Bereiche sind unbekannt.");
      setLand({
        ...land,
        map,
        tiles,
        requested: selected.length,
        ...palette,
        hideDecorations: filterDecorations,
        visible: true,
        center: { x, y, z },
        radius: r,
      });
      if (movePlan)
        place({ x: x - center.x, y: y - center.y, z: z - center.z });
      if (automatic && tiles.length === selected.length) {
        cancelled.current = true;
        close();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fehler");
    } finally {
      if (!cancelled.current) {
        await update();
        if (!cancelled.current) setBusy(false);
      }
    }
  }
  const count = land.tiles.length;
  return (
    <dialog
      ref={dlg}
      onCancel={(e) => {
        e.preventDefault();
        cancelled.current = true;
        close();
      }}
    >
      <div className="row">
        <h1>BlueMap</h1>
        <button
          aria-label="Karte schließen"
          onClick={() => {
            cancelled.current = true;
            close();
          }}
        >
          <X />
        </button>
      </div>
      <p>Nur sichtbare Oberflächen. Untergrund unbekannt.</p>
      <fieldset disabled={busy} className="world">
        <select
          aria-label="Map"
          value={map}
          onChange={(e) => setMap(e.target.value)}
        >
          {maps.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <div className="coords">
          {["X", "Y", "Z", "Radius"].map((name, i) => (
            <label key={name}>
              {name}
              <input
                aria-label={name}
                type="number"
                step="1"
                value={coords[i]}
                onChange={(e) =>
                  setCoords(
                    coords.map((v, j) => (j === i ? e.target.value : v)),
                  )
                }
              />
            </label>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={movePlan}
            onChange={(e) => setMovePlan(e.target.checked)}
          />
          Plan an diese Koordinaten verschieben
        </label>
        {movePlan && <small>X/Z setzen die Planmitte, Y die Unterkante.</small>}
        <small>
          Radius 1–32: begrenzter Ausschnitt · Radius 0: eine ganze Kachel
        </small>
        <label>
          <input
            type="checkbox"
            checked={filterDecorations}
            onChange={(e) => {
              setFilterDecorations(e.target.checked);
              if (land.tiles.length && land.map === map)
                setLand({ ...land, hideDecorations: e.target.checked });
            }}
          />
          Bäume, kleine Pflanzen und Fackeln ausblenden
        </label>
        <MapOverview
          key={map}
          map={map}
          x={coords[0]}
          z={coords[2]}
          radius={coords[3]}
          cache={cache}
          locked={busy}
          onRead={() => void update()}
          choose={(p) =>
            setCoords(([_, y, __, r]) => [String(p.x), y, String(p.z), r])
          }
        />
        <div className="row">
          <button className="primary" onClick={() => load(false)}>
            {busy ? "Bitte warten …" : "Bereich laden"}
          </button>
          <button
            aria-label="Neu laden"
            title="Server erneut anfragen"
            onClick={() => load(true)}
          >
            <RefreshCw />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {land.requested > count && !busy && (
          <p>
            Unvollständige Oberfläche. Fehlende Tiles nur manuell nachladen.
          </p>
        )}
        {count > 0 && (
          <>
            <p data-testid="tile-info">
              {land.map} · {count} / {land.requested} Tiles · letzter Abruf{" "}
              {new Date(
                Math.max(...land.tiles.map((t) => t.time)),
              ).toLocaleString("de")}
            </p>
            <button
              onClick={() => setLand({ ...land, visible: !land.visible })}
            >
              {land.visible ? "Terrain ausblenden" : "Terrain einblenden"}
            </button>
            {land.map === "world" && (
              <label>
                <input
                  type="checkbox"
                  checked={!!land.showUnderground}
                  onChange={(e) =>
                    setLand({ ...land, showUnderground: e.target.checked })
                  }
                />
                Untergrund anzeigen
              </label>
            )}
            {!land.materials && (
              <small>
                Materialien nicht verfügbar. Gelände wird in Steinoptik
                angezeigt.
              </small>
            )}
          </>
        )}
        <div className="row">
          <small>
            Cache: {stats.entries} Tiles · {(stats.bytes / 1048576).toFixed(2)}{" "}
            / 32 MiB
          </small>
          <button
            aria-label="Cache der ausgewählten Map löschen"
            title="Cache der ausgewählten Map löschen"
            onClick={async () => {
              setBusy(true);
              try {
                await cache.clear(map);
                await update();
              } catch {
                setError("Löschen fehlgeschlagen");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Trash2 />
          </button>
        </div>
      </fieldset>
    </dialog>
  );
}

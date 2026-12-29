import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RefreshCw,
} from "lucide-react";
import type { Overview, TileCache } from "./cache";
import { worldLimit } from "./tiles";
import {
  overviewLod,
  overviewPath,
  overviewPoint,
  overviewPixels,
  overviewSpan,
  type OverviewLod,
  type OverviewTile,
  overviewTile,
} from "./overview";

const directions = [
  ["Nord", 0, -1, ArrowUp],
  ["West", -1, 0, ArrowLeft],
  ["Ost", 1, 0, ArrowRight],
  ["Süd", 0, 1, ArrowDown],
] as const;

async function previewImage(data: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([data], { type: "image/png" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function MapOverview({
  map,
  x,
  z,
  radius,
  choose,
  cache,
  onRead,
  locked,
}: {
  map: string;
  x: string;
  z: string;
  radius: string;
  choose: (p: { x: number; z: number }) => void;
  cache: TileCache;
  onRead: () => void;
  locked: boolean;
}) {
  const [level, setLevel] = useState<OverviewLod>(1);
  const [tile, setTile] = useState<OverviewTile>();
  const [preview, setPreview] = useState<
    Overview & { image: HTMLImageElement }
  >();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!preview) return;
    const g = canvas.current?.getContext("2d");
    if (g)
      g.drawImage(
        preview.image,
        0,
        0,
        overviewPixels,
        overviewPixels,
        0,
        0,
        overviewPixels,
        overviewPixels,
      );
  }, [busy, preview]);
  async function load(next: () => OverviewTile, refresh = false) {
    setError("");
    setBusy(true);
    try {
      const target = next();
      overviewPath(target);
      setTile(target);
      setPreview(undefined);
      const overview = await cache.readOverview(target, refresh);
      setPreview({ ...overview, image: await previewImage(overview.data) });
      onRead();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kartenvorschau nicht lesbar");
    } finally {
      setBusy(false);
    }
  }
  const span = overviewSpan(tile?.lod ?? level);
  const factor = overviewPixels / span;
  const dx = tile ? Number(x) - tile.x * span : -1;
  const dz = tile ? Number(z) - tile.z * span : -1;
  const r = Math.max(0, Math.min(32, Number(radius) || 0));
  const marker =
    !!x.trim() && !!z.trim() && dx >= 0 && dx < span && dz >= 0 && dz < span;
  function changeLevel(next: OverviewLod) {
    setLevel(next);
    if (!tile) return;
    // Keep an in-frame selection in view; otherwise zoom around the open tile.
    const center = (i: number) => Math.min(worldLimit, (i + 0.5) * span);
    const selected =
      marker &&
      [Number(x), Number(z)].every(Number.isSafeInteger) &&
      Math.max(Math.abs(Number(x)), Math.abs(Number(z))) <= worldLimit;
    void load(() =>
      overviewTile(
        map,
        selected ? Number(x) : center(tile.x),
        selected ? Number(z) : center(tile.z),
        next,
      ),
    );
  }
  return (
    <div className="map-overview">
      <div className="overview-actions">
        <select
          aria-label="Kartenausschnitt"
          value={level}
          disabled={busy || locked}
          onChange={(event) =>
            changeLevel(overviewLod(Number(event.target.value)))
          }
        >
          <option value="1">Nah</option>
          <option value="2">Umgebung</option>
          <option value="3">Übersicht</option>
        </select>
        <button
          disabled={busy || !x.trim() || !z.trim()}
          onClick={() =>
            void load(() => overviewTile(map, Number(x), Number(z), level))
          }
        >
          Kartenvorschau laden
        </button>
        {tile && (
          <button
            aria-label="Kartenvorschau aktualisieren"
            disabled={busy}
            onClick={() => void load(() => tile, true)}
          >
            <RefreshCw />
          </button>
        )}
      </div>
      {tile && (
        <div
          className="overview-actions"
          role="group"
          aria-label="Benachbarte Kartenkacheln"
        >
          {directions.map(([name, xStep, zStep, Icon]) => (
            <button
              key={name}
              disabled={busy}
              aria-label={`Kachel ${name}`}
              onClick={() =>
                void load(() => ({
                  ...tile,
                  x: tile.x + xStep,
                  z: tile.z + zStep,
                }))
              }
            >
              <Icon />
            </button>
          ))}
          <small>
            {span} × {span} · N ↑
          </small>
        </div>
      )}
      {busy && <small role="status">Kartenvorschau wird geladen …</small>}
      {error && <p role="alert">{error}</p>}
      {preview && !busy && (
        <>
          <div className="overview-image">
            <canvas
              ref={canvas}
              width={overviewPixels}
              height={overviewPixels}
              data-testid="overview-canvas"
              aria-label="BlueMap-Draufsicht; X/Z alternativ direkt eingeben"
              onClick={(event) => {
                if (locked) return;
                const box = event.currentTarget.getBoundingClientRect();
                try {
                  choose(
                    overviewPoint(
                      preview.tile,
                      (event.clientX - box.left) / box.width,
                      (event.clientY - box.top) / box.height,
                    ),
                  );
                  setError("");
                } catch {
                  setError("Punkt außerhalb des unterstützten Weltbereichs");
                }
              }}
            />
            {marker && (
              <svg
                viewBox={`0 0 ${overviewPixels} ${overviewPixels}`}
                aria-hidden="true"
              >
                <rect
                  x={(dx - r) * factor}
                  y={(dz - r) * factor}
                  width={(r * 2 + 1) * factor}
                  height={(r * 2 + 1) * factor}
                  fill="#88e8b350"
                  stroke="#d7ffec"
                  strokeWidth="2"
                />
                <circle
                  cx={(dx + 0.5) * factor}
                  cy={(dz + 0.5) * factor}
                  r="4"
                  stroke="#182420"
                  strokeWidth="2"
                  fill="#d7ffec"
                />
              </svg>
            )}
          </div>
          <small>
            Antippen setzt X/Z, nicht Y. Leere Flächen sind unbekannt. Abruf:{" "}
            {new Date(preview.time).toLocaleString("de-AT")}
          </small>
        </>
      )}
    </div>
  );
}

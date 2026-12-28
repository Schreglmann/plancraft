import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Box,
  Layers,
  Boxes,
  PanelRight,
  Grid2x2,
  Scan,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  SquareStack,
  Square,
  MountainSnow,
  X,
  Orbit,
} from "lucide-react";
import { bounds, cabin, visible, type Mode } from "./core/plan";
import { label, color } from "./core/registry";
import { scene } from "./render/scene";
import "./style.css";
function Tool({
  name,
  action,
  active,
  children,
  disabled,
}: {
  name: string;
  action: () => void;
  active?: boolean;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      aria-label={name}
      title={name}
      aria-pressed={active}
      disabled={disabled}
      onClick={action}
    >
      {children}
    </button>
  );
}
function Cube({ id }: { id: string }) {
  return <i className="cube" style={{ backgroundColor: color(id) }} />;
}
function App() {
  const [plan] = useState(cabin),
    blocks = [...plan.values()],
    { min, max } = bounds(blocks);
  const [y, setY] = useState(max.y),
    [mode, setMode] = useState<Mode>("all"),
    [open, setOpen] = useState(innerWidth >= 960),
    [top, setTop] = useState(false),
    [grid, setGrid] = useState(true),
    [full, setFull] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof scene> | null>(null);
  const shown = visible(blocks, y, mode);
  const counts = new Map<string, number>();
  for (const b of shown) counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
  function change(n: number) {
    setY(Math.min(max.y, Math.max(min.y, n)));
    if (mode === "all") setMode("below");
  }
  useEffect(() => {
    const s = scene(canvas.current!);
    api.current = s;
    return () => s.dispose();
  }, []);
  useEffect(() => {
    api.current?.show(plan, visible([...plan.values()], y, mode));
  }, [plan, y, mode]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        change(y + (e.key === "ArrowDown" ? -1 : 1));
      }
      if (e.key === "Escape") setOpen(false);
    }
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", sync);
    };
  });
  const view = (v: boolean) => {
    api.current?.view(v);
    setTop(v);
  };
  return (
    <>
      <header>
        <strong>
          <svg className="logo" viewBox="0 0 32 32" aria-hidden>
            <path fill="#a3edb7" d="M16 1 31 9 16 17 1 9Z" />
            <path fill="#69d79a" d="M1 12 14.5 19.5V31L1 23.5Z" />
            <path fill="#39af81" d="M31 12 17.5 19.5V31L23 28V23L31 18.5Z" />
          </svg>
          Plancraft
        </strong>
        <span className="crumb">/</span>
        <span className="project">Waldhütte</span>
        <div className="spacer" />
        {document.fullscreenEnabled && (
          <Tool
            name="Vollbild"
            action={() => {
              (full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
              ).catch(() => setFull(!!document.fullscreenElement));
            }}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </Tool>
        )}
        <Tool name="Details" active={open} action={() => setOpen(!open)}>
          <PanelRight />
        </Tool>
      </header>
      <main>
        <section>
          <canvas aria-label="3D-Bauplan" ref={canvas} />
          <div className="views panel">
            <Tool name="Isometrisch" active={!top} action={() => view(false)}>
              <Box />
              <span>3D</span>
            </Tool>
            <Tool name="Draufsicht" active={top} action={() => view(true)}>
              <Square />
              <span>Oben</span>
            </Tool>
          </div>
          <nav className="panel">
            <Tool name="Vergrößern" action={() => api.current?.zoom(1.25)}>
              <Plus />
            </Tool>
            <Tool name="Verkleinern" action={() => api.current?.zoom(0.8)}>
              <Minus />
            </Tool>
            <Tool name="Einpassen" action={() => view(top)}>
              <Scan />
            </Tool>
            <hr />
            <Tool
              name="Raster"
              active={grid}
              action={() => {
                api.current?.grid(!grid);
                setGrid(!grid);
              }}
            >
              <Grid2x2 />
            </Tool>
          </nav>
          <div className="dock panel">
            <div className="modes">
              {(
                [
                  ["all", "Gesamt", Boxes],
                  ["below", "Bis Layer", SquareStack],
                  ["single", "Einzeln", Layers],
                ] as const
              ).map(([m, title, Icon]) => (
                <Tool
                  key={m}
                  name={title}
                  active={mode === m}
                  action={() => setMode(m)}
                >
                  <Icon />
                  {title}
                </Tool>
              ))}
            </div>
            <div className="step">
              <Tool
                name="Vorheriger Layer"
                disabled={y === min.y}
                action={() => change(y - 1)}
              >
                <ChevronLeft />
              </Tool>
              <b>
                Layer {y - min.y + 1} <small>/ {max.y - min.y + 1}</small>
              </b>
              <input
                type="range"
                aria-label="Layer"
                min={min.y}
                max={max.y}
                value={y}
                onChange={(e) => change(+e.target.value)}
              />
              <output>Y {64 + y}</output>
              <Tool
                name="Nächster Layer"
                disabled={y === max.y}
                action={() => change(y + 1)}
              >
                <ChevronRight />
              </Tool>
            </div>
          </div>
          <div className="hint">
            <Orbit />
            Ziehen zum Drehen · Scrollen zum Zoomen
          </div>
        </section>
        {open && (
          <aside>
            <div className="intro">
              <div className="row">
                <span className="eyebrow">
                  <MountainSnow /> BEISPIELPROJEKT
                </span>
                <Tool name="Schließen" action={() => setOpen(false)}>
                  <X />
                </Tool>
              </div>
              <h1>Waldhütte</h1>
              <div className="meta">
                {max.x - min.x + 1} × {max.y - min.y + 1} × {max.z - min.z + 1}{" "}
                <small> X / Y / Z</small>
              </div>
              <div className="stats">
                <div>
                  <b>{blocks.length.toLocaleString("de")}</b>Blocks
                </div>
                <div>
                  <b>{max.y - min.y + 1}</b>Layer
                </div>
                <div>
                  <b>{new Set(blocks.map((b) => b.id)).size}</b>Typen
                </div>
              </div>
            </div>
            <h2>
              <Boxes /> Sichtbare Blocks <small>{shown.length}</small>
            </h2>
            <div className="list">
              {[...counts]
                .sort((a, b) => b[1] - a[1])
                .map(([id, count]) => (
                  <div className="row item" key={id}>
                    <Cube id={id} />
                    {label(id)}
                    <b>{count}</b>
                  </div>
                ))}
            </div>
          </aside>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

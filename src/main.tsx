import { useMemo, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Box,
  Pyramid,
  ChevronDown,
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
  MountainSnow,
  X,
  Orbit,
  Scissors,
  Shovel,
  Hammer,
  Check,
  EyeOff,
  ArrowDownToLine,
  ArrowUpFromLine,
  Grid3x3,
  CheckCheck,
  MousePointer2,
  PencilRuler,
  Eraser,
  Undo2,
  Redo2,
  Pipette,
  SwatchBook,
  SquarePlus,
  ListChecks,
  Trash2,
  Ruler,
} from "lucide-react";
import {
  load,
  useSave,
  migrateLocalDrafts,
  openRemote,
  ProjectConflict,
  type Draft,
} from "./storage";
import { forgetLegacySyncKey, syncAvailable } from "./remoteSync";
import { bounds, visible, type Mode, type Point } from "./core/plan";
import { withinInteger } from "./core/limits";
import { Measurement } from "./Measurement";
import { Selection } from "./Selection";
import { BoxSelect } from "lucide-react";
import {
  batch,
  edit,
  start,
  undo,
  redo,
  MAX_EDITOR_SELECTION,
  removeSelected,
} from "./core/edit";
import { key as posKey, type Block } from "./core/plan";
import { Cube, Palette } from "./Palette";
import {
  readPalettePrefs,
  rememberBrush,
  toggleFavorite,
  writePalettePrefs,
  type PalettePrefs,
} from "./palettePrefs";
import { label } from "./core/registry";
import { CameraPositions } from "./CameraPositions";
import { readBookmarks, type Bookmark } from "./render/bookmarks";
import type { View } from "./render/framing";
import { scene } from "./render/scene";
import { TextureSettings } from "./TextureSettings";
import {
  loadModels,
  loadTextures,
  type LocalTextures,
} from "./render/textures";
import { loadServerTextures } from "./render/serverTextures";
import { loadVanillaAsset } from "./render/vanillaAssets";
import { loadVanillaPlan, vanillaPlanSource } from "./render/vanillaPlan";
import type { VanillaFiles } from "./render/vanillaModels";
import type { LocalModels } from "./render/localModels";
import { Inventory } from "./Inventory";
import { stamp, toggle } from "./core/materials";
import { Projects } from "./Projects";
import {
  World,
  restore,
  upgradeTerrainMaterials,
  hasCurrentTerrainPalette,
  type Landscape,
} from "./world/World";
import { terrainOpacity } from "./world/tiles";
import { Map as MapIcon } from "lucide-react";
import { Spaces, type Inspection } from "./Spaces";
import { analyze, type Zone } from "./core/space";
import "./style.css";
const views: Record<View, [string, string]> = {
  free: ["3D", "Frei drehen"],
  perspective: ["Persp.", "Perspektive"],
  iso: ["Iso", "Isometrisch"],
  south: ["S", "Front · von Süden (+Z)"],
  north: ["N", "Rückseite · von Norden (−Z)"],
  east: ["E", "Rechts · von Osten (+X)"],
  west: ["W", "Links · von Westen (−X)"],
  top: ["Y", "Oben · von oben (+Y)"],
};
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
function App({
  initial,
  conflict,
}: {
  initial: Draft;
  conflict?: ProjectConflict;
}) {
  useEffect(() => {
    const retry = () => {
      void migrateLocalDrafts();
    };
    retry();
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    forgetLegacySyncKey();
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
    };
  }, []);
  const [library, setLibrary] = useState(!!conflict),
    sample = initial.id === "cabin";
  const [origin, place] = useState(
    initial.origin ?? { x: 0, y: sample ? 64 : 0, z: 0 },
  );
  const [worldOpen, setWorldOpen] = useState<false | "manual" | "auto">(
    initial.blueMap && !initial.site ? "auto" : false,
  );
  const [site, setSite] = useState(initial.site);
  const [terrainOnly, setTerrainOnly] = useState(false);
  const [land, displayLand] = useState<Landscape>({
    tiles: [],
    map: "world",
    center: { x: 16, y: 70, z: 16 },
    radius: 0,
    requested: 0,
    ...initial.site,
    visible: false,
  });
  const landPercent = Math.round(terrainOpacity(land.opacity) * 100);
  useEffect(() => {
    if (!initial.site) return;
    let disposed = false;
    restore(initial.site)
      .then((value) => {
        if (!disposed)
          displayLand((previous) => (previous.tiles.length ? previous : value));
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [initial]);
  useEffect(() => {
    let active = true;
    void upgradeTerrainMaterials(land).then((palette) => {
      if (!active || !palette) return;
      displayLand((previous) =>
        previous.tiles === land.tiles && !hasCurrentTerrainPalette(previous)
          ? { ...previous, ...palette }
          : previous,
      );
      setSite((previous) =>
        previous?.map === land.map && !hasCurrentTerrainPalette(previous)
          ? { ...previous, ...palette }
          : previous,
      );
    });
    return () => {
      active = false;
    };
  }, [land.tiles, land.materialSlots, land.materialRevision]);
  function setLand(next: Landscape) {
    const { tiles, ...settings } = next;
    displayLand(next);
    setSite(settings);
    if (!next.visible || next.opacity === 0 || next.tiles !== land.tiles)
      setTerrainOnly(false);
  }
  const [history, setHistory] = useState(() => start(initial.plan)),
    { plan } = history,
    blocks = useMemo(() => [...plan.values()], [plan]),
    { min, max } = useMemo(() => bounds(blocks), [blocks]);
  const planCenter = {
    x: Math.floor((min.x + max.x) / 2),
    y: min.y,
    z: Math.floor((min.z + max.z) / 2),
  };
  const positioned =
    !sample && blocks.length > 0 && !!(origin.x || origin.y || origin.z);
  const [done, setDone] = useState(initial.done),
    [packed, setPacked] = useState(() => initial.packed ?? new Set<string>()),
    [guide, setGuide] = useState(false),
    [focus, setFocus] = useState(""),
    [hide, setHide] = useState(false),
    [ghost, setGhost] = useState({ below: false, above: false });
  const [zones, setZones] = useState<Zone[]>(initial.zones ?? []),
    [spaces, setSpaces] = useState(false),
    [inspection, inspect] = useState<Inspection>();
  const report =
    inspection?.plan === plan &&
    inspection.tiles === land.tiles &&
    inspection.origin === origin
      ? inspection
      : undefined;
  const [bookmarks, setBookmarks] = useState(() =>
    readBookmarks(initial.bookmarks),
  );
  const [positions, setPositions] = useState(false);
  const [textureSettings, setTextureSettings] = useState(false);
  const [textures, setTextures] = useState<LocalTextures>();
  const [serverTextures, setServerTextures] = useState<LocalTextures>(
    () => new Map(),
  );
  const [models, setModels] = useState<LocalModels>();
  const [vanillaAssets, setVanillaAssets] = useState<LocalTextures>(
    () => new Map(),
  );
  const [vanillaFiles, setVanillaFiles] = useState<VanillaFiles>();
  const originals = useMemo(
    () => vanillaFiles && vanillaPlanSource(vanillaFiles),
    [vanillaFiles],
  );
  const status = useSave(
    initial,
    plan,
    done,
    origin,
    site,
    zones,
    packed,
    initial.blueMap,
    bookmarks,
  );
  const built = (b: Block) => done.has(stamp(b)),
    completed = useMemo(
      () => (done.size ? blocks.filter(built).length : 0),
      [blocks, done],
    );
  const [level, setY] = useState(max.y),
    y = Math.max(min.y, Math.min(max.y, level));
  const [range, setRange] = useState(false);
  const [editor, setEditor] = useState(false),
    [palette, setPalette] = useState(false),
    [palettePrefs, setPalettePrefs] = useState(readPalettePrefs),
    [tool, setTool] = useState<
      "select" | "place" | "remove" | "measure" | "multi"
    >("select"),
    [points, setPoints] = useState<[Point?, Point?]>([]),
    [selected, setSelected] = useState(""),
    [multi, setMulti] = useState<Set<string>>(() => new Set()),
    [brush, setBrush] = useState<Pick<Block, "id" | "states">>({
      id: "minecraft:oak_planks",
      states: {},
    }),
    [notice, setNotice] = useState("");
  const [mode, setMode] = useState<Mode>("all"),
    [open, setOpen] = useState(innerWidth >= 960),
    [angle, setAngle] = useState<View>("free"),
    top = angle === "top",
    [grid, setGrid] = useState(true),
    [full, setFull] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof scene> | null>(null);
  const layer = useMemo(() => blocks.filter((b) => b.y === y), [blocks, y]),
    complete = layer.length > 0 && layer.every(built);
  const [cut, setCut] = useState(false),
    [axis, setAxis] = useState<"x" | "y" | "z">("y"),
    [limit, setLimit] = useState(max.y);
  const kept = (p: { x: number; y: number; z: number }) =>
    !cut || p[axis] <= limit;
  const shown = useMemo(
    () =>
      visible(blocks, y, mode).filter(
        (b) => kept(b) && (!guide || !hide || !built(b)),
      ),
    [blocks, y, mode, cut, axis, limit, guide, hide, done],
  );
  const flat = (guide || editor) && top && mode === "single";
  const measuring = editor && tool === "measure";
  const selectingMany = editor && tool === "multi";
  const visibleMulti = useMemo(
    () =>
      selectingMany ? shown.filter((block) => multi.has(posKey(block))) : [],
    [multi, selectingMany, shown],
  );
  const hiddenMulti = multi.size - visibleMulti.length;
  useEffect(() => {
    api.current?.selectMany(visibleMulti);
  }, [visibleMulti]);
  const pointVisible = (p?: Point) =>
    !!p &&
    (!cut || p[axis] <= limit) &&
    (mode === "all" || (mode === "single" ? p.y === y : p.y <= y));
  const [a, b] = points;
  const visibleA = measuring && pointVisible(a);
  const visibleB = measuring && pointVisible(b);
  const hasHiddenPoint = (!!a && !visibleA) || (!!b && !visibleB);
  useEffect(() => {
    api.current?.measure(visibleA ? a : undefined, visibleB ? b : undefined);
  }, [a, b, visibleA, visibleB]);
  const { counts, listedCount } = useMemo(() => {
    const counts = new Map<string, number>();
    let listedCount = 0;
    for (const b of shown) {
      if (mode === "below" && b.y !== y) continue;
      counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
      listedCount++;
    }
    return { counts, listedCount };
  }, [shown, mode, y]);
  const selection =
    selected && !terrainOnly
      ? shown.find((b) => posKey(b) === selected)
      : undefined;
  useEffect(() => {
    api.current?.select(selection);
  }, [selection]);
  const press = useRef<{ x: number; y: number; id: number } | null>(null);
  function pick(x: number, cy: number) {
    if (terrainOnly) return;
    const hit = api.current?.pick(x, cy, mode === "all" ? min.y : y);
    setNotice("");
    setSelected("");
    if (!hit) return;
    const { b, target } = hit;
    if (measuring) {
      const { x, y, z } = b ?? target;
      if (kept({ x, y, z }) && [x, y, z].every((n) => withinInteger(n))) {
        const p = { x, y, z };
        setPoints(([a, end]) => (a && !end ? [a, p] : [p]));
      }
      return;
    }
    if (selectingMany) {
      if (!b) return;
      const key = posKey(b);
      const next = new Set(multi);
      if (!next.delete(key)) {
        if (next.size >= MAX_EDITOR_SELECTION) {
          setNotice(`Maximal ${MAX_EDITOR_SELECTION} Blocks in der Auswahl.`);
          return;
        }
        next.add(key);
      }
      setMulti(next);
      return;
    }
    if (!editor || tool === "select") {
      if (b) setSelected(posKey(b));
      return;
    }
    if (tool === "remove") {
      if (b) setHistory(edit(history, b, null));
      return;
    }
    if (!kept(target)) {
      setNotice("Außerhalb des Schnitts.");
      return;
    }
    if (plan.has(posKey(target))) {
      setNotice("Dieser Platz ist belegt.");
      return;
    }
    try {
      setHistory(edit(history, target, brush));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Platzieren fehlgeschlagen.");
      return;
    }
    setSelected(posKey(target));
    setY(target.y);
    updatePalette(rememberBrush(palettePrefs, brush.id));
  }
  function updatePalette(next: PalettePrefs) {
    if (next === palettePrefs) return;
    setPalettePrefs(next);
    writePalettePrefs(next);
  }
  function choose(value: typeof brush) {
    updatePalette(rememberBrush(palettePrefs, value.id));
    setBrush({ id: value.id, states: value.states });
    setTool("place");
    setPalette(false);
    setNotice("");
  }
  function travel(back: boolean) {
    setMulti(new Set());
    setHistory(back ? undo : redo);
    setSelected("");
    setNotice("");
  }
  function change(n: number) {
    setY(Math.min(max.y, Math.max(min.y, n)));
    if (mode === "all") setMode("below");
  }
  useEffect(() => {
    let active = true;
    let frame = 0;
    const requested = new Set<string>();
    const ready = new Map<string, HTMLCanvasElement>();
    const s = scene(canvas.current!, initial.plan, sample, (ids) => {
      for (const id of ids) {
        if (requested.has(id)) continue;
        requested.add(id);
        void loadVanillaAsset(id).then((image) => {
          if (!active || !image) return;
          ready.set(id, image);
          if (!frame)
            frame = requestAnimationFrame(() => {
              frame = 0;
              setVanillaAssets(new Map(ready));
            });
        });
      }
    });
    api.current = s;
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      s.dispose();
    };
  }, []);
  useEffect(() => {
    let active = true;
    loadServerTextures().then((items) => {
      if (active) setServerTextures(items);
    });
    loadVanillaPlan().then((files) => {
      if (active) setVanillaFiles(files);
    });
    loadModels()
      .then((items) => {
        if (active) setModels(items);
      })
      .catch(() => {
        if (active) setModels(new Map());
      });
    loadTextures()
      .then((items) => {
        if (active) setTextures(items);
      })
      .catch(() => {
        if (active) setTextures(new Map());
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    api.current?.setTextures(
      new Map([...vanillaAssets, ...serverTextures, ...(textures ?? [])]),
      textures?.size,
      serverTextures.size,
    );
  }, [textures, serverTextures, vanillaAssets]);
  useEffect(() => {
    api.current?.clip(axis, cut ? limit : undefined);
    api.current?.show(
      plan,
      shown,
      guide ? done : undefined,
      flat,
      guide && mode === "single" && (ghost.below || ghost.above)
        ? { y, ...ghost }
        : undefined,
      hide,
      focus,
      models,
      originals,
    );
  }, [
    plan,
    y,
    mode,
    guide,
    done,
    flat,
    hide,
    focus,
    ghost,
    cut,
    axis,
    limit,
    models,
    originals,
  ]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        library ||
        worldOpen ||
        spaces ||
        range ||
        positions ||
        textureSettings
      )
        return;
      if (e.key === "Escape") {
        setPoints([]);
        setMulti(new Set());
        setPalette(false);
        setSelected("");
        setNotice("");
        setOpen(false);
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (editor && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        travel(!e.shiftKey);
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        change(y + (e.key === "ArrowDown" ? -1 : 1));
      }
    }
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", sync);
    };
  });
  useEffect(() => {
    api.current?.terrain(land, origin);
  }, [land, origin]);
  useEffect(() => {
    api.current?.showProposal(!terrainOnly);
  }, [terrainOnly]);
  useEffect(() => {
    api.current?.spaces(zones, [
      ...analyze(zones, plan).conflicts,
      ...(report?.hits ?? []),
    ]);
  }, [zones, plan, report]);
  const view = (v: View, saved?: Bookmark) => {
    api.current?.view(v, plan, saved);
    setAngle(v);
  };
  return (
    <>
      {textureSettings && textures && models && (
        <TextureSettings
          textures={textures}
          serverTextures={serverTextures}
          close={() => setTextureSettings(false)}
          models={models}
          remove={(id) =>
            setModels((previous) => {
              const next = new Map(previous);
              next.delete(id);
              return next;
            })
          }
          apply={(batch) => {
            if (batch.textures.size)
              setTextures(
                (previous) => new Map([...(previous ?? []), ...batch.textures]),
              );
            if (batch.models.size)
              setModels(
                (previous) => new Map([...(previous ?? []), ...batch.models]),
              );
          }}
          update={(id, image) => {
            const next = new Map(textures);
            if (image) next.set(id, image);
            else next.delete(id);
            setTextures(next);
          }}
        />
      )}
      {positions && (
        <CameraPositions
          slots={bookmarks}
          label={(s) => views[s.angle][1]}
          close={() => setPositions(false)}
          save={(i) => {
            const saved = api.current?.capture();
            if (!saved) return;
            setBookmarks((slots) =>
              slots.map((slot, j) => (i === j ? saved : slot)),
            );
            setPositions(false);
          }}
          restore={(saved) => {
            view(saved.angle, saved);
            setPositions(false);
          }}
        />
      )}
      {range && (
        <Selection
          brush={brush}
          plan={plan}
          point={selection}
          cells={selectingMany ? visibleMulti : undefined}
          close={() => setRange(false)}
          apply={(result) => {
            setHistory(batch(history, result));
            if (selectingMany) {
              setTool("select");
              setMulti(new Set());
            }
            setSelected("");
            setNotice("");
            setMode("all");
            setY(bounds([...result.values()]).max.y);
          }}
        />
      )}
      {worldOpen && (
        <World
          close={() => setWorldOpen(false)}
          land={land}
          setLand={setLand}
          place={place}
          center={planCenter}
          location={
            positioned || initial.blueMap
              ? {
                  x: origin.x + planCenter.x,
                  y: origin.y + planCenter.y,
                  z: origin.z + planCenter.z,
                }
              : undefined
          }
          hasSite={!!site}
          autoLoad={worldOpen === "auto"}
          map={initial.site ? undefined : initial.blueMap?.map}
          radius={initial.site ? undefined : initial.blueMap?.radius}
        />
      )}
      {spaces && (
        <Spaces
          zones={zones}
          setZones={setZones}
          plan={plan}
          origin={origin}
          tiles={land.tiles}
          report={report}
          inspect={inspect}
          close={() => setSpaces(false)}
        />
      )}
      {library && (
        <Projects
          localStatus={status}
          initialConflict={conflict}
          current={{ ...initial, origin, plan, done, zones, packed }}
          close={() => setLibrary(false)}
          show={show}
        />
      )}
      <header>
        <Tool
          name="Projekte"
          disabled={
            status === "Speichert …" || status.endsWith("– nicht gespeichert")
          }
          action={() => setLibrary(true)}
        >
          <strong>
            <svg className="logo" viewBox="0 0 32 32" aria-hidden>
              <path fill="#a3edb7" d="M16 1 31 9 16 17 1 9Z" />
              <path fill="#69d79a" d="M1 12 14.5 19.5V31L1 23.5Z" />
              <path fill="#39af81" d="M31 12 17.5 19.5V31L23 28V23L31 18.5Z" />
            </svg>
            Plancraft
          </strong>
          ⌄
        </Tool>
        <span className="crumb">/</span>
        <span className="project">{initial.name}</span>
        <div className="spacer" />
        <span
          aria-label="Speicherstatus"
          role="status"
          className={/nicht|Konflikt/.test(status) ? "failure" : "save"}
        >
          {status}
        </span>
        <Tool
          name="Bauen"
          active={guide}
          action={() => {
            setEditor(false);
            setPalette(false);
            setSelected("");
            setNotice("");
            setFocus("");
            setTerrainOnly(false);
            setGuide(!guide);
            setMode(guide ? "all" : "single");
            if (!guide) {
              setY(min.y);
              setOpen(innerWidth >= 960);
            }
          }}
        >
          <Hammer />
          <span className="wide">Bauen</span>
        </Tool>
        <Tool
          name="Editor"
          active={editor}
          action={() => {
            setTerrainOnly(false);
            setEditor(!editor);
            setFocus("");
            setGuide(false);
            setPalette(false);
            setTool("select");
            setNotice("");
            setOpen(false);
          }}
        >
          <PencilRuler />
          <span className="wide">Editor</span>
        </Tool>
        {location.protocol !== "file:" && (
          <Tool
            name="BlueMap"
            active={land.visible}
            action={() => setWorldOpen("manual")}
          >
            <MapIcon />
          </Tool>
        )}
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
        <Tool
          name="Details"
          active={open}
          action={() => {
            setPalette(false);
            setOpen(!open);
          }}
        >
          <PanelRight />
        </Tool>
      </header>
      <main>
        <section className={guide ? "guide" : ""}>
          <canvas
            aria-label="3D-Bauplan"
            ref={canvas}
            onPointerDown={(e) => {
              press.current =
                e.isPrimary && e.button === 0
                  ? { id: e.pointerId, x: e.clientX, y: e.clientY }
                  : null;
            }}
            onPointerMove={(e) => {
              const p = press.current;
              if (p && Math.hypot(p.x - e.clientX, p.y - e.clientY) > 5)
                press.current = null;
            }}
            onPointerCancel={() => (press.current = null)}
            onPointerUp={(e) => {
              const p = press.current;
              press.current = null;
              if (
                p?.id === e.pointerId &&
                Math.hypot(p.x - e.clientX, p.y - e.clientY) <= 5
              )
                pick(e.clientX, e.clientY);
            }}
          />
          {editor && (
            <div className="tools panel">
              <Tool
                name="Auswählen"
                active={tool === "select" || selectingMany}
                action={() => {
                  setTool("select");
                  setMulti(new Set());
                  setNotice("");
                }}
              >
                <MousePointer2 />
              </Tool>
              <Tool
                name="Platzieren"
                active={tool === "place"}
                action={() => setTool("place")}
              >
                <SquarePlus />
              </Tool>
              <Tool
                name="Entfernen"
                active={tool === "remove"}
                action={() => setTool("remove")}
              >
                <Eraser />
              </Tool>
              <Tool
                name="Messen"
                active={measuring}
                action={() => {
                  setTool(measuring ? "select" : "measure");
                  setPoints([]);
                  setSelected("");
                  setNotice("");
                  setPalette(false);
                }}
              >
                <Ruler />
              </Tool>
              <Tool
                name="Blockpalette"
                active={palette}
                action={() => {
                  setOpen(false);
                  setPalette(!palette);
                }}
              >
                <Cube id={brush.id} />
                <span className="wide">{label(brush.id)}</span>
                <SwatchBook />
              </Tool>
              <Tool
                name="Bereich bearbeiten"
                disabled={selectingMany}
                action={() => {
                  setPalette(false);
                  setRange(true);
                }}
              >
                <BoxSelect />
              </Tool>
              <Tool
                name="Rückgängig"
                disabled={!history.past.length}
                action={() => travel(true)}
              >
                <Undo2 />
              </Tool>
              <Tool
                name="Wiederholen"
                disabled={!history.future.length}
                action={() => travel(false)}
              >
                <Redo2 />
              </Tool>
            </div>
          )}
          {selectingMany ? (
            <div className="selection panel">
              <div role="status" aria-label="Mehrfachauswahl">
                {multi.size
                  ? `${multi.size} ${multi.size === 1 ? "Block" : "Blocks"} gewählt`
                  : "Blocks antippen"}
                {!!hiddenMulti && (
                  <small>
                    {hiddenMulti} ausgeblendet · Layer oder Schnitt öffnen
                  </small>
                )}
                {notice && <small>{notice}</small>}
              </div>
              <Tool
                name="Auswahl bearbeiten"
                disabled={!multi.size || !!hiddenMulti}
                action={() => {
                  setPalette(false);
                  setRange(true);
                }}
              >
                <BoxSelect />
              </Tool>
              <Tool
                name="Ausgewählte Blocks entfernen"
                disabled={!multi.size || !!hiddenMulti}
                action={() => {
                  setHistory((h) => removeSelected(h, multi));
                  setMulti(new Set());
                  setNotice("");
                }}
              >
                <Trash2 />
              </Tool>
              <Tool
                name="Mehrfachauswahl beenden"
                action={() => {
                  setMulti(new Set());
                  setTool("select");
                  setNotice("");
                }}
              >
                <X />
              </Tool>
            </div>
          ) : measuring ? (
            <div className="selection panel measurement">
              <div role="status" aria-label="Messung">
                <Measurement
                  a={points[0]}
                  b={points[1]}
                  hasHiddenPoint={hasHiddenPoint}
                />
              </div>
              {points[0] && (
                <Tool name="Messung zurücksetzen" action={() => setPoints([])}>
                  <X />
                </Tool>
              )}
            </div>
          ) : (
            (notice || selection) && (
              <div className="selection panel" data-testid="selection">
                {notice ||
                  (selection && (
                    <>
                      <Cube id={selection.id} />
                      <div>
                        {selection.group && (
                          <small>Gruppe: {selection.group}</small>
                        )}
                        <b>{label(selection.id)}</b> · {selection.x} /{" "}
                        {selection.y} / {selection.z}
                        {guide && (
                          <small>
                            Planwelt: {origin.x + selection.x} /{" "}
                            {origin.y + selection.y} / {origin.z + selection.z}
                          </small>
                        )}
                        <small>
                          {Object.entries(selection.states)
                            .map(([k, v]) => `${k}=${v}`)
                            .join(" · ")}
                        </small>
                      </div>
                      {guide && (
                        <Tool
                          name={
                            built(selection)
                              ? "Markierung entfernen"
                              : "Als gebaut markieren"
                          }
                          active={built(selection)}
                          action={() => setDone(toggle(done, [selection]))}
                        >
                          <Check />
                        </Tool>
                      )}
                      {editor && tool === "select" && (
                        <Tool
                          name="Mehrfachauswahl"
                          action={() => {
                            setMulti(new Set([posKey(selection)]));
                            setSelected("");
                            setPalette(false);
                            setTool("multi");
                          }}
                        >
                          <ListChecks />
                        </Tool>
                      )}
                      {editor && (
                        <Tool
                          name="Block übernehmen"
                          action={() => choose(selection)}
                        >
                          <Pipette />
                        </Tool>
                      )}
                    </>
                  ))}
                <Tool
                  name="Auswahl aufheben"
                  action={() => {
                    setSelected("");
                    setNotice("");
                  }}
                >
                  <X />
                </Tool>
              </div>
            )
          )}
          <div className="views panel">
            <label className="camera-pick" title={views[angle][1]}>
              {angle === "perspective" ? (
                <>
                  <Pyramid />
                  <span>{views[angle][0]}</span>
                </>
              ) : angle === "free" || top ? (
                <Box />
              ) : (
                <b>{views[angle][0]}</b>
              )}
              {(angle === "free" || top) && <span>3D</span>}
              <ChevronDown />
              <select
                value={angle}
                aria-label="Kamerawinkel"
                onChange={(e) =>
                  e.target.value === "bookmarks"
                    ? setPositions(true)
                    : e.target.value === "textures"
                      ? setTextureSettings(true)
                      : view(e.target.value as View)
                }
              >
                {Object.entries(views).map(([id, [, name]]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
                <option value="bookmarks">Kamerapositionen …</option>
                <option value="textures" disabled={!textures || !models}>
                  Lokale Blocktexturen …
                </option>
              </select>
            </label>
            <Tool name="Draufsicht" active={top} action={() => view("top")}>
              <svg
                className="needle"
                data-testid="north"
                aria-hidden="true"
                viewBox="0 0 24 24"
              >
                <path
                  d="M9 7V1L15 7V1"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path d="M12 8L6 16L12 14L18 16Z" fill="currentColor" />
                <path
                  d="M12 23L6 17L12 15L18 17Z"
                  fill="currentColor"
                  opacity=".45"
                />
              </svg>
              <span>Oben</span>
            </Tool>
            {!guide && land.visible && land.tiles.length > 0 && (
              <label className="terrain-opacity" title="Gelände-Deckkraft">
                <span>Gelände</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label="Gelände-Deckkraft"
                  aria-valuetext={`${landPercent} %`}
                  value={landPercent}
                  onChange={(e) =>
                    setLand({
                      ...land,
                      opacity: e.currentTarget.valueAsNumber / 100,
                    })
                  }
                />
                <span className="terrain-opacity-value" aria-hidden="true">
                  {landPercent} %
                </span>
              </label>
            )}
            {!editor &&
              !guide &&
              land.visible &&
              land.tiles.length > 0 &&
              landPercent > 0 && (
                <Tool
                  name="Nur Gelände"
                  active={terrainOnly}
                  action={() => setTerrainOnly(!terrainOnly)}
                >
                  <MountainSnow />
                  <span>Nur Gelände</span>
                </Tool>
              )}
          </div>
          {guide && (
            <div className="guidebar panel">
              {focus && (
                <Tool
                  name="Hervorhebung aufheben"
                  active
                  action={() => setFocus("")}
                >
                  <X />
                </Tool>
              )}
              <Tool
                name="2D-Raster"
                active={flat}
                action={() => {
                  setMode("single");
                  view("top");
                  setGrid(true);
                  api.current?.grid(true);
                }}
              >
                <Grid3x3 />
                2D
              </Tool>
              {(
                [
                  ["below", "Vorschau darunter", ArrowDownToLine],
                  ["above", "Vorschau darüber", ArrowUpFromLine],
                ] as const
              ).map(([side, name, Icon]) => (
                <Tool
                  key={side}
                  name={name}
                  active={mode === "single" && ghost[side]}
                  action={() => {
                    setGhost(
                      mode === "single"
                        ? { ...ghost, [side]: !ghost[side] }
                        : { below: side === "below", above: side === "above" },
                    );
                    setMode("single");
                  }}
                >
                  <Icon className={side} />
                </Tool>
              ))}
              <Tool
                name="Gebautes ausblenden"
                active={hide}
                action={() => setHide(!hide)}
              >
                <EyeOff />
              </Tool>
            </div>
          )}
          <nav className="panel">
            <Tool name="Vergrößern" action={() => api.current?.zoom(1.25)}>
              <Plus />
            </Tool>
            <Tool name="Verkleinern" action={() => api.current?.zoom(0.8)}>
              <Minus />
            </Tool>
            <Tool name="Einpassen" action={() => view(angle)}>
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
            <Tool
              name="Schnitt"
              active={cut}
              action={() => {
                if (!cut) setLimit(Math.floor((min[axis] + max[axis]) / 2));
                setCut(!cut);
              }}
            >
              <Scissors />
            </Tool>
            <Tool
              name="Aushubplanung"
              action={() => setSpaces(true)}
              active={zones.length > 0}
            >
              <Shovel />
            </Tool>
          </nav>
          {cut && (
            <div className="panel cuts">
              <div className="row">
                {(["x", "y", "z"] as const).map((a) => (
                  <Tool
                    key={a}
                    name={"Schnitt " + a.toUpperCase()}
                    active={axis === a}
                    action={() => {
                      setAxis(a);
                      setLimit(Math.floor((min[a] + max[a]) / 2));
                    }}
                  >
                    {a.toUpperCase()}
                  </Tool>
                ))}
                <Tool name="Schnitt aus" action={() => setCut(false)}>
                  <X />
                </Tool>
              </div>
              <label>
                Bis {axis.toUpperCase()} {origin[axis] + limit}
                <input
                  type="range"
                  aria-label="Schnittebene"
                  min={min[axis] - 32}
                  max={max[axis] + 32}
                  value={limit}
                  onChange={(e) => setLimit(+e.target.value)}
                />
              </label>
              {guide && <small>Abschluss gilt für den ganzen Layer.</small>}
            </div>
          )}
          <div className="dock panel">
            {guide && (
              <div className="row completion">
                <div data-testid="progress">
                  <b>
                    {blocks.length
                      ? Math.round((completed * 100) / blocks.length)
                      : 0}{" "}
                    %
                  </b>{" "}
                  <small>
                    {completed} / {blocks.length}
                  </small>
                  <progress max={blocks.length || 1} value={completed} />
                </div>
                <Tool
                  disabled={!layer.length}
                  name={complete ? "Layer öffnen" : "Layer abschließen"}
                  active={complete}
                  action={() => setDone(toggle(done, layer))}
                >
                  <CheckCheck />
                  {complete ? "Öffnen" : "Abschließen"}
                </Tool>
              </div>
            )}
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
              <output>Y {origin.y + y}</output>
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
            {angle === "free" || angle === "perspective"
              ? "Ziehen zum Drehen"
              : "Ziehen zum Verschieben"}{" "}
            · Scrollen zum Zoomen
          </div>
        </section>
        {palette && (
          <Palette
            prefs={palettePrefs}
            favorite={(id) => updatePalette(toggleFavorite(palettePrefs, id))}
            close={() => setPalette(false)}
            pick={(id) => choose({ id, states: {} })}
          />
        )}
        {guide && open && (
          <Inventory
            focus={focus}
            setFocus={setFocus}
            packed={packed}
            setPacked={setPacked}
            blocks={blocks}
            layer={layer}
            layerY={y}
            done={done}
            close={() => setOpen(false)}
          />
        )}
        {!guide && open && (
          <aside>
            <div className="intro">
              <div className="row">
                <span className="eyebrow">
                  <MountainSnow />{" "}
                  {sample
                    ? "BEISPIELPROJEKT"
                    : (initial.source?.format ?? "LOKALES PROJEKT")}
                </span>
                <Tool name="Schließen" action={() => setOpen(false)}>
                  <X />
                </Tool>
              </div>
              <h1>{initial.name}</h1>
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
              <Boxes />{" "}
              {mode === "below" ? "Blocks im Layer" : "Sichtbare Blocks"}{" "}
              <small>{listedCount}</small>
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
const root = createRoot(document.getElementById("root")!);
let sequence = 0;
function show(draft: Draft, conflict?: ProjectConflict) {
  root.render(<App key={++sequence} initial={draft} conflict={conflict} />);
}
load()
  .then(async (draft) => {
    if (draft.remote && syncAvailable() && navigator.onLine) {
      try {
        return show(await openRemote(draft.remote, AbortSignal.timeout(4000)));
      } catch (e) {
        if (e instanceof ProjectConflict) return show(draft, e);
      }
    }
    show(draft);
  })
  .catch(() =>
    root.render(
      <p role="alert">
        Lokaler Entwurf nicht lesbar. IndexedDB prüfen und neu laden. Es wurde
        nichts überschrieben.
      </p>,
    ),
  );

# Agent-CLI

`npm ci`, Node 24+; kein Browser oder LLM nötig. Lokal arbeiten, nicht auf einem produktiven Server. CLI schreibt nur stdout; Fehler als JSON auf stderr und Exitcode ungleich 0. Bei Shell-Umleitung neue Dateinamen wählen, keine Eingabe überschreiben (`set -C` in Bash). Beispiel in einem frischen Verzeichnis im Projekt:

```sh
mkdir -p artifacts
set -C
npm run -s agent -- create_project Kammer < examples/room.ops.json > artifacts/room.plancraft.json
npm run -s agent -- validate_project artifacts/room.plancraft.json
npm run -s agent -- render_preview artifacts/room.plancraft.json iso > artifacts/room.svg
npm run -s agent -- get_materials artifacts/room.plancraft.json
```

Das Beispiel erzeugt eine Hülle mit 236 Platzierungen, Eingang, Fenster und Lantern. JSON über das Logo importieren. SVG ist eine schematische Zellansicht, keine Prüfung der Minecraft-Mechanik oder des Untergrunds.

| Befehl | Ergebnis |
|---|---|
| `create_project NAME` | neues Projekt mit Operationen von stdin (leer = keine Aktionen) |
| `apply DATEI` | Operationen von stdin, gibt neuen Plan aus, Original bleibt unverändert |
| `set_bluemap DATEI MAP RADIUS X Y Z` | setzt den Weltursprung (X/Y/Z) und markiert den Plan für automatisches Laden von BlueMap |
| `import_schematic DATEI` / `import_litematic DATEI` | konvertiertes Projekt mit Quellmetadaten |
| `validate_project DATEI` | statischer v1-Bericht: Anzahl, Fortschritt, lokale Grenzen; keine Funktionsprüfung |
| `export_project DATEI` | normalisiertes JSON |
| `get_block DATEI X Y Z` | lokale Platzierung oder null (kein Terrainschluss) |
| `get_layer DATEI Y` | Array der lokalen Ebene |
| `get_materials DATEI [Y]` | total, built, size je Item-ID |
| `render_preview DATEI [iso\|top\|front\|side]` | eigenständiges SVG |

`set_bluemap` akzeptiert ausschließlich `world`, `world_the_nether` oder `world_the_end` und einen Radius von 0 bis 32. Die drei Koordinaten setzen den Weltursprung des Plans (lokale Position 0/0/0); die Oberfläche wird beim Öffnen um Planmitte und Grenzen geladen. Nur verwenden, wenn BlueMap tatsächlich für die Planung verwendet wurde. Der Befehl verschiebt keine Platzierungen; ein Export/CLI-Durchlauf erhält den Marker. Ohne Marker bleibt das bisherige manuelle, cache-only Verhalten beim Öffnen bestehen. Beispiel: `npm run -s agent -- set_bluemap artifacts/room.plancraft.json world 8 120 64 -30 > artifacts/room-marked.plancraft.json`.

`-` als Datei liest stdin (außer `apply`). Operationen sind ein JSON-Array bis 2 MiB und 10.000 Einträge, zusammen max. 1 Mio. betrachtete Zellen. `place_block` / `remove_block` mit `at:[x,y,z]`; `fill_region`, `create_room` (geschlossene Hülle), `create_tunnel` (offene Stirnseiten; `axis:"x"` oder `"z"`) mit `from` und `to`, je inklusive und aufsteigend. Alle außer Entfernen erwarten `id` und optional `states`. Überbauen nur mit `replace:true`. Innenraum bleibt unberührt, kein automatisches Löschen oder Aushub. Ausgaben unterliegen [JSON-Grenzen](PROJECT.md). Keine Behauptung über Redstone-Funktion oder Survival-Platzierbarkeit.

`calculate_excavation DATEI` gibt die Vereinigung der geplanten `dig`-Zellen (`requested`), Freiraumzahl (`clear`), lokale Konfliktpositionen zwischen Freiraum und Plan (`conflicts`) und `actual:null` aus. Keine Hochrechnung aus unbekanntem Untergrund.

Zusätzliche Operationen ohne `id` mit `from` und `to` (lokale XYZ-Min/Max-Ecken inkl.): `rotate_selection` dreht im Uhrzeigersinn um 90° und behält die Min-Ecke des Auswahlrahmens; `mirror_selection` mit `axis:"x"` oder `"z"` kehrt diese Koordinate um. `move_selection` und `copy_selection` benötigen `delta:[dx,dy,dz]`. Kein Überschreiben auch bei `replace:true`. Jeder Schritt durchsucht den Plan und kostet dessen Blockzahl aus dem Budget. Nur Platzierungen werden transformiert, nicht Zonen, Block-Entity-Quelldaten oder Fortschritt.

```json
[{"op":"rotate_selection","from":[-4,0,-3],"to":[4,5,3]}]
```

`npm run -s agent -- export_schematic DATEI [DATAVERSION] > neuer-plan.schem` schreibt binäres gzip auf stdout, nie direkt auf ein Terminal. `-` statt DATEI liest JSON von stdin. Ohne explizite Versionsnummer wird nur eine vorhandene DataVersion der Quelle verwendet, sonst Abbruch. Exitcode prüfen und keine bestehende Datei als Ausgabe wählen. Grenzen in [IMPORT](IMPORT.md).

`{"op":"group_selection","from":[-10,0,-7],"to":[10,0,9],"name":"Fundament"}` weist vorhandene Blocks zu, `name:null` entfernt die Zuordnung. `onlyGroup:"Fundament"` schränkt diese und die vier anderen Auswahloperationen auf Mitglieder im Auswahlquader ein. Drehpunkt bleibt die Ecke des Auswahlquaders. Kopien behalten die Gruppenzuordnung. `get_materials DATEI [Y] --group Fundament` liefert nur diese Gruppe; unbekannte Namen sind Fehler, eine leere Schicht ergibt `{}`.

Für `rotate_selection`, `mirror_selection`, `move_selection`, `copy_selection`, `group_selection` und `replace_blocks` kann `cells:[[x,y,z],…]` den Auswahlquader vollständig ersetzen. 1 bis 512 eindeutige, bereits belegte lokale Zellen; nicht mit `from`, `to` oder `onlyGroup` kombinieren. Der Rahmen dieser Zellen definiert nur Rotation und Spiegelung; Zellen zwischen den markierten Punkten bleiben aus der Auswahl ausgeschlossen.

```json
[{"op":"copy_selection","cells":[[-3,0,0],[3,0,0]],"delta":[0,2,0]}]
```

`get_materials` meldet pro Item `total`, `built`, `supplied` (eingepackt und noch nicht verbaut) und `size` (Stackgröße). Fehlmenge = `total - built - supplied`. `apply` erhält passende Einkaufsmarken.

**Materialtausch** (`apply`): inklusive lokaler Grenzen, optional `onlyGroup`, exakte IDs statt Inventarnamen. Beispiel für das ganze Dach der Waldhütte:

```json
[{"op":"replace_blocks","from":[-10,0,-7],"to":[10,11,9],"source":"minecraft:deepslate_tile_stairs","id":"minecraft:oak_stairs"}]
```

Kosten pro Schritt: Plangröße, nicht umschlossenes Volumen. Nur explizite Familien in `src/core/registry.ts`; kein Schließen auf Kompatibilität aus Namenssuffixen. State-Schlüssel müssen passen, Werte werden unverändert übernommen, nicht auf Vanilla-Gültigkeit geprüft. Keine `states`-Overrides. Fehler bei fehlenden Treffern, inkompatiblen IDs, identischem Ersatz oder Überschreiten des 512-Typen-Limits; kein Teilresultat. Keine Bewegung, kein neuer belegter Ort. Position, Gruppe und ursprüngliche Importmetadaten bleiben erhalten.

### Formen

`draw_line` verbindet beliebig gerichtete Endpunkte inklusive. Schritte entlang der längsten Achse; halbe Zwischenwerte werden Richtung +∞ gerundet. Die Zellmenge ist bei umgekehrten Endpunkten identisch. `draw_rectangle` zeichnet nur den Rand in XY, XZ oder YZ (eine Koordinate gleich, zwei aufsteigend). Für gefüllte Rechtecke `fill_region`, für Hohlquader `create_room` verwenden. Budget: Linienlänge in Zellen bzw. Volumen der umschließenden Box. Beispiel:

```json
[
  {"op":"draw_rectangle","id":"minecraft:stone_bricks","from":[-7,0,-5],"to":[7,0,5]},
  {"op":"draw_line","id":"minecraft:oak_log","states":{"axis":"x"},"from":[7,1,0],"to":[-7,1,0]}
]
```

`draw_circle` (achsparalleles Quadrat, eine konstante Achse) und `draw_sphere` (Würfel) verwenden inklusive Min-/Max-Ecken, Durchmesser ab zwei Blocks. Voreinstellung: nur Rand/Hülle. Für eine Scheibe oder volle Kugel `"solid":true` ergänzen. Das Arbeitsbudget zählt die ganze Box. Leere Innenpositionen sind keine geplante Luft.

**Beispiel Orbit:** `npm run -s agent -- create_project Orbit < examples/orbit.ops.json` erzeugt eine Skulptur mit 1.066 Platzierungen in 24 Layern. Ausgabe in eine neue `.plancraft.json`-Datei umleiten und im Projektmenü importieren. Statisch geprüft, nicht in Minecraft gebaut. Für die frei liegenden Ringe sind in Survival temporäre Hilfsblöcke einzuplanen; sie sind nicht Teil der Materialliste.

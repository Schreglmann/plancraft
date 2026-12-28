# BlueMap · Oberfläche, keine Weltkopie

## Read-only-Probe 2026-12-28

- `https://minecraft.schreglmann.at` und `/settings.json`: HTTP 200; Webapp-Konfiguration meldet 5.31 (kein unabhängiger Zugriff auf Plugin-JAR). Drei verfügbare Maps, jeweils `/maps/{id}/settings.json` 200. Keine privaten Koordinaten, Tiles oder Weltinhalte versionieren.
- Alle geprüften Maps: hires tileSize 32×32, translate 2/2, scale 1/1. Lowres im geprüften Overworld-Setup: 500×500, Faktor 5, drei LODs. HiRes-Index `floor((Weltwert-2)/32)` je X/Z, auch negativ. Ordner `/maps/{id}/tiles/0/x…/z….prbm`, je Ziffer eine Ebene; z.B. synthetisch -123/45 → `x-1/2/3/z4/5.prbm`. Stichprobe 200, gzip, application/octet-stream, PRBM v1, nicht indexiert; LOD 1 als PNG bestätigt. Die Geometrie enthält Dreiecke, keine zuverlässigen Block-IDs.
- Antwort auf Origin localhost:5173 ohne Access-Control-Allow-Origin. Deshalb ausschließlich gleichursprünglicher, eng begrenzter Adapter im lokalen Vite-Dev- und Preview-Server. Er baut die URL aus Map-Allowlist und ganzzahligen Indizes auf, leitet keine Cookies oder Header des Nutzers weiter, folgt keinen Redirects. Nur lokaler Entwicklungsbetrieb, **keine Authentifizierung**. Nicht öffentlich freigeben. Standalone-Datei ohne Server: kein Terrain.
- Cache-Control `public, max-age=86400, stale-if-error=604800`. Globales settings.json mit ETag/Last-Modified und 304 auf If-None-Match. Die geprüften Tile-Antworten und Map-Settings ohne diese Validatoren. Globale Settings sind kein Beleg für einzelne Tile-Änderungen. Daher kein Polling. Nur manuell neu laden, kein automatisches Umgehen fremder Caches.

## Implementierung und Grenzen

`src/world/tiles.ts` liest nur Float32-Positionen aus nicht indexiertem PRBM v1. Eigene neutrale Beleuchtung ohne fremde Texturen. Lokaler Blockmittelpunkt ist ganzzahlig; Oberfläche wird relativ zum Planursprung um die halbe Zelle versetzt. Fehlende Tiles bleiben unbekannt. Kein unterstelltes Gestein, keine garantierte Vollständigkeit von Gebäuden. Aus dem Oberflächenmodell folgen keine sicheren Volumenkollisionen.

Lazy Loading nach explizitem Klick, Radius als quadratischer Ausschnitt ±0–32 inkl. Grenzen, bis zu neun ganze Tiles, mittleres zuerst. 4 MiB gzip pro Tile, 16 MiB entpackt, max. 500.000 Vertices pro Tile, 24 MiB Positionsdaten pro Auswahl. 32 MiB LRU für komprimierte Daten in IndexedDB (ohne DB-Overhead), Schlüssel pro Map/Tile, parallele Lesevorgänge zusammengelegt. Cache-Löschen betrifft nur die gewählte Map, nicht die laufende 3D-Ansicht. Zeitangabe = letzter Abruf, nicht Erstellungszeit. Planursprung, Kartenwahl, Deckkraft und Sichtbarkeit werden lokal pro Entwurf gespeichert. Beim Öffnen nur aus dem Cache rekonstruieren, niemals ungefragt fehlende Tiles laden. Die Kartenwahl ist nicht Teil des JSON-Exports. Dialog schließen bricht die Übernahme ab; eine bereits angefragte Kachel darf den Cache noch erreichen. LOD-Umschaltung, automatische Änderungserkennung und alternative BlueMap-Konfigurationen noch offen.

## Quellen und Nachweis

[Offizielle Wiki](https://bluemap.bluecolored.de/wiki/) · [BlueMap v5.31 – Webapp-Code](https://github.com/BlueMap-Minecraft/BlueMap/tree/68d66b4017723f4f8e8713eea5db18ec601b7352/common/webapp/src/js) (`map/Map.js`, `map/TileLoader.js`, `map/hires/PRBMLoader.js`, `util/Utils.js`) · [PRBMWriter.java](https://github.com/BlueMap-Minecraft/BlueMap/blob/68d66b4017723f4f8e8713eea5db18ec601b7352/core/src/main/java/de/bluecolored/bluemap/core/map/hires/PRBMWriter.java).

Ohne Netz: `npm test` für Grenzen, Pfade, LRU und Deduplizierung. Optional `PLANCRAFT_PRBM=/pfad/zur/entpackten.prbm npm test`. Nur mit Erlaubnis für den Read-only-Abruf: `PLANCRAFT_LIVE=1 npm run e2e -- world.spec`. Prüft HTTP-Beschränkungen, tatsächlichen WebGL-Bildunterschied, Projekt-Y und einen einzelnen Tile-Request über zwei Aufrufe mit Reload. Kein Test auf dem Minecraft-Server.

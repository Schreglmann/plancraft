# Architektur

Vite baut eine lokal betreibbare React/TypeScript-App. Kein externer Dienst zum Bearbeiten nötig. Zielbild (Umsetzungsstand siehe PROGRESS):

- **src/core**: reine, deterministische Operationen auf dünn besetzten ganzzahligen XYZ-Koordinaten. +Y oben, +X Osten, +Z Süden. Projektursprung plus lokal = Welt. Fehlender Planeintrag sagt nichts über die Welt. Registry: namespaced IDs und States unabhängig vom sichtbaren Modell. Materialregeln wandeln in Inventory-Items um.
- **Renderer**: Three.js, Instanzen statt eines Mesh pro Block. Kamera unabhängig vom sichtbaren Layer. Später Chunks, Atlas und lokale Assets. Die 2D-Ansicht liest dieselben Daten.
- **Editor und Bauhilfe**: Änderungen als Diffs; gebaut ist eine Eigenschaft der konkreten Platzierung. UI steuert Kernoperationen, nicht umgekehrt. Lokale Persistenz via IndexedDB; später versionierte Projekte und optionaler, per vorgeschaltetem Proxy geschützter Node/SQLite-Sync mit Konfliktprüfung.
- **Dateien/Agenten**: begrenzte Worker für Fremdformate; CLI und UI verwenden dieselben Validierungen, keine LLM-Pflicht. DataVersion nicht aus einer Versionsbezeichnung raten.
- **Terrain**: separater BlueMap-Adapter und LRU-Cache. Nur nachgewiesene Oberflächen sind bekannt. Keine Regiondateien; Annahmen, Aushub, Leerräume und Neubau bleiben getrennt. Keine Tests auf dem Live-Server.

### Editor und lokaler Entwurf

`core/edit.ts` speichert maximal 200 inverse Einzeldiffs bei unveränderlichen Plan-Snapshots. Raycaster ordnet Instanzindizes ihren Ursprungsblöcken zu. `storage.ts` serialisiert Schreibaufträge und prüft die Revision im selben IndexedDB-Update (plancraft-v1 / drafts / cabin). Lesefehler dürfen keinen neuen Default-Entwurf über den alten schreiben. Vorerst vollständige Snapshots, keine Sync-Schnittstelle.

`core/limits.ts` hält die gemeinsamen Block- und Platzierungsgrenzen für manuelle Bearbeitung, Zeichenoperationen und das JSON-Format. Bei abgewiesenen Klicks ändern sich weder Plan noch Undo-/Redo-Verlauf. Paletten-Favoriten und die acht letzten unterstützten IDs liegen als browserlokale Präferenzen separat vom IndexedDB-Entwurf: kein Teil von JSON, Baufortschritt oder Sync. Das gesamte Exportdokument ist zusätzlich auf 32 MiB begrenzt. Das Messwerkzeug hält zwei flüchtige Zellmittelpunkte; sein Overlay ist weder Teil der Blockinstanzen noch pickbar und filtert die Endpunkte nach dem sichtbaren Layer und Schnitt. Die Mehrfachauswahl speichert bis zu 512 Zellschlüssel, nutzt einen gemeinsamen Linienpuffer und erzeugt beim Löschen einen einzigen Diff. Ausgeblendete Auswahlzellen sperren Lösch- und Transformationsaktionen. `applyOps` prüft explizite Zelllisten und nutzt deren Grenzen nur als Dreh-/Spiegelrahmen, nicht für die Mitgliedschaft.

### Bauhilfe

`done` ist ein Set aus serialisierten Koordinaten, IDs und sortierten State-Paaren; vor 0.3 gespeicherte Entwürfe erhalten ein leeres Set. Nur im Plan vorhandene exakte Treffer zählen. `core/materials.ts` bildet ausgewählte States auf Bedarfszahlen ab. Packbedarf rundet Fehlmengen je Item auf Slots auf, summiert diese und teilt durch 27; fehlende Shulker Boxes selbst werden separat gelistet. Die optionale Rohmaterialansicht reduziert Fehlmengen über einen versionsgebundenen Teilgraphen (`core/crafting.ts`); Verbraucher werden vor ihren Zutaten ausgewertet, sodass gemeinsame Bedarfe erst nach Aggregation gerundet werden. Ghost-Instanzen bleiben aus dem Picking-Index heraus. Die flache Ansicht nutzt die gleiche orthografische Kamera mit gesperrter Drehung und einheitlichen Zellen.

Dateien: `src/io/nbt.ts` liest Java-NBT, `src/io/convert.ts` normalisiert Platzierungen. Formate, Limits, Grenzen und Testquellen: [Import](docs/IMPORT.md).

### Projektwechsel

`versions.ts` speichert pro Entwurf bis zu fünf benannte Schnappschüsse als validiertes Plancraft-JSON in einem separaten IndexedDB-Store. Ein atomarer Update begrenzt Anzahl und UTF-8-Datenmenge (16 MiB je Entwurf). Wiederherstellen liest und validiert den Schnappschuss erneut und erzeugt eine neue Projekt-ID, ohne den Originalentwurf oder dessen Sync-Link anzufassen. Die Versionsliste selbst wird nicht exportiert oder synchronisiert.

Importe werden lokal im dedizierten Worker verarbeitet (20 s Zeitlimit); erst die Bestätigung legt eine UUID, einen Listenindex und den aktiven Schlüssel in einer IndexedDB-Transaktion an. „cabin“ bleibt der kompatible Beispielschlüssel. Projektwechsel initialisiert die Szene separat. Sperre bei nicht gespeichertem Stand: eine Speicherbestätigung gilt nur für den zum Renderzeitpunkt identischen Snapshot. Datei-Metadaten beziehen sich auf das Original, nicht auf spätere Änderungen.

`src/agent.ts` ist eine lokale stdin/stdout-Grenze. `src/core/operations.ts` arbeitet auf einer Kopie und veröffentlicht nur ein validiertes Ergebnis. `core/preview.ts` erzeugt SVG ohne Browser oder externe Assets. Keine LLM-Abhängigkeit.

`src/world` kapselt BlueMap. Nur serverseitiges `proxy.ts` verlässt den Origin. Neutraler eigener PRBM-Reader, komprimierter persistenter LRU und separater Three.js-Layer ohne Editor-Picking. Die 2D-Kartenwahl zeichnet ausschließlich das zugeschnittene Farbfeld von LOD-1-PNGs. PNG und PRBM teilen das Cachebudget, nicht die Koordinatentransformation oder den Ladezeitpunkt. Wo die Webapp allein als Datei läuft, gibt es keinen Proxy. [Details](docs/BLUEMAP.md).

`site` enthält nur die lokale Kartenansicht, nie Meshes. Rehydratation greift ausschließlich auf `cached()` zu. Clipping filtert Plan-Instanzen vor dem Picking und schneidet Terrain im Shader. Globale Materialberechnung und Layer-Abschluss bleiben unabhängig davon.

`core/space.ts` trennt Quader für Aushub und Freiraum von Bau- und Weltinformationen. `world/intersection.ts` vergleicht auf Anforderung geladene Dreiecke mit leicht verkleinerten Einheitszellen (reine Berührung zählt nicht). Nach 1,5 Mio. Kandidaten werden Teilergebnisse gekennzeichnet. Bei Änderung an Plan, Ursprung oder Oberflächen verlieren Treffer ihre Gültigkeit. Keine Schlussfolgerung über verdecktes Volumen.

`core/operations` ist auch Einstieg für Bereichsaktionen des Editors. `selection` transformiert nur besetzte Zellen und allgemeine States (facing, axis, horizontale Anschlüsse, orientation, Stairs, Rails, hinge, Chest-Seite, rotation); sonstige Eigenschaften bleiben erhalten. Erst nach Prüfung aller Zielpositionen wird die neue Map übernommen. `batch` hält pro Schritt Vorher/Nachher-Diffs; Limit 200 Schritte und 100.000 geänderte Positionen. Bei Undo bleiben Markierungen über den Block-Stamp zuordenbar.

`io/schem` schreibt nur die benötigten NBT-Typen und ASCII-Schlüssel des Sponge-v3-Platzierungsformats. Speicher nach Volumen- und Palettengrenzen reservieren. `CompressionStream` läuft in Browser und Node, Binärausgabe ohne CLI-Zeilenumbruch. Keine stillschweigende Rekonstruktion numerischer Block-Entity-Tagbreiten.

`render/models.layers` zerlegt einen Block in achsparallele Quader pro Material. `scene` bündelt sie einschließlich Waterlogging per Instancing, behält für Picking den ursprünglichen Block und für 2D genau ein Feld. States für Verbindungen haben Vorrang vor approximativer Nachbarerkennung. Ein Piston Head ist kein separates Inventory-Item. Technische Formen sind symbolisch, keine Kopien aus dem Client, kein Physikmodell.

Gruppen sind ein optionales Planungsattribut der Platzierung, kein Minecraft-State. Auswahl und History verwenden die bestehenden Map-Diffs, Fortschritt ignoriert das Attribut. Keine zusätzlichen IndexedDB-Tabellen; leere Gruppen existieren nicht.

`npm run build` schreibt nach Vite aus dem Service-Worker-Template, Manifest, Icons und gebauten CSS-/JS-Dateien eine versionierte App-Shell mit Integritätswerten. Nur exakt gelistete GETs und die Startnavigation sind cachefähig. Keine Projekt-/API-Daten in Cache Storage. Projekt- und Kachelspeicher bleiben davon getrennt. Aktivierung nach Schließen alter Clients entfernt nur alte Shell-Caches im selben Scope. Der Projektdialog prüft die tatsächliche Dateiliste per MessageChannel. Pro Origin nur eine Plancraft-Installation betreiben (IndexedDB gilt originweit). Reverse Proxy darf statische Dateien nicht umschreiben. App-Shell und lokale Entwürfe sind keine Zugriffssperre für gemeinsam verwendete Browserprofile.

`server/app` liefert nur statische Build-Pfade und die expliziten API-Routen. `server/sync` hat keine eigene Identitäts- oder Schlüsselprüfung, validiert vollständige Projekte, begrenzt Eingaben, nutzt gebundene SQLite-Parameter und bedingte atomare Updates nach Revision. API-Antworten sind privat und nicht cachebar. SQLite-WAL-Snapshots über die native Backup-API.

Pangolin schützt den gesamten Origin; der Sync-Client speichert oder sendet keinen Plancraft-Schlüssel. Pro gemeinsamer Projekt-ID führt der Server den einzigen verbindlichen Stand. IndexedDB hält den Offline-Cache, ausstehende Änderungen und die Inhaltsbasis der geladenen Revision; Listenstände aktualisieren nie diese Basis. Die Verknüpfung wird beim Duplizieren und beim JSON-Export nicht übernommen. Abruf, Synchronisation und Konfliktauflösung nutzen denselben Lock pro Entwurf. Eine ausdrückliche Ablösung des Serverinhalts verwendet weiterhin `If-Match`; Änderungen seit Öffnen der Konfliktanzeige verlangen eine erneute Entscheidung.

Deployment: `npm run build:server` bündelt den Server als Node-ES-Modul mit Vite SSR, getrennt vom Browser-Build. Das Runtime-Image braucht ausschließlich Node, package.json, dist und server-dist/start.js. Secrets werden erst beim Start eingebunden.

Ab 1.024 sichtbaren Platzierungen lässt `render/surface` in 3D vollständig eingeschlossene Zellen aus. Nur sechs bekannte, deckende Vollwürfel schließen eine Zelle ein. Grundlage ist der tatsächlich sichtbare Ausschnitt nach Filtern; keine Änderung an Plan, Material- oder Fortschrittsdaten. Im 2D-Raster erfolgt die Auswahl per Ebenenschnitt und Lookup in der sichtbaren Zellmenge statt über die verkleinerte Zeichengeometrie.

`render/framing.ts` bestimmt Ziel und Maßstab aus allen aktuellen Platzierungen bei Öffnen, Ansichtswahl und Einpassen. Kein Neu-Zentrieren bei Layerwechsel, Ausblenden oder Schnitt. Die vier Himmelsrichtungen sind Kamerastandorte. Horizontale Blickstrahlen können keine leere Bodenposition treffen. Die Draufsicht korrigiert die Polabweichung von OrbitControls vor dem Zeichnen, damit auch weit auseinanderliegende Y-Ebenen deckungsgleich bleiben.

Perspektive und Orthografie verwenden dieselbe Szene und einen OrbitControls-Listener. Rendern und Picking nutzen dieselbe aktive Kamera. In Perspektive wird der Zielabstand verändert, die vertikale Bildöffnung hängt vom Seitenverhältnis ab. Nur die orthografische Draufsicht aktiviert das 2D-Raster.

Kamerapositionen sind optionaler Teil des lokalen Draft-Snapshots (IndexedDB mit Revisionsprüfung), nicht von Portable. `render/bookmarks.ts` liest drei Plätze einzeln; fehlerhafte Einträge verwerfen nicht den restlichen Entwurf. Der Renderer speichert Projektion/Bedienmodus, Position, Orbit-Ziel, Zoom und Maßstab in lokalen Plankoordinaten, keine Layer- oder Fortschrittsdaten. Die Nadel verwendet den Orbit-Azimut unabhängig vom Neigungswinkel, in der Draufsicht fest 0.

Zeichenwerkzeuge und Agent teilen `applyOps`. Die UI berechnet die Vorschau auf einer Plankopie und übernimmt genau diese per `batch`. Damit gelten dieselben Grenzen und Kollisionen für Anzeige und Ausführung. Die UI setzt kein `replace`. Die 3D-Linie interpoliert auf der längsten Achse ohne Volumenschleife. Die rechteckige Kontur verwendet die beiden nicht konstanten Achsen.

`core/round.ts` vergleicht den quadrierten Abstand der Zellmitten mit dem quadrierten Radius in doppelten Einheiten. Auch bei geradem Durchmesser gibt es keine Rundung des Mittelpunkts. Randzellen gehören zur Füllung und haben mindestens einen äußeren Flächennachbarn in der Zeichenebene bzw. im Raum. Der am weitesten entfernte Nachbar liegt in Richtung der größten absoluten Abstandskomponente.

## Vanilla-Stackgrößen

`src/core/stackSizes.ts` enthält ausschließlich Item-IDs mit Standardgrößen 1 und 16; 64 ist Standard und Fallback. Datenquelle: [offizieller Java-26.4.1-Server](https://piston-data.mojang.com/v1/objects/20079a472e74225dc17f924ae69eb7710b372f58/server.jar), DataVersion 5141; Archiv-SHA1 mit Mojangs Manifest abgeglichen. Der lokale Report enthält 1686 Größen (249 × 1, 69 × 16, 1368 × 64). Keine JARs, Ressourcen oder kompletten Reports im Repository. Block-zu-Item-Zuordnung bleibt unabhängig davon und ist noch nicht vollständig.

Reproduktion im separaten, leeren Arbeitsverzeichnis mit Java 25; dabei wird kein Spielserver gestartet:

```sh
java -DbundlerMainClass=net.minecraft.data.Main -jar /abs/server.jar --reports --output generated
python3 /abs/plancraft/scripts/generate-stacks.py /abs/server.jar generated/reports \
  --check /abs/plancraft/src/core/stackSizes.ts
```

Ohne `--check` gibt das Skript die reproduzierte TypeScript-Datei auf stdout aus. `components.minecraft:max_stack_size` liegt hier unter `reports/minecraft/components/item/`, nicht in einer gemeinsamen `items.json`.

## Wandvarianten in Materiallisten

63 Aliase wurden in Java 26.4.1 mit `Block.asItem()` ermittelt; Blöcke und States verbleiben unverändert im Plan. Materialfokus, Einkaufsmarken und Exporte arbeiten mit der zugeordneten Inventar-ID. Alte lokale Markierungen behalten ihren bisherigen Schlüssel; JSON schreibt die Inventar-ID und akzeptiert bei diesen Alias-Blöcken auch den alten Block-ID-Eintrag, niemals beide für dieselbe Markierung.

Nach dem Report-Befehl oben stehen `versions/` und `libraries/` im Scratch-Arbeitsverzeichnis. Java 25 startet nur den Vanilla-Registry-Bootstrap, keinen Spielserver. Aus diesem Verzeichnis reproduzieren (Linux/macOS):

```sh
CP=$(python3 -c 'from pathlib import Path; print(":".join(str(p) for d in ("versions", "libraries") for p in sorted(Path(d).rglob("*.jar"))))')
java -cp "$CP" /abs/plancraft/scripts/GenerateWallItems.java > wallItems.ts
diff -u /abs/plancraft/src/core/wallItems.ts wallItems.ts
```

## Browserlokale Texturen

Der Node-Server kann die per SHA-256 festgelegte Java-26.4.1-Client-JAR neben der SQLite-Datei beim Start lesen. `/api/textures/defaults` liefert nur die erlaubten Block-PNGs, nie das Archiv. Das Frontend lädt die Texturen automatisch vom eigenen Origin und speichert sie getrennt von manuellen Overrides in IndexedDB. Reihenfolge pro Slot: lokaler Override, Servertextur, eingebaute Textur. Eine online bestätigte Deaktivierung (204/404) entfernt den Server-Cache.

Client-JARs werden über denselben ZIP-Pfad gelesen, aber mit separaten Grenzen (96 MiB/65.536 Einträge) und ausschließlich für erlaubte PNGs; Java-Code, Modelle und Metadaten werden nicht geladen oder ausgeführt. Gras-Seitenmaske, Oberseite und Erde sind separate Abhängigkeiten des Grasmaterials; jedes Update ersetzt dieselbe Atlas-Map. Graue/nahezu graue Gras- und Laubmasken werden mit festen Farben multipliziert, nicht mit Terrain- oder Biomdaten.

Die eingebauten 16×16-Kacheln entstehen deterministisch aus eigenen Pixelmustern (`render/defaultPixels.ts`); es werden keine externen Bilder geladen. Gras verwendet einen Dreifeld-Atlas für Seite, Oberseite und Erde an der Unterseite. Gemeinsame Würfelgeometrien wählen den Ausschnitt per Flächennormale, ohne Picking oder Blockdaten zu verändern. Lokale Overrides behalten ihren Vorrang je Slot.

Oak, Spruce und Dark Oak Doors verwenden in 3D je zwei feste Textur-Slots. Der State `half` wählt das Instanzmaterial (`upper` explizit, sonst `lower`); der ZIP-Leser ordnet die Pfade mit `_top` und `_bottom` zu. Die Teilboxen nutzen projizierte UVs und binären Alpha-Cutout; Picking verwendet weiterhin die Box. Die Slots gehören nicht zum Projektformat, und flache Layer-Zellen behalten die Standarddarstellung.

Acht Vollblockmaterialien erlauben ein optionales statisches PNG aus der Dateien-Auswahl. `render/textures.ts` prüft Dateigröße und PNG-IHDR vor der Dekodierung; ein begrenztes Canvas hält nur ein Standbild. IndexedDB `plancraft-textures-v1/blocks` speichert geprüfte Bytes als `ArrayBuffer` (keine File-Objekte, Dateinamen oder Projektverweise). Fehlerhafte gespeicherte Bilder werden in der Anzeige durch Standardmuster ersetzt. Ein Materialwechsel ersetzt und entsorgt nur die entsprechende Three.js-Textur, nicht Blockinstanzen, Pickingindex, Kamera oder Geometrie. Daten bleiben im selben Browser und Origin; keine Asset-Imports durch Server, Projektdateien oder Sync.

Für Oak, Spruce und Dark Oak Logs verwaltet derselbe Speicher getrennte Slots für Rinde und Schnittflächen. Ein Zweifeld-Atlas pro Material hält beide Bilder; drei gemeinsam genutzte Würfelgeometrien ordnen die Stirnflächen der Block-State-Achse zu. Das Picking erhält exakte Achsnormalen; die Instanzgruppen werden nach Material und Achse gebündelt, nicht pro Block. Ohne lokale Dateien bleiben eigene Pixelmuster als Fallback.

Der optionale ZIP-Leser (zip.js, nativer Build ohne Worker/WASM) wird erst bei Dateiauswahl als eigener Chunk geladen und im PWA-Shellcache berücksichtigt. Er liest nur exakt erlaubte Root-Pfade; fremde Einträge werden nicht dekomprimiert. Die Prüfung umfasst Größenlimits, doppelte Slots, ZIP-Konsistenz, Prüfsummen und dieselbe PNG-Validierung wie beim Einzelimport. Die Ausgabepuffer werden auf die geprüfte Eintragsgröße begrenzt. Erst nach Klick auf „Texturen übernehmen“ speichert `setMany` alle validierten Treffer atomar im lokalen Texturspeicher; Projekt, Sync und einzelne nicht betroffene Overrides bleiben unverändert.

Für sieben explizite Vanilla-Slab-/Stair-Familien verweist der Renderer beim Materiallookup auf den Vollblock. Alle Instanzgruppen behalten ihre ursprüngliche Geometrie, Block-ID, Positions-/State-Daten und Pick-Liste. Varianten und Vollblock teilen sich eine Three.js-Materialzuordnung; ein Texturwechsel ersetzt dadurch nur eine Map pro Quelle. In diesen sieben Familien werden die UVs einer Teilbox aus Position und Ausdehnung innerhalb des Voxels projiziert; Positions- und Normalenattribute der Unit Box bleiben unverändert. Drei- und zweidimensionale Ansicht behalten getrennte Regeln: Die flache Layer-Rasterzelle zeigt weiterhin das ganze Quadrat. Pro endlicher Teilboxvariante reicht eine gemeinsam genutzte Geometrie, die mit der Szene freigegeben wird.

Zwei explizite Modellpfade erlauben je 12 KiB Modell-JSON. Die Validierung akzeptiert nur eigenständige, achsenparallele und nicht überlappende Quader im Voxel mit einer bekannten Textur. `cube_all` ist eine eingebaute Vollwürfelvorlage. Es gibt keine Parent-Dateiauflösung und keine Netzwerkzugriffe. Modellbytes liegen unter `model|…` im selben lokalen Store und werden mit PNGs gemeinsam atomar bestätigt. Der Renderer baut nur die Vorschauinstanzen neu, behält ursprüngliche Planobjekte für Treffer, schließt Modell-Overrides als okkludierende Vollblöcke aus und leert die gecachten Teilgeometrien bei Modellwechsel. 2D-Zellen, Import-/Exportformate und Sync lesen diese Daten nicht.

# Plancraft – Entwicklungsauftrag

## Auftrag

Entwickle eine vollständige Web-App namens Plancraft zur Planung,
Visualisierung und schrittweisen Umsetzung von Minecraft-Bauwerken.

Beginne unmittelbar mit der tatsächlichen Entwicklung.
Ich möchte kein reines Konzept, sondern eine funktionierende Anwendung,
die kontinuierlich entwickelt, getestet und in Git gesichert wird.

## 1. Repository und Arbeitsweise

Repository: https://github.com/Schreglmann/plancraft
SSH-Key: In 1Password hinterlegt.

- Verwende den autorisierten 1Password-Zugriff.
- Prüfe zunächst den bestehenden Repository-Inhalt.
- Du bist ausdrücklich berechtigt, Code in diesem Repository zu
  erstellen, zu bearbeiten, zu committen und zu pushen.
- Keine Secrets, Zugangsdaten oder privaten Weltdaten einchecken.
- Keine bestehenden Änderungen überschreiben.
- Keine Force-Pushes.

WICHTIG: Meine LLM-Quota ist begrenzt.

- Arbeite in kleinen, abgeschlossenen Entwicklungsschritten.
- Committe und pushe regelmäßig.
- Warte mit dem Push nicht bis zum Ende großer Entwicklungsphasen.
- Verifiziere nach jedem Push den Remote-Stand.
- Halte den Entwicklungsstand jederzeit wiederaufnehmbar.
- Vermeide unnötige Wiederholungen und lange Statusmeldungen.
- Entwickle selbstständig weiter, solange keine echte Blockade besteht.
- Dokumentiere wichtige technische Erkenntnisse und Fehlversuche.

Erstelle und pflege folgende Dateien:

- AGENTS.md – Anweisungen für zukünftige Entwicklungsagenten
- README.md – Installation und Verwendung
- REQUIREMENTS.md – diesen vollständigen Entwicklungsauftrag
- ROADMAP.md – Meilensteine und Funktionsumfang
- PROGRESS.md – aktueller Stand und nächste konkrete Aufgaben
- ARCHITECTURE.md – Architektur und technische Entscheidungen
- CHANGELOG.md – Änderungen

Eine neue LLM-Session muss ausschließlich anhand des Repositories
nahtlos weiterarbeiten können.

## 2. Produktvision

Plancraft ist eine Kombination aus:

- https://builditapp.com/
- Minecraft-3D-Baueditor
- Digitalem Bauplaner
- BlueMap-Weltintegration
- Werkzeug für KI-generierte Minecraft-Bauwerke

Minecraft-Version: Java Edition, Paper 26.4.1.
Spielmodus: Survival.

Die zentrale Vision ist, dass ich Hermes beispielsweise beauftrage:

"Plane mir eine Mountain Base in unserer bestehenden Minecraft-Welt
mit Storage Room, automatischem Item Sorting System, Super Smelter,
Enchanting Room und einem unauffälligen Eingang, der sich in den
Berg integriert."

Hermes soll anschließend:

1. Den entsprechenden Weltbereich analysieren.
2. Ein vollständiges Bauwerk planen.
3. Exakte Blocks, Koordinaten und Block States festlegen.
4. Das Bauwerk in die Landschaft integrieren.
5. Materialien und notwendigen Aushub berechnen beziehungsweise
   bei unbekanntem Gelände abschätzen.
6. Das fertige Projekt in Plancraft bereitstellen.
7. Mir ermöglichen, es Layer für Layer in Survival nachzubauen.

Ich selbst muss ebenfalls vollständige Bauwerke erstellen,
importieren und bearbeiten können.

## 3. Zielgeräte

Primäre Geräte:

- Mac
- MacBook
- iPad
- iPhone

Anforderungen:

- Safari-Kompatibilität
- Mausbedienung
- Trackpad-Gesten
- Touchscreen
- Pinch-to-Zoom
- Kamerarotation
- Kameraverschiebung
- Responsive Oberfläche
- Landscape- und Portrait-Modus
- Vollbildmodus
- Progressive Web App
- Offline-Nutzung bereits geladener Projekte

Die Anwendung soll sich auf dem iPad wie eine native App anfühlen.

## 4. Design

Entwickle ein hochwertiges, modernes und aufgeräumtes Interface.

- Dark Mode als Standard
- Optional Light Mode
- Große 3D-Arbeitsfläche
- Dezente Minecraft-inspirierte Gestaltung
- Keine überladene Minecraft-Pixel-Optik
- Hochwertige Icons
- Einklappbare Seitenleisten
- Floating Toolbars
- Touchfreundliche Bedienelemente
- Flüssige Animationen
- Projektbibliothek mit Vorschaubildern
- Möglichst wenig verdeckte Arbeitsfläche
- Eigenständiges Branding für Plancraft

Orientiere dich funktional an Build It, entwickle aber ein
eigenständiges Design.

Minecraft-Bezeichnungen immer auf Englisch (en_us).
Die restliche Benutzeroberfläche darf Deutsch sein.

## 5. 3D-Renderer

Implementiere einen performanten Minecraft-3D-Renderer.

Funktionen:

- Perspektivische Ansicht
- Orthografische Ansicht
- Isometrische Ansicht
- Draufsicht
- Frontansicht
- Seitenansicht
- Rückansicht
- Frei bewegliche Kamera
- Optional First-Person-Modus
- Zoom
- Grid
- Koordinatenanzeige
- North/East/South/West-Ausrichtung
- Bounding Boxes
- Block-Highlighting
- Transparenz
- Bereiche ein- und ausblenden
- Kamerapositionen speichern
- Performanceoptimierung für mobile Geräte

Verwende korrekte Minecraft-Blockmodelle und Texturen aus
rechtlich zulässigen Quellen, beispielsweise durch lokalen
Import vorhandener Minecraft-Assets.

Nicht alle Blocks dürfen lediglich Würfel sein.

Insbesondere unterstützen:

- Stairs
- Slabs
- Fences
- Walls
- Doors
- Trapdoors
- Glass
- Panes
- Chests
- Hoppers
- Redstone Dust
- Repeaters
- Comparators
- Pistons
- Observers
- Rails
- Water
- Lava

Berücksichtige:

- Block States
- Ausrichtungen
- Verbindungen
- Waterlogging
- Unterschiedliche Blockgeometrien
- Transparente Materialien
- Offizielle Minecraft-IDs
- Minecraft DataVersion

## 6. Baueditor

Der Benutzer muss Bauwerke vollständig selbst erstellen
und bearbeiten können.

Funktionen:

- Blocks platzieren
- Blocks entfernen
- Block-Picker
- Durchsuchbare Blockpalette
- Favoriten
- Zuletzt verwendete Blocks
- Linien zeichnen
- Rechtecke erstellen
- Flächen erstellen
- Volumen füllen
- Hollow Box
- Kreise
- Kugeln
- Auswahlwerkzeug
- Copy & Paste
- Verschieben
- Rotieren
- Spiegeln
- Blocktypen ersetzen
- Mehrfachauswahl
- Undo und Redo
- Automatisches Speichern
- Projektversionen
- Bauwerke duplizieren
- Mehrere Bauwerke innerhalb eines Projekts
- Gruppieren einzelner Gebäudeteile
- Messwerkzeug

Der Editor soll sowohl in der 3D-Ansicht als auch in einer
zweidimensionalen Layer-Ansicht funktionieren.

## 7. Build Mode – höchste Priorität

Die Anwendung soll meine bisherige Nutzung von Build It ersetzen.

Implementiere einen speziellen Modus zum schrittweisen Nachbauen.

Funktionen:

- Gesamtes Bauwerk anzeigen
- Einzelnen horizontalen Layer anzeigen
- Alle Layer bis zum ausgewählten Layer anzeigen
- Vorherigen Layer transparent einblenden
- Nächsten Layer als Ghost Preview einblenden
- Zwischen Layern wechseln
- Aktuelle Y-Koordinate anzeigen
- Kameraposition beim Layerwechsel beibehalten
- Exakte zweidimensionale Draufsicht mit Grid
- Einzelne Blocks auswählen
- Blocknamen und Block States anzeigen
- Materialien pro Layer anzeigen
- Layer als abgeschlossen markieren
- Einzelne Blocks als gebaut markieren
- Baufortschritt dauerhaft speichern
- Bereits gebaute Bereiche ausblenden
- Relative und absolute Koordinaten
- Fortschrittsanzeige
- Navigation über Buttons, Tastatur und Touch

Beispiel:

    Mountain Base

    Layer 12 / 34
    World Y: 87

    Progress: 35 %

    Materials for this layer
      42 Stone Bricks
      16 Oak Planks
       8 Glass
       4 Lanterns

    [ Previous ] [ Complete ] [ Next ]

Ich möchte während des Spielens auf meinem Mac das iPad
danebenstellen und dort Schritt für Schritt das Bauwerk
nachvollziehen können.

## 8. Materialplanung

Automatisch berechnen:

- Gesamte Materialliste
- Materialien pro Layer
- Materialien pro Gebäudeteil
- Noch benötigte Materialien
- Bereits verbaute Materialien
- Anzahl einzelner Items
- Vollständige Stacks und Restmenge
- Optional benötigte Shulker Boxes
- Optional benötigte Rohmaterialien anhand der Crafting-Rezepte

Zusätzlich:

- Abhakbare Shopping List
- Export als CSV oder Text
- Materialsuche
- Hervorheben aller Blocks eines Materials im 3D-Modell
- Globaler Austausch eines Materials gegen ein anderes

Unterscheide korrekt zwischen platzierten Block States und
tatsächlich benötigten Inventory-Items.

Berücksichtige unterschiedliche Stackgrößen und Sonderfälle
wie Doors, Beds, Double Slabs und Water.

## 9. BlueMap-Integration

Bestehende BlueMap:

https://minecraft.schreglmann.at

OHNE explizite Portangabe.

Prüfe zunächst:

- Tatsächliche Erreichbarkeit
- Installierte BlueMap-Version
- Verfügbare Maps
- Tile-Struktur
- Datenformate
- HTTP-Header
- Cache-Unterstützung
- CORS-Konfiguration

Nutze bevorzugt die offizielle BlueMap-Dokumentation und
den offiziellen BlueMap-Quellcode.

Dokumentation:
https://bluemap.bluecolored.de/wiki/

Ziel ist es, Teile unserer tatsächlichen Minecraft-Welt
automatisch in Plancraft zu importieren, um Bauwerke direkt
in ihrer späteren Umgebung planen zu können.

Funktionen:

- Weltbereich auf einer Karte auswählen
- Alternativ X/Z-Koordinaten und Radius eingeben
- Lokalen Weltbereich automatisch laden
- Terrain in 3D darstellen
- Bestehende Gebäude darstellen
- Bauwerke in der Welt positionieren
- Bauwerke verschieben
- Bauwerke rotieren
- Höhenunterschiede berücksichtigen
- Bekannte Kollisionen erkennen
- Terrain ein- und ausblenden
- Terrain transparent darstellen
- Originalzustand und geplanten Zustand vergleichen
- Weltkoordinaten korrekt übernehmen

Berücksichtige insbesondere BlueMaps hochauflösende
PRBM-Tiles und die tatsächlich verwendete Tile-Struktur.

WICHTIGE ENTSCHEIDUNG:

Ausschließlich BlueMap als Quelle für die bestehende
Minecraft-Welt verwenden.

Aktuell ausdrücklich nicht gewünscht:

- Keine Weltkopie
- Kein Zugriff auf Minecraft-Region-Dateien
- Kein zusätzliches Server-Plugin für den Weltimport

BlueMap stellt gerenderte Oberflächen und keine vollständigen
Blockdaten bereit.

Fehlende Informationen dürfen nicht erfunden werden.

## 10. Caching und Bandbreite

Die BlueMap-Integration muss möglichst wenig Bandbreite verbrauchen.

Implementiere:

- Persistenten lokalen Tile-Cache
- Optional zusätzlichen serverseitigen Cache
- IndexedDB beziehungsweise geeigneten Browser-Cache
- Lazy Loading
- Ausschließlich relevante Tiles laden
- Priorisierung sichtbarer Bereiche
- Level of Detail
- Komprimierte Datenübertragung
- Deduplizierung paralleler Requests
- Cache-Invalidierung
- Speicherbegrenzung mit LRU-Verfahren
- Manuelles Aktualisieren
- Letzten Aktualisierungszeitpunkt anzeigen
- Cache-Größe anzeigen
- Cache gezielt löschen können

Bereits geladene Weltbereiche sollen nicht bei jedem Öffnen
erneut heruntergeladen werden.

Prüfe Änderungen nur bei Bedarf, bevorzugt über:

- ETag
- If-None-Match
- Last-Modified
- If-Modified-Since
- Verfügbare BlueMap-Metadaten

Falls diese Verfahren nicht unterstützt werden, entwickle eine
sinnvolle Alternative mit möglichst wenigen Requests.

Kein unnötiges permanentes Polling.

## 11. Bauen innerhalb von Bergen

Ich möchte insbesondere komplexe Bauwerke innerhalb von Bergen
planen können.

Funktionen:

- Horizontale Schnitte
- Vertikale Schnitte entlang X und Z
- Frei verschiebbare Clipping Planes
- Oberen Bergteil ausblenden
- Transparente Terrainansicht
- Planung unterhalb der sichtbaren Oberfläche
- Tunnel
- Räume
- Schächte
- Treppenhäuser
- Unterirdische Basen
- Aushubplanung

Unterscheide visuell und im Datenmodell zwischen:

| Zustand | Darstellung |
|---|---|
| Bekanntes Terrain | Normale Darstellung |
| Unbekannter Untergrund | Grau schraffiert oder transparent |
| Geplante Blocks | Grün oder normale Blocktextur |
| Geplanter Aushub | Rot |
| Bekannte Kollision | Orange |
| Geplanter freier Raum | Semitransparent |

Unbekannte Bereiche dürfen niemals automatisch als Stone
oder Air interpretiert werden.

Eine optionale angenommene Bergfüllung darf ausschließlich
als explizit gekennzeichnete Planungshilfe existieren.

Trenne tatsächliche Weltinformationen von Planungsannahmen.

## 12. Import und Export

Ich verwende aktuell https://builditapp.com/.

Die Anwendung unterstützt nachweislich folgende Exportformate.
Der Nutzer hat dies anhand eines Screenshots bestätigt.

| Format | Verwendung | Priorität |
|---|---|---|
| .schem | WorldEdit und FAWE | Sehr hoch |
| .litematic | Litematica | Sehr hoch |
| .mcstructure | Bedrock Edition | Niedrig |
| World Map | Java Edition 26.2 und neuer | Optional |

Implementiere zuerst einen vollständigen .schem- und
.litematic-Import.

Es ist kein proprietärer Build-It-Importer erforderlich,
wenn die Standardformate korrekt verarbeitet werden.

Berücksichtige:

- NBT
- Kompression
- Block Palettes
- Block States
- Relative Koordinaten
- Offsets
- Mehrere Regions
- Negative Koordinaten
- Negative Dimensionsangaben
- Block Entities
- Minecraft DataVersion
- Unterschiedliche Formatversionen
- Unbekannte oder nicht unterstützte Blocks
- Validierung beschädigter Dateien
- Sichere Größenlimits für Importe

Importierte Bauwerke müssen vollständig bearbeitbar sein
und im Build Mode Layer für Layer dargestellt werden können.

Zusätzliche Anforderungen:

- Eigenes versioniertes Plancraft-Projektformat
- JSON-Import und -Export
- .schem-Export
- Später .litematic-Export
- Drag & Drop
- Dateiimport über die iOS Files App
- Vorschau vor dem Import

Teste die Importer mit echten, rechtmäßig verfügbaren
Beispieldateien und automatisierten Test-Fixtures.

Falls du konkrete Build-It-Exporte benötigst, frage danach,
ohne die übrige Entwicklung zu blockieren.

Ziel ist, dass dasselbe aus Build It exportierte Bauwerk in
.schem und .litematic zum gleichen Ergebnis führt.

## 13. KI-Integration

Dieser Punkt muss architektonisch von Anfang an berücksichtigt werden.

Plancraft soll nicht ausschließlich von Menschen bedient werden.

Hermes-Agenten sollen selbstständig Bauwerke erstellen,
analysieren und verändern können, ohne die grafische
Benutzeroberfläche bedienen zu müssen.

Entwickle eine vom Frontend unabhängige, dokumentierte
Planungs-Engine.

Sie soll über CLI, API oder später einen MCP-Server
verwendbar sein.

Beispielhafte Funktionen:

    create_project
    load_project
    list_projects
    import_schematic
    import_litematic
    load_world_region
    inspect_terrain
    place_block
    remove_block
    fill_region
    create_room
    create_tunnel
    rotate_selection
    mirror_selection
    get_block
    get_layer
    get_materials
    check_collisions
    calculate_excavation
    render_preview
    validate_project
    save_project
    export_project

Ein Agent soll Bauwerke programmatisch generieren können,
beispielsweise mit Python oder TypeScript.

Er soll automatisiert Vorschaubilder aus verschiedenen
Blickwinkeln erzeugen und das Ergebnis visuell kontrollieren können.

Wichtig:

- Keine zwingende Abhängigkeit von kostenpflichtigen KI-Anbietern
- Keine eigene LLM-Integration als Nutzungsvoraussetzung
- Hermes-Zugriff über strukturierte Werkzeuge
- Deterministische Änderungen
- Versioniertes und dokumentiertes Datenformat
- Effiziente Darstellung großer Bauwerke
- Änderungen möglichst als Diffs übertragen
- Wiederverwendbare parametrische Gebäudekomponenten
- Maschinenlesbare Validierungsberichte

Die Anwendung soll auch ohne KI vollständig nutzbar bleiben.

## 14. Optionale Minecraft-Funktionstests

Langfristig soll Hermes geplante Bauwerke vor der Übergabe
tatsächlich in Minecraft aufbauen und testen können.

Insbesondere:

- Iron Farms
- Mob Farms
- Crop Farms
- Item Sorting Systems
- Super Smelters
- Redstone-Schaltungen
- Automatische Türen
- Hopper-Systeme

Im Minecraft-Profil existiert bereits eine isolierte
Paper-26.4.1-Testumgebung.

Prüfe deren tatsächliche Zugriffsmöglichkeiten und
Erweiterbarkeit, bevor du eine Integration entwickelst.

Ziel:

1. Bauwerk in isolierter Testwelt platzieren.
2. Minecraft tatsächlich laufen lassen.
3. Funktion messen.
4. Fehler erkennen.
5. Bauplan korrigieren.
6. Erneut testen.
7. Testergebnis im Projekt dokumentieren.

Unterscheide klar zwischen:

- Nicht getestet
- Statisch geprüft
- In Minecraft aufgebaut
- Funktion erfolgreich getestet
- Funktionstest fehlgeschlagen

Dokumentiere bei Funktionstests:

- Minecraft-Version
- Paper-Version
- Testbedingungen
- Testdauer
- Erwartetes Ergebnis
- Tatsächliches Ergebnis
- Gemessene Produktionsrate, sofern relevant

Niemals Tests auf dem produktiven Minecraft-Server durchführen.

Dieser Punkt ist optional und darf die Entwicklung der
eigentlichen Anwendung nicht blockieren.

## 15. Technische Architektur

Vorgesehener Stack, sofern keine begründeten technischen
Einwände bestehen:

| Komponente | Technologie |
|---|---|
| Frontend | React + TypeScript |
| Build-System | Vite |
| 3D-Renderer | Three.js |
| Lokaler Speicher | IndexedDB |
| Hintergrundberechnungen | Web Workers |
| Offlinebetrieb | PWA |
| Backend | Node.js + TypeScript |
| Datenbank | SQLite |
| Deployment | Docker Compose |
| Unit Tests | Vitest |
| Browser Tests | Playwright |
| Versionsverwaltung | GitHub |

Berücksichtige für die Performance:

- Instanced Rendering
- Chunk-basiertes Rendering
- Face Culling
- Greedy Meshing, sofern sinnvoll
- Frustum Culling
- Texture Atlases
- Web Workers
- Sparse Voxel Storage
- Inkrementelle Neuberechnung geänderter Bereiche
- Mobile Speicherlimits

Vermeide einen separaten Three.js-Mesh pro Block.

Trenne mindestens folgende Komponenten sauber voneinander:

    Plancraft
    ├── Web Application
    ├── Core Voxel Engine
    ├── Minecraft Block Registry
    ├── 3D Renderer
    ├── Blueprint Editor
    ├── Build Guide
    ├── Material Calculator
    ├── File Import / Export
    ├── BlueMap Integration
    ├── Terrain Cache
    ├── Agent API / CLI
    └── Optional Minecraft Test Integration

Bevorzuge eine modulare Architektur mit klaren Schnittstellen.

## 16. Hosting

Das endgültige Hosting ist noch nicht entschieden.

Entwickle die Anwendung unabhängig vom späteren Hosting.

Voraussichtlich wird sie im bestehenden Homelab betrieben,
bevorzugt als Docker-Compose-Anwendung auf Unraid.

Die Anwendung soll:

- Selbst hostbar sein
- Keine obligatorischen Cloud-Dienste benötigen
- Über einen Reverse Proxy erreichbar sein
- HTTPS unterstützen
- Persistente Datenvolumes verwenden
- Einfach zu sichern und wiederherzustellen sein
- Projekte zwischen Mac, iPad und iPhone synchronisieren können
- Private Projekte vor unbefugtem Zugriff schützen

Keine produktiven Infrastrukturänderungen, öffentlichen
Freigaben, DNS-Änderungen oder Installationen auf dem
Minecraft-Server ohne vorherige Abstimmung.

Eine lokale Entwicklungs- und Testumgebung darf eingerichtet werden.

## 17. Entwicklungsreihenfolge

Arbeite in folgender Reihenfolge.
Passe technische Abhängigkeiten bei Bedarf sinnvoll an.

### Version 0.1.0 – Foundation

- Repository einrichten
- Dokumentation
- Architektur
- Projektstruktur
- Funktionierender 3D-Renderer
- Kamerasteuerung
- Eigenes Beispielhaus
- Erste Layer-Navigation

### Version 0.2.0 – Editor

- Voxel Engine
- Blockpalette
- Blocks platzieren und entfernen
- Auswahlwerkzeuge
- Undo und Redo

### Version 0.3.0 – Build Guide

- Layer-Ansicht
- Build Mode
- Materialplanung
- Baufortschritt
- Touch-Bedienung

### Version 0.4.0 – Import

- .schem-Import
- .litematic-Import
- Importvorschau
- Konvertierung in internes Datenformat

### Version 0.5.0 – Projekte und Agenten

- Projektverwaltung
- Speicherung
- JSON-Format
- Agent CLI
- Programmatische Bauwerkerstellung
- Automatisierte Vorschaubilder

### Version 0.6.0 – Weltintegration

- BlueMap-Integration
- Gebietsauswahl
- Terrain-Rendering
- Persistenter Cache
- Änderungserkennung

### Version 0.7.0 – Bergbauwerke

- Schnittansichten
- Aushubplanung
- Terraintransparenz
- Kollisionsprüfung
- Bauwerke innerhalb von Bergen

### Version 0.8.0 – Erweiterter Editor

- Erweiterte Auswahlwerkzeuge
- Komplexe Blockmodelle
- Projektgruppen
- Rotieren und Spiegeln
- Erweiterter Export

### Version 0.9.0 – Deployment

- Gerätesynchronisation
- PWA
- Docker Compose
- Backup und Restore
- Performanceoptimierung

### Version 1.0.0 – Stable

- Stabile alltagstaugliche Version
- Vollständige Dokumentation
- Umfassende Tests
- Optimierung für Mac, iPad und iPhone

### Später

- Automatisierte Minecraft-Funktionstests
- Erweiterte Agentenintegration
- MCP-Server
- Weitere Import- und Exportformate

## 18. Definition of Done

Eine Funktion gilt nur dann als fertig, wenn sie:

- Tatsächlich implementiert ist
- Keine bloße Attrappe ist
- Erfolgreich kompiliert
- Funktional getestet wurde
- Keine bekannten blockierenden Fehler enthält
- Dokumentiert ist
- In Git committed und gepusht wurde

Überprüfe die Oberfläche regelmäßig mit echten
Browser-Screenshots und unterschiedlichen Bildschirmgrößen.

Prüfe mindestens folgende Geräteklassen:

- Desktop
- MacBook
- iPad Landscape
- iPad Portrait
- iPhone Landscape
- iPhone Portrait

Kennzeichne klar, was tatsächlich auf Safari beziehungsweise
iOS getestet wurde und was nur über Browseremulation geprüft wurde.

Behaupte niemals erfolgreiche Tests, die nicht durchgeführt wurden.

## 19. Arbeitsweise bei begrenzter LLM-Quota

Diese Anforderung hat hohe Priorität.

- Kleine, funktionierende Commits.
- Regelmäßige Pushes nach abgeschlossenen Teilaufgaben.
- Laufend aktualisierte PROGRESS.md.
- Keine unnötigen Wiederholungen bereits erledigter Arbeit.
- Keine erneute Grundsatzdiskussion bei jeder Session.
- Technische Entscheidungen dauerhaft dokumentieren.
- Offene Aufgaben eindeutig priorisieren.
- Bei Unterbrechungen einen reproduzierbaren Stand hinterlassen.
- Keine unnötig langen Chatantworten.
- Keine vollständigen Quellcodedateien im Chat wiedergeben,
  wenn diese bereits im Repository vorhanden sind.

Die Entwicklung soll mit folgendem kurzen Auftrag jederzeit
fortgesetzt werden können:

"Setze die Entwicklung von Plancraft anhand von AGENTS.md,
REQUIREMENTS.md und PROGRESS.md im Repository fort.
Prüfe zuerst den aktuellen Git-Stand und arbeite anschließend
selbstständig am nächsten offenen Meilenstein weiter.
Committe und pushe regelmäßig."

## 20. Jetzt mit der Entwicklung beginnen

Führe unmittelbar folgende Schritte aus:

1. Repository und Git-Zugriff prüfen.
2. Entwicklungsumgebung einrichten.
3. Diesen Auftrag als REQUIREMENTS.md im Repository speichern.
4. AGENTS.md, README.md, ROADMAP.md, ARCHITECTURE.md,
   PROGRESS.md und CHANGELOG.md erstellen.
5. Ersten Projektstand committen und pushen.
6. Erste funktionsfähige 3D-Ansicht implementieren.
7. Eigenes kleines Minecraft-Beispielhaus erstellen.
8. Kamerasteuerung implementieren.
9. Erste Layer-Navigation implementieren.
10. Anwendung tatsächlich im Browser testen.
11. Einen Screenshot des realen Ergebnisses zeigen.
12. Änderungen committen und pushen.
13. Anschließend selbstständig an den nächsten Meilensteinen
    weiterarbeiten.

Beginne jetzt mit der Umsetzung.

Warte nicht nach jedem Meilenstein auf eine Bestätigung.
Stelle nur Rückfragen, wenn eine echte Entscheidung notwendig ist.

Ich möchte ein funktionierendes Produkt und nicht lediglich
einen weiteren Entwicklungsplan.

# Plancraft

Lokaler Bauplaner für Minecraft Java Survival. [Stand](PROGRESS.md) · [Roadmap](ROADMAP.md) · [Architektur](ARCHITECTURE.md) · [Auftrag](REQUIREMENTS.md)

## Entwicklung

Das Menü **Projekte** (Plancraft-Logo) zeigt die Version und bei offiziellen Docker-Images den kurzen Git-Commit der tatsächlich geladenen Weboberfläche. Die Anzeige funktioniert auch offline und kann bei einer zwischengespeicherten Oberfläche vom laufenden Container abweichen.

Beim Online-Öffnen oder Neuladen fragt Plancraft zuerst den Server nach der aktuellen Oberfläche. Offline nutzt es die zuletzt vollständig zwischengespeicherte Version. Ein Update lädt bereits geöffnete Editorfenster nicht ungefragt neu; Entwürfe und andere lokale Daten bleiben erhalten.

Node.js 24 LTS oder neuer und npm. Im geklonten Repository:

```sh
npm ci
npx playwright install chromium --only-shell
```

`npm run dev` starten, lokale Vite-Adresse im Browser mit WebGL 2 öffnen. `npm test` für Kern, `npm run build` für Typprüfung + Produktion, `npm run e2e` für Chromium (Port 5182 frei halten). Bei schreibgeschütztem Browser-Verzeichnis vor Installation **und** Tests `export PLAYWRIGHT_BROWSERS_PATH=0` setzen. Screenshots unter `artifacts/`.

Für WebKit auf einem Testsystem mit passenden Systembibliotheken zusätzlich `npx playwright install webkit`, danach `PLANCRAFT_WEBKIT=1 npm run e2e` bzw. `PLANCRAFT_WEBKIT=1 npm run test:offline`. Beide Suiten laufen standardmäßig unter Chromium. Optionales `PLANCRAFT_WEBKIT_BIN` nur für einen vertrauenswürdigen, kompatiblen Playwright-WebKit-Build mit bereits vorbereiteter Umgebung. Tests der Engines nacheinander ausführen (gleiche Ports und Screenshotnamen). Linux-WebKit testet **nicht** das Verhalten von Safari, Home-Bildschirm oder iOS auf echten Geräten.

## Waldhütte

Plancraft liefert eigene 16×16-Pixeltexturen: Bretter mit versetzten Fugen, Stämme mit Rinde und Jahresringen, Stein und Dachziegel, Laub sowie Gras mit erdigen Seiten. Lokal importierte PNGs und Resource Packs haben weiterhin Vorrang. Es werden keine Original-Minecraft-Texturen mitgeliefert.

Mit einem Finger oder der Maus ziehen, um die freie Ansicht zu drehen; Rechtsziehen verschiebt. Zwei Finger parallel ziehen verschiebt, auseinander- oder zusammenziehen zoomt. In „Frei drehen“ und „Perspektive“ kannst du zwei Finger auch gegeneinander verdrehen, um das Bauwerk von einer anderen Seite zu sehen. Links oben das Kameramenü öffnen: „Frei drehen“ (orthografisch), „Perspektive“ (Pyramide), „Isometrisch“ (gleiche Achsenverkürzung), Front aus Süden (+Z), Rückseite aus Norden (−Z), rechts aus Osten (+X) und links aus Westen (−X). Die Buchstaben bezeichnen den Standort der Kamera, nicht das Blickziel. „Oben“ zeigt den Grundriss mit Norden oben. In festen Ansichten verschiebt Ziehen den Ausschnitt. Bei Seitenansichten im Editor auf eine vorhandene Fläche tippen; zum Starten auf leerem Boden in die Draufsicht wechseln.

In der Perspektive ändert Zoom den Abstand zum Ziel. Wie bei „Frei drehen“ kannst du die Kamera mit der Maus oder einem Finger drehen. „2D-Raster“ schaltet zurück zur senkrechten orthografischen Ansicht.

Die grüne N-Nadel bei „Oben“ zeigt die Nordrichtung (−Z) relativ zur Kameradrehung. Über **Kamerawinkel → Kamerapositionen …** bis zu drei Ausschnitte merken. „Laden“ stellt Blickrichtung, Ziel und Zoom wieder her, ohne Layer oder Fortschritt zu wechseln. „Ersetzen“ erfordert eine Bestätigung. Warte vor dem Neuladen auf „Gespeichert“. Positionen bleiben im jeweiligen lokalen Entwurf, nicht in Kopien, Projektdateien oder Server-Sync. Liegt der Plan nach einer Verschiebung außerhalb des Bildes, „Einpassen“ wählen.

Nach Verschieben oder Kopieren außerhalb des Bildes **Einpassen** wählen. Das richtet Kamera und Grundraster am aktuellen Gesamtplan aus, auch nach Undo. Es setzt Zoom und Verschiebung zurück, aber behält die gewählte Ansicht. Gesamt / Bis Layer / Einzeln und Schieber, Pfeilbuttons oder ↑/↓ steuern die Schnitte ohne Kamerasprung. Bei **Bis Layer** bleiben die unteren Ebenen im Bild, aber die Detailliste zählt nur die sichtbaren Platzierungen im gewählten Layer. Details zeigt **Platzierungen**, nicht den Einkauf. Beispielursprung (0, 64, 0), keine echten Weltdaten. Modelle und Texturen sind eigene Annäherungen, keine Vanilla-Assets.

## Editor

**Mehrfachauswahl:** Mit „Auswählen“ den ersten Block antippen und im Infokärtchen „Mehrfachauswahl“ wählen. Weitere Blocks (max. 512) durch Antippen markieren; erneut antippen hebt die einzelne Markierung auf. Der Papierkorb entfernt die Auswahl in einem rückgängig machbaren Schritt. „Auswahl bearbeiten“ weist Gruppen zu oder entfernt sie, kopiert, verschiebt, dreht, spiegelt und ersetzt kompatible Materialien nur in den markierten Zellen. Unmarkierte Blocks dazwischen bleiben unberührt. Bei ausgeblendeten Markierungen sind beide Aktionen gesperrt: „Gesamt“ wählen bzw. den Schnitt öffnen. Das Kreuz oder der Auswahlpfeil beendet den Modus.

**Messen:** Lineal wählen, dann zwei Blockmittelpunkte anklicken oder antippen. Die gelbe Strecke zeigt die Luftlinie; ΔX/ΔY/ΔZ sind vorzeichenbehaftet. „Oben“ + „Einzeln“ misst auf dem exakten Raster des aktiven Layers, auch auf leeren Zellen. Beim Layerwechsel oder Schnitt bleibt die Messung erhalten; ausgeblendete Messpunkte werden im Ergebnis gekennzeichnet. Ein dritter Punkt beginnt eine neue Messung. Kreuz oder Esc setzt sie zurück. Messungen verändern weder Bauwerk noch Verlauf und werden nicht gespeichert.

**Zeichnen:** In „Editor“ den Block in der Palette oder per Pipette wählen. „Bereich bearbeiten“ öffnen und die Aktion unter „Mit aktuellem Block zeichnen“ wählen. Lokale XYZ-Werte einschließlich beider Enden eingeben. Die Vorschau zählt neue Platzierungen, nicht Inventory-Items. „Anwenden“ übernimmt die ganze Form als einen rückgängig machbaren Schritt. Bei einer einzigen belegten Zielzelle bleibt der Plan unverändert. Gruppenfilter gelten nicht für neue Blocks.

- **Linie:** Auch diagonal und abwärts. Ein Block je Schritt entlang der längsten Achse, nicht zwingend über Flächen verbunden.
- **Rechteck:** Zwei Achsen aufsteigend, eine konstant. Nur der Rand, z. B. `(0,0,0)` bis `(4,0,2)` für einen Bodenrahmen.
- **Fläche / Volumen:** Füllt den ganzen Bereich. Eine konstante Achse ergibt eine Fläche.
- **Kreis / Kugel:** Ein Quadrat in XY, XZ oder YZ bzw. einen Würfel angeben. In „Ausführung“ Rand/Hülle oder Füllung wählen. Beispiel: `(-2,0,-2)` bis `(2,0,2)` ergibt einen Kreis mit Durchmesser 5. Für die Kugel die zweite Ecke auf `(2,4,2)` setzen. Gerade Durchmesser sind möglich. Die hohle Variante löscht nichts im Inneren.
- **Hohlquader:** Nur die Außenhaut, mindestens drei Blocks je Achse. Vorhandene Innenblöcke bleiben stehen. Für einen Keller unter der Waldhütte beispielsweise Stone Bricks von `(-7,-6,-5)` bis `(7,-1,5)` wählen und danach „Einpassen“.

**Material ersetzen:** „Bereich bearbeiten“ → „Gesamter Plan“ oder kleinere Ecken und ggf. Gruppe festlegen → Aktion „Material ersetzen“. Ausgangsblock und Ziel wählen, Trefferzahl prüfen, anwenden. Alle Treffer lassen sich mit einem Schritt rückgängig machen. Gewechselt werden nur unterstützte IDs derselben Familie (einfache Blöcke ohne States, Stairs, Slabs, Logs oder Leaves). Positionen, Gruppen und States bleiben erhalten. Die Ersatzblöcke übernehmen keine Bau- oder Einkaufsmarken des alten Typs. Keine Änderung der Welt.

„Editor“ einschalten. Pfeil: Block antippen für lokale XYZ und States, Pipette übernimmt den Block inkl. States. Über den Würfel die Palette nach Blocknamen oder kurzer ID durchsuchen. Sterne markieren **Favoriten**; **Zuletzt** zeigt die letzten acht unterstützten Blocktypen, die gewählt (auch per Pipette) oder einzeln platziert wurden. Beide Listen bleiben beim Projektwechsel und Neuladen im selben Browser erhalten; kein Geräte-Sync. Plus platziert auf einer freien Nachbarposition der angetippten Fläche. In „Oben“ + „Einzeln“ gilt stattdessen die exakt getroffene Rasterzelle. Ein leerer Rasterpunkt nutzt bei Gesamt die unterste, sonst die aktuelle Ebene. Radierer entfernt eine Platzierung. Ziehen bewegt die Kamera. Undo/Redo über Buttons oder ⌘/Strg+Z bzw. +Shift+Z. Keine automatische Survival-Physik, Partnerhälften oder State-Berechnung.

Ein Entwurf wird im aktuellen Browser und Origin in IndexedDB gespeichert. Vor Schließen „Gespeichert“ abwarten. Bei Konflikt bleibt der andere Tab geschützt, eigene ungespeicherte Änderungen gehen beim Neuladen verloren. Kein Cloud-Backup. Undo-Historie nur während der Sitzung.

## Schrittweise bauen

„Bauen“ beginnt unten. „2D“ zeigt pro Zelle genau einen Block des aktuellen Layers, Norden oben. Mit einem Finger verschieben, mit zwei zoomen. Die beiden Pfeile in der Bauleiste schalten transparente Hilfswürfel unabhängig voneinander ein: blau für den Layer darunter, grün für den darüber. Beide zusammen sind möglich. Aus „Gesamt“ oder „Bis Layer“ wechselt der Pfeil auf „Einzeln“ mit nur der gewählten Vorschau. Die Hilfswürfel sind nicht auswählbar und zählen nicht zum aktuellen Layer. Das Augensymbol verbirgt bereits Gebautes.

Block antippen: lokale Koordinaten, Beispiel-Weltkoordinaten, vorhandene States und Haken zum Umschalten. „Abschließen“ setzt den ganzen **aktuellen** Layer, „Öffnen“ räumt seine Haken ab. Der Prozentwert bezieht sich auf alle Platzierungen. Markierungen sind an Koordinate, ID und States gebunden; beim Wiederherstellen eines identischen Blocks erscheint die Markierung wieder.

Details → Materialien: zwischen aktuellem Layer und Projekt wechseln. „Zu bauen / Gesamt“ zählt Items, nicht Zellen. Haken links: offene Mengen des gewählten Materials für Layer, Bauwerk oder Gruppe einpacken, ohne etwas als gebaut zu markieren. Minus = teilweise dabei. Ein Tipp darauf vervollständigt die Auswahl, ein weiterer entfernt die Haken der offenen Positionen. Gebaute Positionen zählen nie doppelt; beim Wiederöffnen gilt wieder ihr letzter Haken. Fehlmenge = Gesamt − verbaut − dabei. CSV ergänzt `packed` und `missing`. Das Dokument-Symbol exportiert nur Fehlmengen als Text mit Item-IDs und Stack-Aufteilung. Der Packbedarf rundet je Item auf belegte Slots auf (27 Slots je Shulker Box); einzuplanende Shulker Boxes werden separat gezählt, da sie nicht ineinander passen. Die Rechnung verwendet die Standard-Stackgrößen aus Java 26.4.1. Wand- und Standvarianten von etwa Signs, Banners und Torches zählen unter derselben Item-ID, ohne die Platzierungen zu ändern. Zweizellige Pflanzen wie Sunflower und Small Dripleaf zählen beim unteren Layer; Waterlogging bleibt je Zelle separat. Für unbekannte Items fallen die Listen auf 64 zurück; Varianten mit abweichenden Item-Komponenten werden nicht modelliert. Der Packbedarf ist eine Schätzung, keine automatische Inventaroptimierung.

Materialnamen antippen: alle sichtbaren passenden Platzierungen im Plan hervorheben, unabhängig vom Gruppenfilter. Erneut tippen oder das X in der Bauleiste verwenden. Die Hervorhebung ist temporär, die Einkaufsliste wird gespeichert. CSV und Text geben den gewählten Umfang unabhängig von der Textsuche aus. Untere Door-Hälfte und Bed-Fußteil zählen je einmal, Double Slabs zweimal. Wasserquellen und Waterlogging zählen einzelne Bucket-Füllungen, nicht minimale Behälter bei Wiederverwendung. Keine vollständige Item-Registry oder Drop-Simulation.

„Rohmaterial-Schätzung“ rechnet fehlende Items anhand von 22 geprüften Java-26.4.1-Rezepten in Zutaten um und kennzeichnet nicht ausgewertete Ziel-Items. Die [Rezeptgrenzen und Prüfung](docs/CRAFTING.md) sind dokumentiert.

## Projekte und Import

Über das Logo links oben ein leeres Projekt anlegen oder ein lokales Projekt öffnen. `.schem` oder `.litematic` im Dialog auswählen oder hineinziehen. Die Draufsicht, Maße, Regionszahl und Warnungen ansehen. Erst „Als neues Projekt importieren“ speichert eine eigene Kopie. Bestehende Projekte bleiben erhalten. Import und Erstellung benötigen localhost oder HTTPS. Importierte Koordinaten enthalten den Datei-Offset, nicht eine verifizierte reale Position. Violett = kein registriertes Modell. Große Koordinaten und extreme Seitenverhältnisse sind noch nicht optimiert.

[Importgrenzen und öffentliche Testdateien](docs/IMPORT.md). Mit `PLANCRAFT_FIXTURES` laufen auch die externen Browserfälle. Ohne diese Variable überspringen Vitest und Playwright die externen Fälle.

**Projekte → Export → JSON herunterladen** sichert den aktiven Plan inklusive Fortschritt. Unter **Weitere Projektaktionen → Duplizieren** entsteht ein unabhängiger Entwurf. Eine `.plancraft.json` wie andere Dateien unter **Import** öffnen und als **neues** Projekt übernehmen. [Dateiformat](docs/PROJECT.md).

**Lokale Projektversionen:** Unter „Projekte“ einen benannten Sicherungspunkt speichern. „Als Kopie öffnen“ stellt den eingefrorenen Plan samt Ursprung, Zonen und Bau-/Einkaufsfortschritt als neues Projekt wieder her; das Original bleibt unverändert. Bis zu fünf Sicherungspunkte bzw. 16 MiB JSON je Projekt. Kamera, geladene Karte und Sync-Verknüpfung werden nicht übernommen. Sicherungspunkte leben nur im Browser; für externe Backups zusätzlich JSON exportieren.

[Agent-CLI mit ausführbarem Raum-Beispiel](docs/AGENT.md) · `npm run -s agent -- validate_project projekt.plancraft.json`

## BlueMap (lokaler Server)

Mit `npm run dev` oder nach Build `npm run preview`: Kartensymbol → Map, Ziel-X/Z, Y der Planunterkante und Radius (0 bis 32 Blocks) → Bereich laden. **Das ändert den gespeicherten Planursprung.** „Kartenvorschau laden“ öffnet eine 2D-Kachel um die eingegebenen X/Z. Der Kartenausschnitt ist zwischen Nah (500), Umgebung (2500) und Übersicht (12500 Blocks pro Seite) umschaltbar; Pfeile öffnen Nachbarkacheln, Tippen übernimmt X/Z. Y und Radius bleiben unverändert. Erst „Bereich laden“ übernimmt den Standort und holt nötige 3D-Kacheln. Vorher ggf. duplizieren. Terrain ist eine neutrale Oberflächenansicht. In der normalen 3D-Ansicht blendet „Nur Gelände“ den Plan samt Planungsmarkierungen für einen Vergleich bei gleicher Kamera aus. Deckkraft und Geländesichtbarkeit bleiben separat einstellbar; der Aktualisieren-Button prüft die gewählten Kacheln nur auf Abruf. Wenn BlueMap einen Validator liefert, bleibt die lokale Kopie bei HTTP 304 erhalten. [Datenquellen, Cache und Grenzen](docs/BLUEMAP.md).

## Schnitte

Schere in der Werkzeugleiste → X, Y oder Z wählen und Schnitt verschieben. Sichtbar bleibt die Seite mit kleineren oder gleichen Koordinaten, inklusive der gewählten Zelle. Die Ebene schneidet Plan und Terrain. „Schnitt aus“ stellt die Ansicht wieder her. Der Schnitt ändert keine Materialien und keine Geometrie im Projekt. Layer-Abschluss markiert **auch verdeckte** Platzierungen desselben Layers.

Beim Öffnen eines gespeicherten Projekts werden bekannte BlueMap-Kacheln nur aus dem lokalen Cache geladen. Fehlende Kacheln ausdrücklich nachladen. Schließen des Kartendialogs vor Abschluss verwirft die Übernahme.

## Aushub und Freiraum

Schaufel → lokale XYZ-Ecken von klein nach groß eingeben. Rot = geplante Aushubzone, Blau = freihalten. Überlappungen derselben Art zählen nur einmal. Orange markiert geplante Blocks im Freiraum oder nach „Oberfläche prüfen“ Zellen mit einem sichtbaren BlueMap-Dreieck im Inneren. Das ist keine volumetrische Blockkollision: Teilmodelle und Pflanzen können ebenfalls eine Zelle schneiden. Keine Treffer bedeuten **nicht**, dass Platz frei ist. Die tatsächliche Aushubmenge bleibt unbekannt.

## Bereiche bearbeiten

Editor → Bereich bearbeiten. Ohne Einzelwahl ist das ganze Bauwerk vorausgewählt, sonst der ausgewählte Block. Lokale Min-/Max-Ecken inklusive eingeben. 90° nach rechts drehen (neue Grundfläche ab demselben Minimum), X oder Z umkehren oder per XYZ-Versatz kopieren/verschieben. Auch unsichtbare Layer zählen. Belegte Ziele außerhalb der verschobenen Auswahl brechen den Vorgang ab. Rückgängig wirkt auf den gesamten Schritt. Fortschritt gilt pro Position und Zustand, wandert also nicht mit. Zonen und ursprüngliche Import-Metadaten bleiben unverändert. Mehrteilige Blocks immer vollständig auswählen; keine Nachbarsimulation oder vollständige State-Registry.

## .schem herunterladen

Projekte → Export → Sponge v3 (.schem) → numerische Minecraft DataVersion prüfen oder eintragen → .schem herunterladen. Das Feld übernimmt eine bekannte Importversion, rät aber keine Version für neue Pläne. Es findet **keine** ID- oder Versionsmigration statt. Exportiert werden die Platzierungen; Lücken innerhalb der kleinsten umschließenden Box sind Air. Beim Einfügen Air ignorieren, um vorhandenes Gelände zu schonen. Importierte Block-Entity-Daten bitte als JSON sichern. Eine neu geplante Chest ohne Zusatzdaten wird als leere Chest exportiert. [Grenzen](docs/IMPORT.md)

## Technische Modellprobe

`npm run -s agent -- create_project Modellprobe < examples/models.ops.json > probe.plancraft.json` erzeugt einen kleinen, importierbaren Schauplan mit 86 Platzierungen. Er zeigt unter anderem Chest, Hopper, Observer, Sticky Piston, Redstone Dust und Rails; **keine getestete Schaltung**. Die eigenen Modelle sind schematische Orientierungshilfen. Richtungen, Anschlüsse und Höhen kommen aus States, bei fehlenden Verbindungen teilweise aus benachbarten Planblöcken. Kurven, Steigungen, Wasserstände und Waterlogging sind angenähert. Keine automatische Schaltungs-, Flüssigkeits- oder Verbindungsberechnung durch Minecraft. In 2D entspricht jedes Feld weiterhin einer Platzierung.

## Gebäudeteile

Editor → Bereich bearbeiten → Ecken eingeben → **Gruppe zuweisen**, z. B. „Fundament“. Mehrere Bereiche mit demselben Namen ergeben eine gemeinsame Gruppe. Eine neue Zuordnung ersetzt die bisherige. „Nur Gruppe“ begrenzt die nächste Aktion auf deren Blocks innerhalb der eingegebenen Ecken. Damit lassen sich auch nicht zusammenhängende Teile verschieben, kopieren, umbenennen oder aus der Gruppe lösen. Undo/Redo gilt für den ganzen Schritt.

Unter Bauen → Materialien begrenzt die Gruppenauswahl Liste und CSV auf den gewählten Teil (Layer oder Bauwerk). **Layer abschließen** markiert weiterhin den gesamten Layer. Fortschritt und Gruppen bleiben im Plancraft-JSON, nicht in .schem.

## Offline starten (0.9 in Entwicklung)

1. `npm run build && npm run preview -- --host 127.0.0.1` und die ausgegebene Adresse mit abschließendem `/` öffnen. Außerhalb von localhost braucht die PWA HTTPS und einen eigenen vertrauenswürdigen Origin. Vite Preview dient nur zum lokalen Test. `npm run dev` und Einzeldateien registrieren keinen Service Worker.
2. In **Projekte** auf **Offline-Start bereit** achten. Auf dem iPad/iPhone optional über Safari → Teilen → Zum Home-Bildschirm installieren. Die installierte App einmal online öffnen und die Projekte dort prüfen oder über JSON importieren; Speicher kann vom Browser getrennt sein. Nicht auf iOS verifiziert.
3. Offline dieselbe Adresse ohne Query oder das installierte Symbol öffnen. Projekte, Fortschritt, Importe und zuvor gespeicherte lokale Kacheln funktionieren ohne Server. Neue BlueMap-Bereiche benötigen Netz und den Terrain-Adapter. Fehlen App-Dateien, online „Offline-Start reparieren“ nutzen. Nach Updates alle App-Fenster schließen und erneut öffnen.

Der App-Cache ist kein Backup. Browser dürfen Speicher räumen. Lokale Daten sind über das Browserprofil zugänglich; regelmäßig JSON exportieren. `npm run test:offline` prüft den Produktionsbuild in Chromium auf Port 5183.

## Optionaler Projektserver

`npm start` benötigt den Produktionsbuild sowie einen expliziten Datenbankpfad. [Lokaler Start, API, Backup und Restore](docs/SYNC.md).

Hinter einem entsprechend abgesicherten Pangolin-Zugang synchronisiert der Produktionsbuild eigene Pläne, Baufortschritt und Packmarken automatisch. Vorhandene lokale Entwürfe werden auch ohne Einzelöffnung übernommen. Ohne Server bleibt Plancraft lokal nutzbar. Einrichtung und Grenzen: [Projektserver](docs/SYNC.md).

[Compose-Vorlage für private Testumgebung](docs/SYNC.md#compose-für-einen-privaten-testhost): Port nur auf Loopback, persistentes Volume, keine Schlüsseldatei.

**Lastprobe:** `npm run test:offline -- dense.spec` importiert im Produktionsbuild 50.000 synthetische Stone-Platzierungen. Der Test beobachtet die tatsächlichen WebGL-Instanzen, wechselt die sichtbaren Schichten und prüft das Auswählen auf einer Rastergrenze. Das ist kein FPS-Benchmark und keine Aussage über iOS-Speichergrenzen.

## Lokale Blocktexturen

In der 3D-Ansicht im Kamera-Menü **Lokale Blocktexturen …** wählen. Für Bricks, Cobblestone, Dark Oak/Oak/Spruce Planks, Stone, Stone Bricks und White Terracotta kann je eine quadratische PNG mit 16, 32, 64, 128 oder 256 Pixeln Kantenlänge (max. 1 MiB) geladen werden. Nur Bilder verwenden, für die du Nutzungsrechte hast. Bei diesen Vollblöcken belegt das Bild alle Seiten. Passende Slabs und Stairs aus Bricks, Cobblestone, Dark Oak/Oak/Spruce Planks, Stone und Stone Bricks übernehmen das Material ihres Vollblocks; Teilflächen in 3D verwenden den passenden Ausschnitt statt des gestreckten Vollbilds. Oak Log, Spruce Log und Dark Oak Log unterstützen zusätzlich getrennte PNGs für Rinde und Schnittflächen; deren Ausrichtung folgt `axis=x/y/z`. Oak, Spruce und Dark Oak Trapdoors akzeptieren eigene PNGs mit transparenten Ausschnitten. Die schmalen Flächen nutzen einen Texturausschnitt; die Blockauswahl orientiert sich weiterhin am ganzen Paneel. Bei Oak, Spruce und Dark Oak Doors wählst du zusätzlich die **Türhälfte**. Jede Hälfte kann in 3D eine eigene PNG mit ausgeschnittenen Fenstern zeigen. Das Türmodell bleibt vereinfacht; die flache Layer-Ansicht und die Auswahlfläche ändern sich nicht. „Standardtextur wiederherstellen“ löscht nur die gewählte lokale Kopie. Ohne Datei bleiben Plancrafts eigene Texturen aktiv. Es werden weder Original-Assets mitgeliefert noch Bilder übertragen, synchronisiert oder in Projektdateien exportiert.

**Originaltexturen automatisch für alle Geräte:** Auf einer privaten Plancraft-Instanz die offizielle Java-26.4.1-Client-JAR einmal als `minecraft-client.jar` neben `plancraft.sqlite` ablegen (Docker: `/data/minecraft-client.jar`, für den Container-Benutzer lesbar). Nach einem Neustart verwenden Browser die Originalmodelle und -texturen automatisch im Bauplan sowie die passenden Originaltexturen in BlueMap. Der Server stellt 2.904 Assets gezielt bereit; der Browser lädt nur verwendete Texturen. Spezialrenderer werden teilweise angenähert, animierte Blocktexturen statisch dargestellt. Die manuelle PNG-/ZIP-Auswahl darunter bleibt auf ihre 158 Override-Slots begrenzt. Die JAR wird weder ausgeliefert noch ausgeführt und ist nicht im Docker-Image. Ohne gültige JAR bleiben Plancrafts eigene Texturen aktiv. Lokale PNG-Overrides haben weiterhin Vorrang; nach dem ersten Online-Aufruf funktionieren die Servertexturen auch offline.

Für einen optionalen manuellen Import im selben Dialog **Minecraft Java (Client-JAR)** wählen, die [offizielle Java-26.4.1-Client-JAR](https://piston-data.mojang.com/v1/objects/c51ee711a01fe08367403248f57ab6be85b372ac/client.jar) aus „Dateien“ auswählen und **Texturen übernehmen** drücken. Nicht die Paper-/Server-JAR verwenden. Plancraft liest nur die unterstützten PNGs (158 Slots), führt die JAR nicht aus und lädt nichts hoch. Gras und Laub erhalten feste Grüntöne statt Biomfarben. Modelle, Beleuchtung und nicht unterstützte Blöcke bleiben Plancrafts eigene Annäherungen.

Unter **Resource Pack (ZIP)** lassen sich dieselben bis zu 158 Texturslots auf einmal laden. Plancraft prüft nur passende Dateien direkt unter `assets/minecraft/textures/block/` (z. B. `oak_log.png` für Rinde und `oak_log_top.png` für die Stirn, `oak_door_bottom.png` und `oak_door_top.png` für die Türhälften) sowie freigegebene Truhenatlanten unter `assets/minecraft/textures/entity/chest/`. Vor **Texturen übernehmen** zeigt der Dialog die Trefferzahl und wie viele vorhandene Texturen ersetzt werden; alle übrigen bleiben unverändert. Beschädigte Treffer führen zur Ablehnung des Imports. Maximal 32 MiB/8192 ZIP-Einträge; PNG-Grenzen wie beim Einzelimport. Nur für Lantern wird zusätzlich das Originalformat 16 × 48 unterstützt. Animationen und Variantenregeln werden nicht übernommen.

**Experimentelle 3D-Modelle:** Derselbe ZIP-Import akzeptiert `assets/minecraft/models/block/stone.json` und `…/cobblestone.json` (max. 12 KiB pro Modell). Unterstützt werden bis zu acht nicht überlappende Quader mit ganzzahligen Koordinaten von 0 bis 16 und je sechs Flächen mit `"texture": "#all"`. `textures.all` verweist auf die zugehörige lokale oder Standardtextur (`minecraft:block/stone` bzw. `minecraft:block/cobblestone`). Die Vanilla-Vorlage `block/cube_all` (auch mit `minecraft:`) wird als Vollwürfel mit der zugehörigen Textur interpretiert, ohne eine Parent-Datei zu laden. Andere Parent-Modelle, Drehungen, explizite UVs, Zusatzfelder und externe Referenzen werden nicht übernommen. Nicht unterstützte Modelle an den beiden erkannten Pfaden werden vor der Bestätigung gemeldet; ihre bisherige Darstellung bleibt bestehen. **Standardmodell wiederherstellen** entfernt nur das gewählte lokale Modell. Modelle ändern weder den Bauplan noch die flache Layer-Ansicht und werden nicht synchronisiert oder exportiert.

Zum Ausprobieren: `(cd examples/resource-pack && zip /absoluter/pfad/stone-demo.zip assets/minecraft/models/block/stone.json)`. Dieses Beispiel enthält nur eine selbst erstellte Modell-JSON, keine Minecraft-Assets.

Die Lizenzhinweise der gebündelten Bibliotheken liegen nach `npm run build` in `dist/.vite/license.md`.

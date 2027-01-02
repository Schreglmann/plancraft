# Änderungen

- **BlueMap:** Offene Erdflächen bleiben beim Drehen auch von der Rückseite sichtbar; echte Vorderseiten haben an Kachelnähten weiterhin Vorrang.

- **BlueMap:** Kein Texturwechsel mehr an Kachelkanten durch übereinanderliegende Vorder- und Rückseiten.

- **Minecraft-Originale:** Bauplanmodelle und BlueMap-Materialien verwenden die geprüfte Client-JAR als gemeinsame Quelle. BlueMap hat ein Dropdown für Pflanzen, Fackeln, Bäume und Untergrund; standardmäßig bleibt alles sichtbar.

- **BlueMap:** Doppeltruhen und Werkbänke nutzen ihre Originaltexturen statt des Stein-Ersatzes. Texturkoordinaten der Karte werden korrekt auf die PNGs abgebildet; Büsche und Laubstreu zählen als ausblendbare Dekoration.
- **BlueMap:** Doppelte Gelände-Dreiecke werden entfernt und beim Ausblenden nur die vorderste Geländefläche gemischt. Bekannte Materialien nutzen die Texturen des Bauplans mit einem leicht dunkleren, kühleren Farbton.
- **BlueMap:** Der Regler „Gelände-Deckkraft“ blendet die Welt von 0 bis 100 % ein, ohne den Bauplan zu verändern oder Kacheln neu anzufragen.
- **BlueMap:** Deckende, texturierte Oberfläche mit getrennten Materialgruppen. Untergrund und erkannte Bäume, Pflanzen und Fackeln sind standardmäßig ausgeblendet und lassen sich ohne erneuten Kacheldownload einblenden.
- **3D-Bauplan:** Mohn, Löwenzahn und Margerite erscheinen als gekreuzte Flächen, unterstützte Stand- und Wandfackeln als schmale Modelle. Der Originaltexturimport umfasst 141 Slots.

- **Gemeinsame Projekte:** Abweichende Projektänderungen haben eine ausdrückliche Auflösung im Projektdialog. Beide Optionen behalten die Projekt-ID bei; ein weiterer Schreibvorgang erfordert eine neue Entscheidung. Reine Revisionswechsel ohne Inhaltsänderung werden automatisch abgeglichen.

- **Bis Layer:** In den Details werden nur die Blöcke des gewählten Layers gezählt. Tiefere Ebenen bleiben in der 3D-Ansicht sichtbar.

## Agent-Pläne mit BlueMap-Kontext

- V1-Projektmarker `blueMap` mit Map und Radius, nur zusammen mit `origin`; CLI `set_bluemap` und gebündelter `npm run build:agent`-Einstieg.
- Explizit markierte Agentenprojekte laden beim erstmaligen Öffnen Tiles am Planstand. Lokale Site-Wiederherstellung bleibt cache-only; fehlgeschlagene Auto-Ladevorgänge bleiben manuell wiederholbar.
- Aktivierte Projekte-API meldet `X-Plancraft-BlueMap: 1` auf der Projektlisten-GET-Antwort. Keine Authentifizierungsänderung.

## Originaltexturen für den Kuhstall

- 137 statt 128 Texturslots aus der Java-26.4.1-Client-JAR. Stripped Spruce Log nutzt getrennte Mantel- und Stirntexturen; Spruce Fence und Fence Gate teilen Spruce Planks. Hinzu kommen Originaltexturen für Coarse Dirt, Hay Block, Lantern, Barrel, Cauldron, Oxeye Daisy und Poppy. Modelle und Flächenzuordnung bleiben teilweise vereinfacht.

## BlueMap am Bauplatz

- Positionierte Projekte öffnen den BlueMap-Dialog am gespeicherten Bauplatz. Das Laden des Geländes verschiebt den Plan dort nicht; eine Verschiebung muss ausdrücklich gewählt werden.

## Automatischer Projektabgleich

- Die Web-App synchronisiert Pläne und Baufortschritt hinter einem abgesicherten Pangolin-Zugang automatisch. Der Einrichtungsdialog und die Schlüsseleingabe entfallen; alte Browser-Schlüssel werden entfernt. Pangolin schützt Browser und API-Clients; Plancraft prüft keine Benutzer, Rollen oder API-Schlüssel mehr.

## In Entwicklung · 0.1

- Auftrag, Arbeitsregeln, Architektur und reproduzierbare npm-Umgebung angelegt.

- Orthografische 3D-Ansicht mit eigener Waldhütte, prozeduralen Texturen, instanzierten Teilgeometrien, Layer-Steuerung und responsiven Bedienelementen.

## In Entwicklung · 0.2

- Voxel-Editor mit Auswahl, Pipette, Blocksuche, Platzieren/Entfernen und Undo/Redo. Lokales Autosave mit Konfliktprüfung.
- Ungültige Einzelplatzierungen werden vor dem Speichern abgewiesen. Einzelplatzierung, Zeichenwerkzeuge und JSON teilen sich die gleichen Feldgrenzen.
- Editor-Lineal für Luftlinie und Achsversatz in 3D und im exakten 2D-Layer-Raster.
- Durchsuchbare Favoriten und zuletzt verwendete Blocktypen in der Palette, projektübergreifend im selben Browser.
- Benannte lokale Projektversionen samt Baufortschritt; frühere Stände als unabhängige Kopie öffnen.
- Nicht zusammenhängende Einzelblöcke markieren und mit einem Undo-Schritt gesammelt entfernen. Die gleiche Auswahl lässt sich gezielt kopieren, verschieben, drehen, spiegeln, gruppieren oder im Material ändern.

## In Entwicklung · 0.3

- Build Guide mit 2D-Zellen, benachbarten Ghost-Layern, ausgeblendeten oder markierten Platzierungen, lokal gespeichertem Fortschritt und durchsuchbaren Inventory-Summen samt CSV.

- Einkaufsliste pro Layer, Bauwerk und Gruppe, gespeicherte Teilmengen, CSV-Fehlmengen und Materialfokus im Build Guide.
- Text-Export der Fehlmengen und geschätzter Packbedarf in Slots und Shulker Boxes.
- Rohmaterial-Schätzung für 22 überprüfte Vanilla-Crafting-Rezepte, separat von der Einkaufsliste.

- Getrennte Vorschau für oberen und unteren Nachbarlayer, Platz für die Bauleiste auf kleinen Telefonen.

## In Entwicklung · 0.4

- Begrenzter Java-NBT-Decoder und Konvertierung von Sponge- und Litematica-Paletten, Offsets, Block States, Regionsdaten und Block Entities. Synthetische und externe Regressionstests.

- Importdialog, Vorschau, getrennte lokale Projekte und leere Baupläne. Speicherrückmeldung an den tatsächlichen Snapshot gebunden; fehlerhafte Projektwechsel verändern die letzte gültige Auswahl nicht.

## In Entwicklung · 0.5

- Portables JSON v1 mit Koordinaten, Fortschritt und typisierten Quell-Metadaten. Lokaler Download, Vorschau, Import und Duplikate.

- CLI für Projekterstellung, Änderungen, Dateikonvertierung, strukturierte Abfragen, Validierung und SVG-Vorschau. Projektliste mit bedarfsgeladenen Draufsichten.

## In Entwicklung · 0.6

- Lokale BlueMap-Anbindung mit eingeschränktem Same-Origin-Adapter, PRBM-Oberflächen, Zielposition und Transparenz. Begrenzter IndexedDB-LRU, manuelles Aktualisieren und Löschen je Map.

- Zuletzt gewählte Kartenregion pro Entwurf aus dem Cache wieder öffnen, ohne automatische Netzaktivität. Abbruch der Bereichsübernahme.

## In Entwicklung · 0.7

- Oak, Spruce und Dark Oak Logs unterstützen unabhängige Rinden- und Stirntexturen passend zur Blockachse, mit einem lokalen Zwei-Feld-Atlas.
- Acht Vollblockmaterialien können eigene lokale PNGs nutzen. Geometrie, Bauplan und Synchronisation bleiben unverändert.
- Acht bekannte zweizellige Pflanzen zählen nur im unteren Layer als Item; Waterlogging und vorhandener Baufortschritt bleiben separat.
- 63 Java-Wandvarianten zählen als ihre echten Inventar-Items, z. B. Wall Banner als Banner. Alte Einkaufsmarkierungen bleiben erhalten.
- Materiallisten, TXT und Packbedarf nutzen Java-26.4.1-Standardstacks, z. B. 16 für Banners und 1 für gefüllte Buckets. Unbekannte Items bleiben eine 64er-Schätzung.
- „Nur Gelände“ blendet Plan und Planungsebenen bei gleicher Kamera aus, ohne neue Terrain-Anfragen.
- Manuelles BlueMap-Aktualisieren nutzt ETag oder Last-Modified pro Kachel, sofern vorhanden; bei HTTP 304 bleiben die Cache-Bytes unverändert. Ohne Validator erfolgt nur der angeforderte GET.
- BlueMap-Draufsicht mit LOD 1–3 (500, 2500 oder 12500 Blocks pro Seite): X/Z per Tipp wählen, den Ausschnitt wechseln und Kacheln aus dem lokalen Cache wiederverwenden.
- Bewegliche X/Y/Z-Schnitte für Plan und BlueMap-Oberflächen; Fortschritt und Gesamtmengen bleiben unabhängig vom Schnitt.

- Getrennt gespeicherte Aushub- und Freiraumzonen, Überschneidungen im Plan und Schnittprüfung gegen geladene BlueMap-Dreiecke. CLI liefert die geplante Zellzahl und kennzeichnet reale Mengen als unbekannt.

## In Entwicklung · 0.8

- Editor und CLI: unterstützte Materialtypen planweit oder nach Quader und Gruppe tauschen, mit Trefferzahl im Editor und einem Undo-Schritt.

- Quaderauswahl, Drehen, Spiegeln, Kopieren und Verschieben in Editor und Agent, mehrzelliges Undo/Redo. Kontrast der Hauptaktion in Bereichs- und Welt-Dialogen korrigiert.
- Sponge-v3-Export als gzip-Datei in Projektbibliothek und CLI mit DataVersion, States und lokalen Offsets.
- Zustandsabhängige 3D-Modelle für Ecken, Türen, Verbindungen, Lager, Redstone, Schienen und Flüssigkeiten; Materialzählung für Piston Head korrigiert. CLI-Modellprobe ergänzt.
- Benannte Gebäudeteile mit Auswahlfilter, Undo, JSON, Materialliste und CSV pro Gruppe, auch in Agentenoperationen.

## Projektbibliothek

- Beim Verbinden lokale, noch nicht verknüpfte Entwürfe automatisch idempotent mit stabiler ID übertragen; unveränderte Waldhütte ausgenommen.
- Im offenen Projekte-Menü den Serverkatalog begrenzt aktualisieren und die gesamte Bibliothek nach Name/ID ordnen; Ausstehende Änderungen werden auch für inaktive Entwürfe nachgereicht; Web Locks koordinieren Schreibzugriffe zwischen Tabs.

## In Entwicklung · 0.9

- Offline-Start mit Manifest, eigenen App-Icons, Produktions-Service-Worker, Cache-Prüfung und Reparatur. Getrennte Playwright-Suite für Offlinebetrieb.
- Optionaler Node-/SQLite-Server mit geschützter Projekt-API, Revisionskontrolle und Online-Backup.
- Manueller Geräteabgleich im Projektdialog: unabhängige lokale Kopien und Konfliktanzeige mit aktualisierter Serverliste.
- Node-24-Mehrstufenimage und Compose-Konfiguration mit lokalem Port, Read-only-Root, separater Schlüsseldatei und Datenvolume.
- Dichte 3D-Modelle überspringen verdeckte Zellen. Die 2D-Auswahl trifft jetzt auch Rasterlinien. Lasttest mit 50.000 Platzierungen.
- Playwright-Konfiguration: WebKit optional statt Chromium für Entwicklungs- und Produktionstests.
- Kameramenü mit exakter Isometrie und vier orthografischen Seiten. Einpassen verwendet nach Änderungen die aktuellen Plangrenzen statt der Startposition.
- Perspektivkamera mit Rotation, Abstandszoom und Blockauswahl; Wechsel zum orthografischen Bauraster.
- Mitdrehende Nordnadel und drei lokale Kamerapositionen je Projekt mit bestätigtem Ersetzen. Das Laden behält den aktuellen Bau-Layer bei.
- Editor: Linien, Rechteckrahmen, Flächen, Volumen und Hohlquader mit Pinsel-States, Vorschau der Platzierungszahl und gemeinsamem Undo. CLI: `draw_line`, `draw_rectangle`.
- Kreise und Kugeln als Rand/Hülle oder gefüllt, auch mit geradem Durchmesser. Reproduzierbares CLI-Beispiel `examples/orbit.ops.json`.
- Lokale Resource Packs (ZIP) können die 14 unterstützten Texturslots nach Prüfung und Bestätigung in einem Schritt ersetzen. Modelle und Animationen werden nicht importiert.
- Slabs und Stairs aus sieben Vanilla-Familien übernehmen die lokalen Texturen ihrer Vollblöcke, ohne Platzierungen oder Block-States zu ändern.
- Slab-/Stair-Teilflächen zeigen den passenden Teil der Vollblocktextur, ohne Änderung an Picking, Geometrieform oder flacher Layervorschau.
- Lokale ZIPs können zwei eigenständige, begrenzte Blockmodelle für Stone und Cobblestone importieren. Nicht unterstützte Varianten werden gemeldet statt interpretiert; Geometrie bleibt aus Projektdateien und Sync ausgeschlossen.
- Lokale Stone-/Cobblestone-Modelle akzeptieren die Vanilla-Vorlage `cube_all` ohne externe Parent-Datei.
- Oak, Spruce und Dark Oak Trapdoors unterstützen lokale PNGs/Resource-Pack-Texturen mit ausgeschnittenen Fenstern und zugeschnittenen UVs auf schmalen Flächen.
- Oak, Spruce und Dark Oak Doors unterstützen getrennte lokale Texturen und transparente Ausschnitte je Türhälfte in 3D.
- Zweifingerdrehung in freien Kameras; die Kopfzeile bleibt beim Scrollen interner Listen sichtbar.
- Eigene 16×16-Standardtexturen mit materialtypischen Mustern, separaten Grasblockflächen und Stammquerschnitten. Lokale Overrides bleiben unverändert.
- Originale Blocktexturen aus der lokalen Minecraft-Java-Client-JAR importieren, ohne Hochladen, inklusive Grasflächen und Laubfärbung.
- Eine einmalig am Server hinterlegte Client-JAR liefert Originaltexturen automatisch an alle Browser, ohne Import am Gerät.
- Die Kopfzeile zeigt Version und Build-Commit der geladenen Weboberfläche, auch offline.
- Online-Neuladen lädt den aktuellen Build trotz anderer offener Tabs; der vollständige Offline-Cache bleibt als Rückfall erhalten.
- Die Versionsnummer steht im Logo-Menü statt in der Kopfzeile; die Zweifingerdrehung ist in beiden freien Kameras umgekehrt.
- 128 statt 33 Slots für Originaltexturen aus derselben Java-26.4.1-JAR, darunter zusätzliche Stein-, Erz-, Nether- und Kupferblöcke.

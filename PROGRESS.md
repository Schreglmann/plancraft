# Stand · 2026-12-29

**0.1 Foundation:** eigene Waldhütte, orthografische Kamera (frei/oben), Schwenken, Zoom, Grid, drei Sichtmodi, Layer und sichtbare Blockzahlen. Kein Weltzugriff. Git-Basis d9a63d9 enthielt nur README. Auftrag in REQUIREMENTS.md gesichert.

**Geprüft:** Node 26, Vitest, tsc/Vite, Playwright Chromium mit WebGL2/SwiftShader; Desktop, MacBook, iPad und iPhone (letztere je Hoch/Quer, simulierte Maße/Touch-Taps). Sechs Screenshots kontrolliert, lange Detail-Liste scrollt. Keine reale Apple-Hardware/Safari, kein Minecraft-Funktionstest. Browser-Installation im voreingestellten schreibgeschützten Verzeichnis schlug fehl, `export PLAYWRIGHT_BROWSERS_PATH=0` funktioniert. Vite warnt vor großem Three.js-Bundle; Code-Splitting messen. Blockmodelle/States sind noch vereinfacht, keine vollständige Registry.

**0.2 Basiseditor:** Einzelblockauswahl, Suchpalette, Pipette, Platzieren und Entfernen, 200 Schritte Undo/Redo. Ein lokaler Entwurf inkl. Revisionsprüfung. 2 Unit- und 9 Chromium-Tests erfolgreich, darunter Maus/Touch und konkurrierende Tabs. Keine automatische Mehrblocklogik, Mehrfachauswahl oder vollständige State-Validierung.

**0.3 Bauhilfe:** Umschaltbare Fortschrittsmarken pro Layer und Block, gefilterte Ansicht, lokale Speicherung, flache Zellen, Ghosts, Materialregeln und CSV. 3 Unit- und 12 Chromium-Tests erfolgreich, Guide zusätzlich visuell in Desktop und Phone Hoch-/Querformat geprüft. Rest: Item-Registry vervollständigen, Einkaufsliste, separate Ghost-Schalter, Material-Fokus, dynamische Kameragrenzen für große Pläne.

**0.4 Importkern:** siehe docs/IMPORT.md. Typprüfung/Build und 16 Tests inklusive neun öffentlichen Beispielen: acht konvertiert, FAWE sponge1.schem mit leerem BlockData abgewiesen. Synthetischer Vergleich beider Formate grün; kein echter Build-It-Vergleich.

**0.4 UI / erste Projektverwaltung:** Logo öffnet Projekte. Worker, Vorschau, separate Entwürfe, Dateiwahl und Drop-Zone, Kamera für Importgröße, violetter Modell-Fallback. 18 Vitest- und 16 Chromium-Fälle mit PLANCRAFT_FIXTURES erfolgreich (beide Dateitypen inkl. Reload). Visuelle Kontrolle der importierten Häuser im Browser. Drop-Geste und iOS Files nicht separat getestet. Fehler beim schnellen Neuladen: „Gespeichert“ bezog sich für ein Rendern auf den vorigen Stand; jetzt an Snapshot gebunden, Regression mit MutationObserver und dreifachem Reload-Test. Fehlgeschlagene Projektwahl setzt aktiven Schlüssel nicht mehr.

**0.5 Projektformat:** docs/PROJECT.md. Export, JSON-Vorschau, Rückimport und Duplizieren. 19 Vitest-Fälle inkl. externer Dateien und fünf Browserfälle der Import-Suite grün. Projektkopien behalten Ursprung und Baufortschritt; historische Markierungen sind nicht Teil des Austauschformats.

**0.5 CLI und Bibliothek:** docs/AGENT.md; strukturierte Operationen, Abfragen, Import und SVG. Raumbeispiel via CLI gebaut, validiert und SVG im Browser geprüft. Beide öffentlichen Hausdateien über CLI konvertiert. Lazy-Thumbnails in der Projektliste. 22 Vitest- und 19 Chromium-Fälle mit externen Samples. npm blockierte optionales esbuild-Postinstall; tsx, CLI und Build laufen ohne Freigabe.

**0.6 erster Schnitt:** docs/BLUEMAP.md. Settings/HiRes/PNG und Validatoren read-only geprüft, Proxy, PRBM-Oberfläche, Position, Deckkraft und komprimierter LRU. 26 Vitest- und 21 Chromium-Tests mit externen Fixtures und erlaubter Live-Probe grün: erster Abruf und ein Reload desselben Bereichs = ein HTTP-Tile-Request insgesamt. Kein Serverumbau. `.gitignore` hatte auch `src/world` erfasst; Ausnahme nur für TS-Quellen.

**0.6/0.7:** Auswahl lokal am Entwurf gespeichert, Wiederöffnung nur aus IndexedDB, Abbruch, X/Y/Z-Schnitte. Typprüfung, Build, 27 Vitest- und 23 Chromium-Fälle mit externen Proben erfolgreich. Renderer-Screenshotvergleich erst nach stabiler Zähleranzeige mit ausgeschalteten CSS-Übergängen reproduzierbar. Frühere Review-Warnung zu `promisifyRequest` widerlegt: installiertes idb-keyval unterstützt auch Transaktionen via oncomplete.

**0.7 Aushub:** Separate Bereiche für Aushub und Freiraum, 3D-Markierung, Projektformat und CLI, Oberflächenüberschneidungen statt Aussagen zum Untergrund. Build, 31 Vitest- und 24 Chromium-Fälle mit externen Proben und Live-Tile erfolgreich. Playwright WebKit installiert, Start an fehlenden Linux-Bibliotheken (GTK4, GStreamer, ICU u.a.) gescheitert. Keine Safari-/iOS-Aussage.

**0.8 Bereiche:** Auswahl über Ecken; Kopie, Versatz, Drehung und Spiegelung mit State-Regeln und atomarer History in der UI, dieselben Operationen für Agenten. Build, 34 Vitest-Fälle inkl. externer Proben, vier Chromium-Editortests und CLI-Drehung eines 236-Block-Raums erfolgreich. Phone-Screenshot zeigte CSS-Überschreibung der primären Dialogaktion; korrigiert und berechnete Farben erneut geprüft.

**0.8 Sponge-Export:** Build, 39 Vitest-Fälle inkl. externer Proben und sieben Import-/Export-Browserfälle erfolgreich. Tatsächlicher Download der Waldhütte zurück in den Worker. Unabhängiger Parser prismarine-nbt 2.10.0 in Scratch: bei Test-DataVersion 3700 alle 4.284 Zellen inkl. 1.047 Platzierungen auf IDs und Position geprüft. Kein WorldEdit-/Paper-Lauf. Vorhandene Block-Entity-Payloads bewusst abgelehnt, Standardzustände ohne Payload laut Spezifikation zulässig (docs/IMPORT.md).

**0.8 Blockmodelle:** 46 Vitest-Fälle inkl. externer Proben, Build und 26 Chromium-Tests (sechs Größen, Live-Oberfläche + Cache) bestanden. CLI-Modellprobe (86 Blocks) per Worker in Chromium importiert und visuell geprüft. Wall ohne Pfosten hatte mittig eine Lücke, mit Regressionstest behoben. Modelle schematisch; keine Vanilla-Garantie, kein Redstone-Test.

**0.8 Gruppen:** Gruppieren, Umbenennen, Entfernen und gefilterte Auswahl; Materialfilter inklusive CSV, CLI und JSON. Typecheck/Build, 49 Vitest-Fälle, 27 Chromium-Tests mit externen Proben und BlueMap bestanden. Schmale Gruppendialoge geprüft; mobile Materialliste ist eine schließbare Überlagerung, nicht dauerhaft neben dem Modell.

**0.9 PWA:** `npm run test:offline` (Playwright-Pfad wie oben) baut die Web-App und prüft auf Port 5183 Offline-Neustart in neuem Tab, Fortschritt, Worker-Import, neuen Entwurf und Reparatur nach Cacheverlust. Beide Chromium-Tests erfolgreich, keine iOS-Installation getestet. Lokaler Docker-Client vorhanden, aber kein erreichbarer Daemon und kein Compose-Plugin; keine Infrastruktur geändert.

**0.9 Server:** Node/SQLite auf Loopback. 51 Vitest-Fälle, Build und drei Produktions-Playwright-Tests bestanden. Zwei gleichzeitige PUTs auf derselben Revision: 200 und 412. Separater CLI-Lauf mit temporärem Testschlüssel: POST 201, Online-Backup Modus 0600, `integrity_check` ok, Bibliothek nach Neustart auf Kopie identisch. Nur Testdaten, kein Deployment.

**0.9 Geräteabgleich:** Zwei isolierte Chromium-Profile (Desktop und Telefonformat) tauschten Baufortschritt am echten lokalen Node-Server aus. Fehler im Test mit bereits offener Liste behoben: 412 aktualisiert nur den Katalog, nie die eigene Basisrevision. Proxy-Cookie auf demselben Origin geprüft. 51 Vitest-Fälle, vier Produktions-Browsertests samt Offline-Start und Build erfolgreich.

**0.9 Compose-Vorlage:** Konfiguration mit temporär bereitgestelltem, gegen Release-Digest geprüftem Docker Compose v5.8.1 validiert (ohne Schlüsselpfad erwarteter Abbruch). Erneut 27 Chromium-Tests erfolgreich, einschließlich externer Proben und BlueMap. Isolierter Build mit Node 24.24.0 und `npm ci`: Rollout-Dateien ohne node_modules, POST 201, SQLite-Backup/Restore und Neustart erfolgreich. Kein Docker-Daemon vorhanden: Image-Build, Volume-Rechte, Containerstart und Healthcheck auf separatem Testhost noch nachzuweisen. Kein Produktions-Rollout.

**Jetzt:** 0.9 Lasttest und Rendering-Optimierung für dichte Pläne, dann reale Geräteabnahme. Offen: LOD, automatische Änderungsprüfung, Kartenauswahl per 2D-Karte, größerer Editor, Asset-Import, Hosting und Apple-Hardwaretests. Keine privaten Weltkoordinaten, Binärdaten oder Terrain-Screenshots einchecken.

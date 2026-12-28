# Stand · 2026-12-28

**0.1 Foundation:** eigene Waldhütte, orthografische Kamera (frei/oben), Schwenken, Zoom, Grid, drei Sichtmodi, Layer und sichtbare Blockzahlen. Kein Weltzugriff. Git-Basis d9a63d9 enthielt nur README. Auftrag in REQUIREMENTS.md gesichert.

**Geprüft:** Node 26, Vitest, tsc/Vite, Playwright Chromium mit WebGL2/SwiftShader; Desktop, MacBook, iPad und iPhone (letztere je Hoch/Quer, simulierte Maße/Touch-Taps). Sechs Screenshots kontrolliert, lange Detail-Liste scrollt. Keine reale Apple-Hardware/Safari, kein Minecraft-Funktionstest. Browser-Installation im voreingestellten schreibgeschützten Verzeichnis schlug fehl, `export PLAYWRIGHT_BROWSERS_PATH=0` funktioniert. Vite warnt vor großem Three.js-Bundle; Code-Splitting messen. Blockmodelle/States sind noch vereinfacht, keine vollständige Registry.

**0.2 Basiseditor:** Einzelblockauswahl, Suchpalette, Pipette, Platzieren und Entfernen, 200 Schritte Undo/Redo. Ein lokaler Entwurf inkl. Revisionsprüfung. 2 Unit- und 9 Chromium-Tests erfolgreich, darunter Maus/Touch und konkurrierende Tabs. Keine automatische Mehrblocklogik, Mehrfachauswahl oder vollständige State-Validierung.

**0.3 Bauhilfe:** Umschaltbare Fortschrittsmarken pro Layer und Block, gefilterte Ansicht, lokale Speicherung, flache Zellen, Ghosts, Materialregeln und CSV. 3 Unit- und 12 Chromium-Tests erfolgreich, Guide zusätzlich visuell in Desktop und Phone Hoch-/Querformat geprüft. Rest: Item-Registry vervollständigen, Einkaufsliste, separate Ghost-Schalter, Material-Fokus, dynamische Kameragrenzen für große Pläne.

**0.4 Importkern:** siehe docs/IMPORT.md. Typprüfung/Build und 16 Tests inklusive neun öffentlichen Beispielen: acht konvertiert, FAWE sponge1.schem mit leerem BlockData abgewiesen. Synthetischer Vergleich beider Formate grün; kein echter Build-It-Vergleich.

**Jetzt:** Import-Worker + Dateiauswahl, Drag & Drop, Vorschau, separate Entwürfe, dynamische Kameragrenzen und Fallbacks unbekannter IDs. Anschließend Bibliothek, JSON und CLI. Keine privaten Fixtures einchecken.

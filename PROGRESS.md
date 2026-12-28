# Stand · 2026-12-28

**0.1 Foundation:** eigene Waldhütte, orthografische Kamera (frei/oben), Schwenken, Zoom, Grid, drei Sichtmodi, Layer und sichtbare Blockzahlen. Kein Weltzugriff. Git-Basis d9a63d9 enthielt nur README. Auftrag in REQUIREMENTS.md gesichert.

**Geprüft:** Node 26, Vitest, tsc/Vite, Playwright Chromium mit WebGL2/SwiftShader; Desktop, MacBook, iPad und iPhone (letztere je Hoch/Quer, simulierte Maße/Touch-Taps). Sechs Screenshots kontrolliert, lange Detail-Liste scrollt. Keine reale Apple-Hardware/Safari, kein Minecraft-Funktionstest. Browser-Installation im voreingestellten schreibgeschützten Verzeichnis schlug fehl, `export PLAYWRIGHT_BROWSERS_PATH=0` funktioniert. Vite warnt vor großem Three.js-Bundle; Code-Splitting messen. Blockmodelle/States sind noch vereinfacht, keine vollständige Registry.

**Jetzt 0.2:** Edit-Diffs mit Undo/Redo, Raycasting auf Instanzen/Grundfläche und Palette implementieren; danach 0.3 Build Guide und persistenter Fortschritt. README für Tests.

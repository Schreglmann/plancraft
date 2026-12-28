# Plancraft

Lokaler Bauplaner für Minecraft Java Survival. [Stand](PROGRESS.md) · [Roadmap](ROADMAP.md) · [Architektur](ARCHITECTURE.md) · [Auftrag](REQUIREMENTS.md)

## Entwicklung

Node.js 24 LTS oder neuer und npm. Im geklonten Repository:

```sh
npm ci
npx playwright install chromium --only-shell
```

`npm run dev` starten, lokale Vite-Adresse im Browser mit WebGL 2 öffnen. `npm test` für Kern, `npm run build` für Typprüfung + Produktion, `npm run e2e` für Chromium (Port 5182 frei halten). Bei schreibgeschütztem Browser-Verzeichnis vor Installation **und** Tests `export PLAYWRIGHT_BROWSERS_PATH=0` setzen. Screenshots unter `artifacts/`.

## Waldhütte

Ziehen dreht, Rechtsziehen verschiebt; Mausrad oder zwei Finger zoomen. Mit „Oben“ von oben schauen, „3D“ setzt die schräge Kamera zurück. Gesamt / Bis Layer / Einzeln und Schieber, Pfeilbuttons oder ↑/↓ steuern die Schnitte ohne Kamerasprung. Beispielursprung (0, 64, 0), keine echten Weltdaten. Details zeigt **Platzierungen**, nicht den Einkauf. Modelle und Texturen sind eigene Annäherungen, keine Vanilla-Assets.

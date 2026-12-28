# Plancraft

Lokaler Bauplaner für Minecraft Java Survival. [Stand](PROGRESS.md) · [Roadmap](ROADMAP.md) · [Architektur](ARCHITECTURE.md) · [Auftrag](REQUIREMENTS.md)

## Entwicklung

Node.js 24 LTS oder neuer und npm. Im geklonten Repository:

```sh
npm ci
npx playwright install chromium --only-shell
```

Dieser erste Stand enthält das Werkzeug-Setup. App und Testfälle folgen im nächsten Schritt. Keine Verbindung zu Minecraft erforderlich.

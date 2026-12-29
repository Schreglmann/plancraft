# Plancraft JSON v1

UTF-8, max. 32 MiB. Gleiches Modul `src/io/project.ts` für UI und Automatisierung. Minimales gültiges Projekt:

```json
{"format":"plancraft","version":1,"name":"Probe","origin":{"x":0,"y":64,"z":0},"blocks":[{"x":-1,"y":0,"z":2,"id":"minecraft:oak_log","states":{"axis":"y"}}],"built":[0]}
```

- `name`: nicht leer, bis 512 UTF-16-Codeeinheiten. `origin` optional, sonst 0/0/0. Alle Koordinaten ganzzahlig, Betrag ≤ 35 Mio. Ursprung + lokal = geplante Weltkoordinate, kein Beleg über Terrain.
- `blocks`: maximal 50.000 besetzte eindeutige Stellen, 512 IDs. Namespace erforderlich, States als String-Paare. Keine explizite Air. Beim Export Sortierung nach Y/Z/X. `built` enthält nullbasierte Indizes in genau dieser Liste; bei Neusortierung mit umordnen. Interne Schlüssel, Undo und veraltete Markierungen werden nicht übertragen.
- Optional `packed`: Liste eindeutiger `[Blockindex, Item-ID]`-Paare, z. B. `[[0,"minecraft:oak_log"]]`. Index wie bei `built`. Nur tatsächlich für diese Platzierung benötigte IDs, maximal zwei pro Zelle. Ein Haken umfasst die ganze benötigte Menge dieser ID (z. B. zwei Slabs); Water Bucket getrennt. Bei Wandvarianten schreibt Plancraft die Inventar-ID; ältere JSON-Dateien mit der früheren Block-ID werden weiterhin gelesen. An Position, Block-ID und States gebunden, nicht an den Gruppennamen. Beim Export fehlen entfernte oder abweichende Platzierungen. Frühere Item-Haken für obere Hälften unterstützter zweizelliger Pflanzen werden gelesen, aber nicht mehr gezählt oder exportiert; Wasser-Haken und Baufortschritt bleiben erhalten. Beim Bauen überstimmt `built` den Haken, ohne ihn zu löschen.
- Optional `source`: ursprüngliches Format, `version`, `dataVersion` (nullable), `unknown` (IDs), `regions` mit `name`, `position`, `size`, `blockEntities`. Originale Block Entities sind passiv; ein Edit ändert sie nicht. Strings/Zahlen direkt, sonst `[Typ,Wert]`: compound → Objekt, list → Array, bytes/ints → Zahlenarray, long → Dezimalstring, longs → Dezimalstrings. Bytewerte unsigned. Keine beliebigen Typinstanzen. Drittformat-Grenzen siehe [Import](IMPORT.md).
- Export kann private Koordinaten und Block-Entity-Inhalte enthalten. Lokal sichern, nicht einchecken. Versionswechsel nur mit expliziter Migration, unbekannte Versionen ablehnen.

Optional `zones`: Array mit bis zu 128 lokalen Quadern, insgesamt max. 100.000 Zellen vor Vereinigung. Beispiel: `[{"kind":"dig","min":{"x":0,"y":0,"z":0},"max":{"x":2,"y":1,"z":4}}]`. `dig` bedeutet Aushubabsicht, `clear` freizuhaltender Bereich. Keine davon setzt Block- oder Terrainwerte.

Optionales Feld `blocks[].group` in v1: nicht leerer Name (bis 64 UTF-16-Codeeinheiten, keine Randabstände oder Steuerzeichen), exakter Vergleich, höchstens 256 verschiedene Namen je Projekt. Fehlt bei ungruppierten Blocks. Frühere Clients können das Feld beim Speichern verlieren. Reine Gruppenzuordnungen ändern keine Fortschrittsmarkierungen.
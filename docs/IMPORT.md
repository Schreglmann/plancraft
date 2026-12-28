# Importkern

`convert(await decode(bytes))` liefert eine Blueprint mit Plan, DataVersion (v1 ggf. null), Region-Metadaten, Block-Entity-Payloads und IDs ohne registriertes Modell. Java NBT, raw oder gzip; kein Bedrock. BigInts bleiben exakt; numerische NBT-Tagbreiten werden für Zahlen außer Long nicht konserviert. Kein verlustfreier NBT-Roundtrip. Keine Entity-Simulation, keine Biome oder Scheduled Ticks. Air wird nicht zur Platzierung. Konflikte zweier besetzter Zellen werden abgewiesen, nicht still überschrieben.

[Sponge-Spezifikation](https://github.com/SpongePowered/Schematic-Specification/tree/8e6be2d980d3bd794bc29df5fdca5921129fac5d/versions): v1–3 mit lokaler Palette, VarInts in X/Z/Y, Position inklusive Offset. Alte globale IDs ohne Palette nicht unterstützt. Litematica v4–6: mindestens 2 Bit, dicht gepackte 64-Bit-Wörter, negative Größe verschiebt die minimale Ecke um Größe+1. Regionsposition, vorzeichenbehaftete Größe und originale Block-Entity-Koordinaten bleiben getrennt erhalten. Getestet mit echten v2/v3 bzw. v5/v6, keine allgemeine Versionsgarantie.

Limits: 8 MiB Datei, 24 MiB entpackt, NBT-Tiefe 48, 250.000 Tags, 256 Regionen, 2 Mio. Zellen, 50.000 Platzierungen, 512 IDs, 8192 Palettenwerte pro Region. Fehler brechen die Konvertierung ab.

## Reproduzieren

`npm test` für synthetische Fälle inkl. Formatvergleich. Zusätzlich die folgenden öffentlichen Testdaten aus den jeweiligen Repositories (Lizenz dort beachten) unter den angegebenen Dateinamen lokal in einem separaten Ordner ablegen. `PLANCRAFT_FIXTURES=/absoluter/pfad npm test`. Binärdaten nicht einchecken. Beobachtete Anzahl als Regressionstest, kein unabhängiger Korrektheitsbeweis.

- [smallhouse1.schem](https://github.com/PrismarineJS/prismarine-schematic/blob/4b80a265f026d43ed2c7ce9101d85d591ed57c8f/test/schematics/smallhouse1.schem) – 3201 Platzierungen
- [worldedit-v3.schem](https://github.com/PrismarineJS/prismarine-schematic/blob/4b80a265f026d43ed2c7ce9101d85d591ed57c8f/test/schematics/worldedit-v3.schem) – 1016 Platzierungen
- [ArmorStand.litematic](https://github.com/SmylerMC/litemapy/blob/e830fcd6c4c518adc097ac215e3390470a5c4686/tests/litematics/valid/ArmorStand.litematic) – 9 Platzierungen
- [Lite.litematic](https://github.com/SmylerMC/litemapy/blob/e830fcd6c4c518adc097ac215e3390470a5c4686/tests/litematics/valid/Lite.litematic) – 122 Platzierungen
- [SimpleHouse.litematic](https://github.com/SmylerMC/litemapy/blob/e830fcd6c4c518adc097ac215e3390470a5c4686/tests/litematics/valid/SimpleHouse.litematic) – 78 Platzierungen
- [Subversion.litematic](https://github.com/SmylerMC/litemapy/blob/e830fcd6c4c518adc097ac215e3390470a5c4686/tests/litematics/valid/Subversion.litematic) – 8 Platzierungen
- [sponge1.schem](https://github.com/IntellectualSites/FastAsyncWorldEdit/blob/3ca51e18f55e1dd846a169fde14ef196d8b068a9/worldedit-core/src/test/resources/fastasyncworldedit/schematics/sponge1.schem) – bewusst abgewiesen: BlockData leer trotz 1 × 1 × 1
- [sponge2.schem](https://github.com/IntellectualSites/FastAsyncWorldEdit/blob/3ca51e18f55e1dd846a169fde14ef196d8b068a9/worldedit-core/src/test/resources/fastasyncworldedit/schematics/sponge2.schem) – 4 Platzierungen
- [sponge3.schem](https://github.com/IntellectualSites/FastAsyncWorldEdit/blob/3ca51e18f55e1dd846a169fde14ef196d8b068a9/worldedit-core/src/test/resources/fastasyncworldedit/schematics/sponge3.schem) – 4 Platzierungen

## Ausgabe · Sponge v3

`schematic(project, dataVersion)` schreibt gzip-Java-NBT mit verschachteltem Schematic-Compound, lokalen Minima als Offset, Air und sortierten States in der Palette, VarInts (X am schnellsten, dann Z, dann Y). Ein Quader, maximal 32.767 je Achse, max. 2 Mio. Zellen, 8.192 Palettenwerte inkl. Air, Offset-Betrag bis 31 Mio., Datei max. 8 MiB. Positive DataVersion bis 31 Mio. erforderlich. Keine Versionsmigration, keine beliebigen NBT-Payloads: vorhandene Block-Entity-Payloads der Quelle führen zum Abbruch. Ohne gespeicherte Zusatzdaten gilt der [Sponge-Standardzustand](https://github.com/SpongePowered/Schematic-Specification/blob/8e6be2d980d3bd794bc29df5fdca5921129fac5d/versions/schematic-3.md#schematicBlockEntities), z. B. leere Chest, kein erfundenes Inventar. Nur Platzierungen; kein Weltursprung, Terrain, Zonen, Fortschritt, leere Ränder, Biome oder Entities. Für vollständige Plancraft-Daten JSON behalten.
# Meilensteine

Umfang und Abnahme: [Auftrag](REQUIREMENTS.md), aktueller Schnitt: [Fortschritt](PROGRESS.md). Keine Releases aus der Tabelle ableiten.

| Ziel | Funktionaler Nachweis |
|---|---|
| 0.1 | Eigenes Haus, Three.js, Kameragesten, Layerwechsel, responsive Browserprüfung |
| 0.2 | Sparse Voxels, Palette, Auswahl, Platzieren/Entfernen, Undo/Redo |
| 0.3 | Build Guide, 2D-Raster, Ghosts, Touch, gespeicherter Fortschritt, Inventory statt Blockzählung |
| 0.4 | Begrenzter NBT-Import, .schem und .litematic inklusive Regionen/States/Entities, Vorschau, reale und synthetische Vergleichstests |
| 0.5 | Versioniertes JSON, Bibliothek, CLI, deterministische Komponenten und Render-Previews |
| 0.6 | BlueMap erst prüfen, dann PRBM-Ausschnitte, LOD und begrenzter persistenter Cache |
| 0.7 | Bergschnitte, unsicheres Terrain, Kollisionen und Aushub getrennt darstellen |
| 0.8 | Auswahltransformationen, Gruppen, Blockmodelle und Exporte |
| 0.9 | Offline-PWA, geschützter Sync, Node/SQLite, Compose, Restore- und Lasttests |
| 1.0 | Alltagstests auch auf Apple-Hardware, Regressionen, vollständiges Handbuch |

Später: MCP, weitere Dateiformate und nach separater Zugriffsprüfung ausschließlich isolierte Paper-Funktionstests.

## Abgleich vor 1.0

Ergänzung zum Auftrag: Blöcke sollen Minecraft Java Edition 26.4.1 möglichst nahekommen. Vorrang haben passende Blockmodelle, sichtbare Block States, UVs und je Fläche passende lokale Texturen. Keine Vanilla-Assets im Repository oder im Docker-Image ausliefern; rechtmäßig vorhandene Assets lokal importieren und verbleibende Näherungen klar kennzeichnen.

Die Versionsnummern oben sind Arbeitsbereiche, keine Freigaben. Prüfergebnisse stehen in [PROGRESS](PROGRESS.md). Priorität nach dem Build Guide:

| Auftrag | Nutzbar | Ausstehender Nachweis oder Ausbau |
|---|---|---|
| §7–8 Survival | Layer, beide Ghosts, Fortschritt, Materialfokus, Einkaufsmarken, CSV/TXT, geschätzter Packbedarf mit Java-26.4.1-Standardstacks, Rohmaterial-Schätzung (Teilmenge) und Materialtausch mit Undo für unterstützte Familien | Weitere Block-zu-Item-Zuweisungen und abweichende Item-Komponenten; erster iPad-Praxistest gemeldet, Nachtest für Drehgeste und Header offen |
| §3–5 Ansicht | Perspektive, orthografische 3D-, Drauf-, Iso- und vier Seitenansichten, Kompass, drei lokale Kamerapositionen, eigene Näherungsmodelle und materialtypische 16×16-Pixeltexturen, lokaler PNG-/ZIP-Import für acht Vollblockmaterialien plus getrennte Rinde/Stirnflächen für drei Log-Arten; sieben Slab-/Stair-Familien übernehmen Vollblockmaterial mit passenden UV-Ausschnitten in 3D; begrenzte lokale Stone-/Cobblestone-Modelle; lokale Trapdoor- und getrennte Türhälften-Texturen mit Alpha-Cutouts für Oak, Spruce und Dark Oak | Weitere Resource-Pack-Modelle, Blockstate-Auflösung, Seitentexturen und vollständige States |
| §6 Editor | Einzelzellen, Quaderauswahl, Gruppen, Kopie und Transformation, Linie, Rechteck, Fläche, Volumen, Hohlquader, Kreise und Kugeln, Messwerkzeug, Favoriten, zuletzt verwendete Blocks, manuelle Projektversionen, Mehrfachauswahl mit Entfernen und Transformationen | Automatischer Versionsverlauf und separate Zwischenablage |
| §12–13 Dateien und Agent | Begrenzter Java-Import, JSON v1, Sponge-v3-Platzierungen, CLI und SVG | Gleicher Build-It-Entwurf in beiden Formaten als reale Vergleichsprobe; Entity-Erhalt beim Export, Litematic-Ausgabe und Headless-Terrainprüfung |
| §9–11 Welt | Koordinaten, Kartenwahl in BlueMap-LOD 1–3, PRBM-Geometrie über lokalen Proxy, Cache, Gelände-/Planvergleich, Schnitte und Oberflächenprüfung | Privater Produktionszugang; kein Schluss auf unsichtbare Blöcke |
| §15–18 Betrieb | PWA, manuelle private Synchronisation, SQLite-Backup, Instanzreduktion | Docker auf isoliertem Host, HTTPS-/Proxy-Praxistest, Safari und reale Gesten, Speicherverbrauch und große dünn besetzte Pläne |

Optional: §14 ist nicht getestet. Keine Minecraft-Funktion aus einer statischen Prüfung ableiten.
# Rohmaterial-Schätzung

Die Teilmenge in `src/core/crafting.ts` wurde gegen die Crafting-Rezepte und Item-Tags des offiziellen Java-26.4.1-Serverarchivs geprüft.[1][2] Das Archiv ist kein App-Asset und wird weder versioniert noch beim Betrieb heruntergeladen. Die Daten stammen aus `data/minecraft/recipe/` und `data/minecraft/tags/item/` in der eingebetteten Server-JAR.[2]

Die Berechnung startet mit der Fehlmenge des gewählten Layers bzw. Bauwerks und Gebäudeteils. Sie addiert direkten Bedarf und Zutatenbedarf für jedes Item, bevor sie auf volle Rezeptdurchläufe rundet. Nicht ausgewertete Ziel-Items bleiben mit ihrer Menge sichtbar. Endzutaten sind Beschaffungspositionen, nicht zwingend unbearbeitete Rohstoffe. Es gibt keine Bilanz fremder Vorräte, Brennstoffe, alternativer Rezepte, Modrezepte oder Stonecutter- und Ofenrezepte. Bei generischen Zutaten wird ein definierter Vanilla-Vertreter verwendet (z. B. Oak Planks oder Coal). Die normalen Item-Listen, Stack-Zahlen, Packhaken und Exporte bleiben unverändert.

Prüfung mit lokal vorliegendem Mojang-Archiv, ohne Java zu starten:

```sh
python3 scripts/verify-crafting.py /pfad/zur/server-26.4.1.jar
```

## Sources

[1] https://piston-meta.mojang.com/v1/packages/9e644161ef390571bf01f72f722d6a428aedbbfd/26.4.1.json — Mojang: Minecraft Java Edition 26.4.1 – Versionsmanifest
[2] https://piston-data.mojang.com/v1/objects/20079a472e74225dc17f924ae69eb7710b372f58/server.jar — Mojang: Vanilla-Serverarchiv mit Vanilla-Rezeptdaten

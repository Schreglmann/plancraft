# Gemeinsame Projektbibliothek

Eine Installation hat genau eine Bibliothek. Plancraft kennt keine Benutzer, Rollen oder API-Schlüssel. **Pangolin schützt den gesamten öffentlichen Zugang**, für Browser mit seiner Anmeldung und für den Minecraft-Agent mit dessen vorhandenen Pangolin-Headern. Die App hinter dem Proxy darf bei aktiviertem Projekt-API weder aus LAN/Internet noch von nicht vertrauenswürdigen Diensten direkt erreichbar sein.

## Unraid / bestehende Installation

1. Das neue Image pullen. Den bestehenden `/data`-Mount und Compose-Projektnamen unbedingt beibehalten; `plancraft.sqlite` wird unverändert weiterverwendet.
2. In Pangolin die gesamte Ressource einschließlich `/api/projects` schützen; keine öffentlichen Ausnahmen. Den öffentlichen `Host` an Plancraft durchreichen. Backend-Port nur an Loopback (Vorlage) oder in einem isolierten Docker-Netz erreichbar machen. Erst nach dieser Prüfung im Plancraft-Container `PLANCRAFT_PRIVATE_PROXY=1` setzen und den Container mit der neuen Konfiguration erstellen. Ohne diese Einstellung läuft die UI im Container weiter, aber die Projekt-API bleibt deaktiviert. `PLANCRAFT_TERRAIN=1` bleibt unabhängig davon und kann unverändert aktiv bleiben.
3. Unangemeldet muss Pangolin den Zugriff verweigern. Angemeldet muss **Projekte** die gemeinsame Liste ohne weiteren Dialog zeigen. Der Minecraft-Agent nutzt ebenfalls nur noch Pangolins vorhandene Dienst-Anmeldung. Zum Prüfen genügt eine Projektliste; kein Testprojekt auf dem Live-Server anlegen.

Die alten Einstellungen `PLANCRAFT_KEY_FILE`, `PLANCRAFT_CREATE_KEY` und `PLANCRAFT_TRUST_PANGOLIN` sind wirkungslos. Eine alte Schlüsseldatei im Volume wird nicht verwendet und nicht automatisch gelöscht. Die Compose-Vorlagen binden den HTTP-Port nur an `127.0.0.1`. Wenn Pangolin als separater Container anbindet, statt eines offenen LAN-Ports ein dediziertes Docker-Netz verwenden.

Das [Docker-Image](https://github.com/Schreglmann/plancraft/actions/workflows/container.yml) wird für `linux/amd64` auf `main` geprüft und unter `ghcr.io/schreglmann/plancraft:main` sowie `:sha-<vollständiger Commit-SHA>` veröffentlicht. Für ein privates Registry-Paket ggf. vorab `docker login ghcr.io` mit Paket-Leseberechtigung verwenden; die Registry-Anmeldung gehört nicht zu Plancraft. `compose.unraid.yaml` nutzt das vorgebaute Image, `compose.yaml` baut aus Quellen. Beide halten Projekte ohne die ausdrückliche Einstellung standardmäßig deaktiviert.

## Lokaler Start

Node 24 oder neuer, `npm ci` und `npm run build`. Dann `PLANCRAFT_DB=/privater/pfad/plancraft.sqlite npm start` ausführen. Standard: `127.0.0.1:8080`, optional `PLANCRAFT_PORT`. Die Datenbank nicht ins Webroot legen. Bei rein statischer Auslieferung bleiben Entwürfe im Browser; dort gibt es keine Serverbibliothek.

## Browser und API

- Pro gemeinsamem Projekt gilt genau ein Stand auf dem Server. Pläne, Weltursprung, Baufortschritt und Packmarken synchronisieren automatisch. Der Browser speichert einen Offline-Cache und ausstehende Änderungen, keine zweite Bibliothek. Beim Online-Start und beim Öffnen eines gemeinsamen Projekts wird der Serverstand geprüft. Auch ungeöffnete Altentwürfe werden mit ihrer Projekt-ID nachgereicht. Die unveränderte Beispielhütte, lokale Ansichten, Terrain-Kacheln und Geräteeinstellungen bleiben lokal.
- Gibt es abweichende Änderungen, lässt sich der Konflikt unter **Projekte** lösen: **Serverstand übernehmen** verwirft die nicht übertragenen Änderungen dieses Geräts; **Meine Änderungen als Projektstand speichern** ersetzt den Inhalt unter derselben Projekt-ID für alle Geräte. Es wird nicht automatisch zusammengeführt. Ändert sich einer der Stände während der Entscheidung erneut, muss die Wahl wiederholt werden. Ein neuer ETag bei unverändertem Inhalt erfordert keine Wahl.
- `GET /api/projects` liefert ID, Name und Revision. `POST` mit `Content-Type: application/json` und Plancraft-v1-JSON legt ein neues Projekt an (201). Der optionale Header `X-Plancraft-Project-Id` erlaubt ein idempotentes Anlegen mit stabiler UUID; bei abweichendem Projekt unter derselben UUID kommt 409.
- `GET /api/projects/:id` liefert das Projekt inkl. Baufortschritt und ETag. `PUT` verlangt den zuletzt **geladenen** ETag als `If-Match` (428 ohne Tag, 412 bei Konflikt), auch bei einer ausdrücklichen Konfliktentscheidung. Fehlgeschlagene Übertragungen lassen ausstehende Änderungen erhalten. Browser-Schreibanfragen von fremden Origins werden abgelehnt; das ist kein Benutzer- oder Berechtigungssystem.
- Proxy: HTTPS, öffentlicher `Host`, `ETag` und `If-Match` durchreichen, API nicht cachen, Body-Limit 32 MiB. SQLite WAL benötigt lokalen Speicher und Schreibrechte im Datenverzeichnis.

## Backup und Wiederherstellung

Mit gesetztem `PLANCRAFT_DB` `npm start -- backup /privater/pfad/sicherung-neu.sqlite` verwenden. SQLite erzeugt auch im laufenden Betrieb einen konsistenten Stand. Das Ziel muss neu sein; nur bei Exitcode 0 übernehmen. Nicht einfach eine aktive WAL-Datenbank kopieren. Optional mit `sqlite3 /privater/pfad/sicherung-neu.sqlite 'PRAGMA integrity_check;'` prüfen (erwartet `ok`). SQLite-Dateien und Backups sind nicht verschlüsselt.

Für Restore den Server stoppen, die Sicherung in ein neues leeres Datenverzeichnis kopieren, Dateirechte auf den Dienst beschränken und `PLANCRAFT_DB` auf diese Kopie setzen. Niemals mit alten `-shm`- oder `-wal`-Dateien mischen. Neu starten und Projektliste prüfen, bevor alte Daten ersetzt werden.

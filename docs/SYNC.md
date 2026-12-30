# Privater Projektserver · Entwicklung

Optional. Die Web-App ohne diesen Server bleibt lokal nutzbar. Separater Origin, privat hinter HTTPS betreiben. **Nicht öffentlich freigeben.** Eine Installation hat eine gemeinsame Bibliothek: Wer über Pangolin für diese Ressource zugelassen ist oder einen optionalen API-Schlüssel besitzt, kann alle Serverprojekte lesen und aktualisieren. Kein Mandantenschutz, keine automatische Zusammenführung. Die App-Dateien selbst sind nicht geheim; den gesamten Origin per Reverse Proxy abschirmen. Keine Zugangsdaten, Authorization-Header oder Projektinhalte protokollieren. SQLite-Daten und Backups sind nicht verschlüsselt.

## Lokaler Start

Node 24 LTS oder neuer, `npm ci` und `npm run build`. Eigene lesegeschützte Schlüsseldatei außerhalb des Webroots bereitstellen (32 kryptografisch zufällige Bytes als 64 kleine Hex-Zeichen, z. B. aus einem Passwortmanager, keine Passphrase). Separates privates Verzeichnis auf lokalem Datenträger, nicht in `public/`, `dist/` oder Git. Pfade anpassen:

```sh
export PLANCRAFT_KEY_FILE=/privater/pfad/sync.key
export PLANCRAFT_DB=/privater/pfad/daten/plancraft.sqlite
npm start
```

Standard: `http://127.0.0.1:8080/`, `PLANCRAFT_PORT` optional. `PLANCRAFT_CONTAINER=1` bindet an alle Interfaces **nur für abgeschottete Container**, nicht auf dem Host setzen. `PLANCRAFT_TERRAIN=1` aktiviert den separaten, ansonsten abgeschalteten BlueMap-Leseadapter; er erfordert keinen Sync-Schlüssel und gehört nur hinter den geschützten Proxy. Reverse Proxy: Root-Pfad, unveränderte Assets, HTTPS, `Authorization`, `ETag` und `If-Match` durchreichen, API nicht cachen, Body-Limit 32 MiB. SQLite WAL benötigt lokalen Speicher und Schreibrechte im Datenverzeichnis. Schlüsselwechsel: Datei ersetzen und Server neu starten.

## Automatischer Browser-Abgleich hinter Pangolin

1. Plancraft als **geschützte Pangolin-Ressource** betreiben. Der HTTP-Port des Backends darf weder direkt aus dem LAN noch aus dem Internet oder von nicht vertrauenswürdigen Diensten erreichbar sein. Keine öffentliche Route und keine Ausnahme von der Pangolin-Anmeldung für `/api/projects` einrichten.
2. Der vorgeschaltete Authentifizierungsproxy muss eingehende `Remote-User`-Header entfernen und diesen Header ausschließlich aus der authentifizierten Pangolin-Identität neu setzen. Den öffentlichen `Host` erhalten. Erst nach geprüfter Header-Bereinigung und Netzgrenze im Container `PLANCRAFT_TRUST_PANGOLIN=1` setzen. Ohne diese Variable wird Header-Authentifizierung abgelehnt.
3. Nach dem Update im angemeldeten Browser prüfen, dass dieselbe Projektliste ohne Einrichtung geöffnet wird. Ohne Anmeldung darf `/api/projects` selbst mit einem mitgeschickten `Remote-User`-Header keine Projektdaten liefern. Falls das nicht gewährleistet ist, Option deaktiviert lassen.

`PLANCRAFT_KEY_FILE` kann in diesem Modus leer bleiben, wenn keine API-Clients mit Bearer-Zugang benötigt werden. Für den bestehenden Minecraft Agent den bisherigen ausschließlich serverseitigen Schlüssel unverändert belassen. Keine Schlüsselwerte an Browser weiterreichen.

## API

Browser senden Same-Origin-Cookies und `X-Plancraft: projects`; automatisierter Zugriff kann weiterhin einen serverseitig konfigurierten `Authorization: Bearer <Schlüssel>` nutzen. `GET /api/projects` liefert ID, Name und Revision. `POST /api/projects` mit `Content-Type: application/json` und Plancraft-v1-JSON legt ein neues Projekt an (201). `GET /api/projects/:id` liefert das Projekt inkl. Baufortschritt und den ETag `"<Revision>"`. Für `PUT` dieselbe URL mit dem zuletzt **geladenen** ETag im `If-Match`-Header verwenden, niemals den Listenstand blind übernehmen. Fehlende Vorbedingung: 428; Konflikt: 412. Beide Schreiboperationen liefern `{id,revision}`. Nur der letzte Stand je ID wird gespeichert. Keine Terrain-Tiles, aber **Weltursprung und Import-Metadaten** können Teil der Projektdatei sein.

Der Browser kann beim Anlegen optional `X-Plancraft-Project-Id` mit einer kanonischen UUID mitsenden. Eine Wiederholung mit derselben ID und identischem Projekt liefert die bestehende Revision; abweichender Inhalt ergibt 409, ohne das Projekt zu ändern.

## Backup und Wiederherstellung

Mit gesetztem `PLANCRAFT_DB` (kein API-Schlüssel nötig) `npm start -- backup /privater/pfad/sicherung-neu.sqlite` ausführen. Die SQLite-Backup-API erzeugt auch im laufenden Betrieb einen konsistenten Stand. Das Ziel muss neu sein; nur bei Exitcode 0 übernehmen. Nicht einfach eine aktive WAL-Datenbank kopieren. Optional mit `sqlite3 /privater/pfad/sicherung-neu.sqlite 'PRAGMA integrity_check;'` prüfen (erwartet `ok`). Geschützt und getrennt vom Schlüssel sichern. Browserentwürfe zusätzlich als JSON exportieren.

Restore: Server stoppen, Sicherung in ein **neues leeres** Datenverzeichnis kopieren, Dateirechte auf den Dienst beschränken, `PLANCRAFT_DB` auf diese Kopie setzen. Niemals mit alten `-shm`/`-wal`-Dateien mischen. Neu starten, Liste und Projektinhalte prüfen, alte lokale Bearbeitungen erst nach Abgleich neu hochladen. Original und Sicherung unverändert behalten.

## Zwischen zwei Geräten

1. In jedem Browser dieselbe private Plancraft-Adresse über Pangolin öffnen. Es gibt keinen Schalter und keinen Schlüssel in der Web-App; bestehende Browser-Schlüssel werden beim Start entfernt. Offline bleibt Plancraft lokal nutzbar.
2. Eigene Pläne, Weltursprung, Baufortschritt und Packmarken synchronisieren automatisch. Auch ungeöffnete Altentwürfe und ausstehende Änderungen werden mit ihrer Projekt-ID nachgereicht. Die unveränderte Beispielhütte, lokale Ansichten, Terrain-Kacheln und Geräteeinstellungen bleiben lokal.
3. Bei einem Konflikt bleibt der eigene Entwurf erhalten und überschreibt keinen neueren Serverstand. Die App führt unterschiedliche Bearbeitungen nicht automatisch zusammen.

## Vorgebautes Image für Unraid

Der [Workflow Docker image](https://github.com/Schreglmann/plancraft/actions/workflows/container.yml) baut für `linux/amd64` auf `main`. Er prüft App, Service Worker, Sync-Anmeldung und die SQLite-Daten nach Neuerstellung des Containers. Erst dann überträgt er das getestete Image zu GHCR unter `ghcr.io/schreglmann/plancraft:main` und `:sha-<vollständiger Commit-SHA>` und prüft beide Registry-Digests. Der feste Digest im Workflow-Ergebnis eignet sich für reproduzierbare Installationen und Rollback.

1. Am Unraid-Host einmalig `docker login ghcr.io -u DEIN_GITHUB_NAME` ausführen. Beim Passwort-Prompt einen [klassischen GitHub-PAT mit `read:packages`](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry#authenticating-to-the-container-registry) verwenden. Der Account braucht Lesezugriff auf das private Paket. Nicht im Compose-File oder in der Shell-History ablegen. Der PAT dient nur zum Pull und ist nicht der Plancraft-Sync-Schlüssel.
2. `compose.unraid.yaml` im Stack als `compose.yaml` ablegen, dann „Pull“ und „Up“ ausführen (CLI: `docker compose pull && docker compose up -d`). Keine `.env`, kein Dockerfile und keine Schlüsseldatei auf dem Host nötig. Beim ersten Start erzeugt diese Compose-Variante `/data/sync.key` im Datenvolume für optionale API-Clients (z. B. Minecraft Agent). Der Browser liest oder benötigt ihn nicht.
3. Standard ist `127.0.0.1:8080` am Unraid-Host; für andere Geräte den privaten HTTPS-Zugang wie oben einrichten. Kein öffentliches Port-Mapping. Für einen festen Stand kann `image:` auf `ghcr.io/schreglmann/plancraft@sha256:…` geändert werden. Vor Image-Updates eine konsistente SQLite-Sicherung erstellen.

Bestehender Stack: Gleichen Compose-Projektnamen verwenden, damit das Datenvolume erhalten bleibt. Wer bereits einen manuellen Sync-Key verwendet und ihn behalten möchte, nutzt weiter die bisherige Compose-Datei mit ihrem schreibgeschützten Secret-Mount. Die neue Datei verwendet sonst ihren eigenen Key im Volume, nicht den alten Host-Key. Die getrennte Schlüsseldatei schützt nicht vor Personen mit Zugriff auf das Datenvolume; Backups und Volume entsprechend behandeln.

## Compose aus dem Quellcode für einen privaten Testhost

Noch nicht im Docker-Daemon erprobt. Keine automatische Installation, Veröffentlichung oder Änderung an Unraid. Vor einem realen Einsatz zunächst in einer getrennten Testumgebung mit leerem Volume und Testdaten prüfen.

1. Docker mit aktuellem Compose verwenden. `PLANCRAFT_KEY_FILE` auf einen **absoluten Hostpfad** setzen, nicht auf den Schlüsselwert. Compose bindet die Datei schreibgeschützt ein. Der Containerbenutzer `node` (UID 1000) braucht Leserecht, beispielsweise Eigentümer 1000 und Modus 0600. Keine Secrets in Buildkontext oder Git legen.
2. `docker compose config -q`, dann auf dem freigegebenen Testhost `docker compose up -d --build` und `docker compose ps`. Das mehrstufige Image enthält Build-Ausgaben und Node 24, keine Node-Module. `PLANCRAFT_HOST_PORT` ändert den Standard 8080. Bindung nur `127.0.0.1`; der Healthcheck prüft `/sw.js`, nicht die Anmeldung. App unter `http://127.0.0.1:8080/` testen. Kein direkter LAN-Zugriff. Ein späterer Proxy in einem anderen Container braucht ein separat abgestimmtes gemeinsames Netzwerk, nicht dessen eigenes localhost.
3. Ein Testprojekt übertragen, `docker compose restart plancraft` ausführen und die Serverkopie erneut öffnen. SQLite liegt im benannten Volume `plancraft_data` unter `/data` (normalerweise mit Compose-Projektpräfix). Für Unraid die Datenhaltung und Sicherung vorab klären. `docker compose down` erhält das Volume; **nicht** mit Volume-Löschung aufrufen.
4. Snapshot im Container: `docker compose exec -T plancraft node server-dist/start.js backup /data/sicherung-01.sqlite`, anschließend `docker compose cp plancraft:/data/sicherung-01.sqlite ./private/sicherung-01.sqlite` in ein vorher angelegtes privates Verzeichnis mit neuem Ziel. Sicherung auf getrenntes Medium übernehmen und wie oben prüfen. Für den Restore zuerst mit einer Kopie auf dem Loopback-Server testen. Im Container nur ein frisches Volume mit der wiederhergestellten `plancraft.sqlite` und Schreibrechten für UID 1000 verwenden; bisheriges Volume als Rückweg behalten.

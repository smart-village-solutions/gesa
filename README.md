# GESA – Gesundheits- und Sozialatlas Havelland

Verzeichnis von Gesundheits-, Pflege- und Sozialangeboten im Landkreis Havelland.
Besucher finden Angebote über Kategorien, Suche und Karte; Anbieter können Angebote
einreichen und ändern, die Redaktion gibt jede Änderung im Adminbereich frei.

* **Frontend:** React 18, Vite, Tailwind CSS, MUI (`react/`)
* **Backend:** FastAPI, SQLAlchemy, Alembic (`fastapi/`)
* **Datenbank:** PostgreSQL 17
* **Webanalyse:** Matomo (selbst gehostet)
* **Betrieb:** Docker Compose

## Einrichtung

```bash
cp .env.example .env        # Werte eintragen, insbesondere alle Passwörter und JWT_SECRET_KEY
docker compose up -d        # Entwicklung: Vite-Dev-Server mit Hot Reload auf Port 5173
```

Das Backend spielt beim Start alle Datenbankmigrationen ein (`fastapi/app/prestart.sh`).
Danach ein erstes Admin-Konto anlegen (das Passwort wird abgefragt):

```bash
docker compose exec fastapi python create_admin.py admin@example.org "Vorname Nachname"
```

Der Adminbereich liegt unter `/admin`.

Für eine Entwicklungs- oder Testinstallation legt `seed_data.py` den Kategorienbaum
des Landkreises und zwei erfundene Beispielangebote an. Auf einer Datenbank, die schon
Kategorien oder Angebote enthält, bricht es ab (`--reset` löscht vorher alles außer den
Benutzerkonten, nie auf dem Produktivsystem verwenden):

```bash
docker compose exec fastapi python seed_data.py
```

## Produktion

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml build
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Im Produktionsmodus liefert nginx im `react`-Container das gebaute Frontend aus und
leitet `/api/` an das Backend und `/matomo/` an Matomo weiter (`react/nginx.conf`).
Ein Reverse Proxy auf dem Host (z.B. nginx mit certbot) terminiert TLS und leitet
**alles** an `REACT_PORT` weiter, ohne eigene Regel für `/matomo/`. Er muss den
ursprünglichen Host und das Schema mitgeben, sonst erzeugt Matomo falsche Links:

```nginx
location / {
    proxy_pass http://127.0.0.1:5173;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    client_max_body_size 2G;
}
```

`deploy.sh` holt den aktuellen Stand per `git pull` und baut neu.

### Firewall

Von außen sollten nur SSH (22) und HTTP/HTTPS (80/443) für den Reverse Proxy
erreichbar sein, z.B. mit `ufw`:

```bash
ufw default deny incoming
ufw allow 22/tcp
ufw allow 80,443/tcp
ufw enable
```

**Wichtig:** Docker trägt veröffentlichte Ports selbst in iptables ein, an `ufw` und
anderen Host-Firewalls vorbei. Ein Port, den Docker auf allen Adressen veröffentlicht,
ist also trotz `ufw deny` von außen erreichbar. Geschützt wird deshalb über die Adresse,
an die ein Port gebunden ist:

* Backend, Matomo und Datenbanken sind fest auf `127.0.0.1` gebunden.
* Die Seite (`REACT_PORT`) hört standardmäßig auf allen Adressen, damit ein
  Entwicklungsserver erreichbar ist. In Produktion in `.env` `REACT_BIND=127.0.0.1`
  setzen, dann erreicht sie nur noch der Reverse Proxy und nicht unverschlüsselt von
  außen.

Prüfen, was tatsächlich offen ist (nur 22, 80, 443 sollten auf `0.0.0.0` bzw. `*` stehen):

```bash
ss -tlnp
```

Optional in `.env`: `WEB_CONCURRENCY` (Anzahl der Backend-Prozesse, Standard 1).

### Matomo

Matomo läuft unter `https://<domain>/matomo/`. Damit Links, Stylesheets und die
Weiterleitung nach dem Login dort bleiben, setzt `matomo/common.config.ini.php`
(`proxy_uri_header` und die Proxy-Header) die nötigen Einstellungen. Die Datei wird in
den Container eingebunden und gilt für jede Installation; Matomos eigene
`config.ini.php` liegt im Volume `matomodata`.

Im Adminbereich führt der Menüpunkt „Webanalyse (Matomo)“ dorthin. Matomo hat eigene
Benutzerkonten, unabhängig von den GESA-Admins.

Bei einer neuen Installation zeigt Matomo beim ersten Aufruf von `/matomo/` den
Installationsassistenten. Die Datenbankangaben sind aus `.env` vorausgefüllt.

Matomo akzeptiert nur die Adressen, unter denen es eingerichtet wurde. Wird es unter
einer anderen Adresse aufgerufen (z.B. einer Testdomain vor dem Umzug), erscheint eine
Warnung „Matomo has been configured to run at this address“ und die Anmeldung schlägt
fehl. Dann die Adresse in `config.ini.php` ergänzen, mit Port, falls einer in der
Adresse steht:

```bash
docker compose exec matomo sh -c 'sed -i "/^\[General\]/a trusted_hosts[] = \"test.example.org\"" config/config.ini.php'
```

Das Tracking-Snippet steht in `react/index.html` (Tracker-URL und `setSiteId`). Es zeigt
fest auf die Produktivdomain; wer die Domain wechselt, passt es dort an. Auch lokale
Entwicklungsinstanzen melden ihre Seitenaufrufe dorthin.

## Umzug auf einen neuen Server

1. Auf dem alten Server sichern:

   ```bash
   docker compose exec -T db pg_dump -U gesa -d gesa_db > gesa.sql
   docker compose exec -T matomo-db sh -c 'mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" --single-transaction "$MYSQL_DATABASE"' > matomo.sql
   docker compose cp matomo:/var/www/html/config/config.ini.php matomo-config.ini.php
   ```

2. Auf dem neuen Server `.env` aus `.env.example` anlegen (neue Passwörter, neuer
   `JWT_SECRET_KEY`), dann nur die Datenbanken starten und einspielen:

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d db matomo-db
   docker compose exec -T db psql -U gesa -d gesa_db < gesa.sql
   docker compose exec -T matomo-db sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' < matomo.sql
   ```

3. Alles starten. Das Backend spielt dabei fehlende Migrationen ein. Danach die alte
   Matomo-Konfiguration übernehmen und unter `[database]` das neue `MYSQL_PASSWORD`
   eintragen (sonst startet Matomo den Installationsassistenten). Läuft der neue Server
   zunächst unter einer anderen Adresse, diese unter `trusted_hosts[]` ergänzen (siehe
   Matomo):

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
   docker compose cp matomo-config.ini.php matomo:/var/www/html/config/config.ini.php
   docker compose exec matomo chown www-data:www-data /var/www/html/config/config.ini.php
   ```

Bestehende Passwörter der Admin-Konten funktionieren weiter. Wegen des neuen
`JWT_SECRET_KEY` müssen sich alle einmal neu anmelden.

## Datenbank

### Migrationen

Schemaänderungen in `fastapi/app/models.py` vornehmen, dann:

```bash
./generate_migration.sh
```

### Backup

```bash
docker compose exec -T db pg_dump -U gesa -d gesa_db > backup_$(date +%F_%H-%M-%S).sql
```

### Wiederherstellen

In eine leere Datenbank, z.B. nach einem Umzug oder einem Postgres-Versionswechsel:

```bash
docker compose up -d db
docker compose exec -T db psql -U gesa -d gesa_db < backup.sql
docker compose up -d
```

Postgres kann das Datenverzeichnis einer anderen Hauptversion nicht öffnen. Deshalb
trägt das Volume die Versionsnummer (`pgdata17`): bei einem Versionswechsel mit der
alten Version sichern, Volume-Namen und Image anheben, in die neue Version einspielen.

## Abhängigkeiten aktualisieren

* **Backend:** direkte Abhängigkeiten stehen in `fastapi/requirements.in`, die exakt
  gepinnten Versionen in `fastapi/requirements.txt`. Neu erzeugen:

  ```bash
  docker run --rm -v "$PWD/fastapi:/w" -w /w python:3.13-slim \
    sh -c 'pip install -q -r requirements.in && pip freeze' > /tmp/freeze.txt
  ```

  und den Inhalt (unterhalb des Kommentarkopfs) nach `requirements.txt` übernehmen.
* **Frontend:** `cd react && npm outdated`, `npm audit`.

## Container-Namen und Ports

Die Services haben bewusst **keine festen `container_name`-Einträge**. Docker Compose
benennt sie automatisch `gesa-<service>-1` (z.B. `gesa-fastapi-1`). So kollidiert der
Stack nicht mit anderen Projekten auf demselben Host, die ebenfalls Container namens
`fastapi`, `react` oder `db` betreiben.

Die Service-Namen (`fastapi`, `db`, `react`, ...) bleiben unverändert. Alles, was darauf
aufbaut, funktioniert weiter: `POSTGRES_HOST=db`, der Vite-Proxy auf
`http://fastapi:3001` und alle `docker compose`-Befehle.

Statt `docker exec fastapi ...` also `docker compose exec fastapi ...` benutzen
(analog `docker compose logs -f fastapi`).

### Ports auf einem geteilten Entwicklungsserver

Die veröffentlichten Ports lassen sich per Umgebungsvariable überschreiben; ohne Angabe
gelten exakt die bisherigen Werte, Produktion bleibt also unverändert:

| Variable | Standard |
| --- | --- |
| `REACT_PORT` | 5173 |
| `REACT_BIND` | 0.0.0.0 (Produktion: 127.0.0.1) |
| `FASTAPI_PORT` | 3001 |
| `DB_PORT` | 5432 |
| `MATOMO_DB_PORT` | 3306 |
| `MATOMO_PORT` | 8080 |

Belegt ein anderes Projekt auf dem Server bereits einen Port, den Wert in `.env`
oder in der Shell setzen:

```bash
export FASTAPI_PORT=3011
docker compose up -d
```

Backend, Matomo und Datenbanken (`FASTAPI_PORT`, `MATOMO_PORT`, `DB_PORT`,
`MATOMO_DB_PORT`) sind nur auf `127.0.0.1` veröffentlicht, also für Backups, Skripte und
die API-Doku (`/docs`) auf dem Server selbst erreichbar, nicht von außen. Von außen
erreichbar ist nur `REACT_PORT` (in Produktion ebenfalls `127.0.0.1`, siehe Firewall); dort
leitet nginx `/api/` und `/matomo/` intern weiter.

## Automatische Datenprüfung

Prüft die hinterlegten Quellen der Angebote und meldet Abweichungen zur manuellen
Freigabe. **Es werden niemals Angebote automatisch verändert.**

### Ablauf

1. **Stufe 0. Linkprüfung (kostenlos).** Ruft jede hinterlegte Quelle ab, erkennt
   tote Links und Weiterleitungen und speichert einen Hash des Seitentextes.
   Unveränderte Seiten werden bei der nächsten Prüfung übersprungen und kosten nichts.
2. **Stufe 1. Inhaltlicher Abgleich (kostenpflichtig).** Nur für Seiten, deren Inhalt
   sich geändert hat. Das Modell vergleicht den Datensatz Feld für Feld mit dem
   Seitentext und meldet ausschließlich belegte Widersprüche, ein fehlendes Feld auf
   der Seite ist nie ein Fehler.

Eine eigenständige Websuche gibt es bewusst nicht. Das Modell sieht ausschließlich
Text, der von den hinterlegten Quellen des Angebots abgerufen wurde, damit zu jeder
Meldung ein Zitat und eine nachprüfbare URL gehört. Die Frage „ist das dieselbe
Einrichtung an einem anderen Ort?" bleibt beim Menschen.

Meldungen landen in `app_field_flag`. Erst wenn ein Mensch sie übernimmt, entsteht ein
`app_edit`-Eintrag, der weiterhin über „Änderungen Prüfen" freigegeben werden muss.

### Bedienung

* `/admin/datenpruefung`. Prüfläufe anlegen, starten, stoppen; Guthaben und Kosten
* `/admin/meldungen`. Meldungen prüfen, übernehmen oder verwerfen
* Quellen je Angebot: unten auf der Seite „Angebot bearbeiten"

### Worker starten

```bash
docker compose up -d check-worker
docker compose logs -f check-worker
```

### Konfiguration (.env)

```bash
OPENROUTER_API_KEY=sk-or-...          # erforderlich für Stufe 1
# OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
# CHECKER_USER_AGENT="GESA-Datenpruefung/1.0 (+https://www.gesa-havelland.de; info@gesa-havelland.de)"
# CHECKER_PER_DOMAIN_DELAY=2.0        # Sekunden zwischen zwei Abrufen derselben Domain
# CHECKER_FETCH_TIMEOUT=20
# CHECKER_RESPECT_ROBOTS=true
# CHECK_WORKER_POLL=10
```

Modellwahl, Preise für die Schätzung, Monatsbudget und Mindest-Konfidenz liegen in der
Tabelle `app_ai_setting` und sind unter „Einstellungen" im Adminbereich änderbar, ein
Modellwechsel braucht kein Deployment.

### Kostensteuerung

* Vor dem Start wird das OpenRouter-Guthaben geprüft (`GET /api/v1/key`).
* Jeder Lauf hat eine Kostenobergrenze; danach pausiert er (`paused_budget`).
* HTTP 402 (Guthaben leer) pausiert den Lauf (`paused_no_credit`), HTTP 429 wird
  mit Backoff wiederholt.
* Zusätzlich greift ein Monatsbudget über alle Läufe hinweg.
* In allen Pausenfällen bleibt die Warteschlange erhalten. Fortsetzen zahlt nie doppelt.
* Abgerechnet wird der von OpenRouter gemeldete Betrag (`usage.cost`), nicht die Schätzung.

# Budget

Private Budget-App (PWA) fürs iPhone. Kein Login, kein Server: Alle Daten liegen nur auf dem Gerät (IndexedDB).
Online liegen nur die Programmdateien.

## Veröffentlichen (einmalig)

1. Auf github.com das Repository öffnen → **Settings** → links **Pages**.
2. Unter **Build and deployment** bei **Source** die Option **GitHub Actions** wählen.
3. Den Stand in den Zweig `main` übernehmen. Danach baut GitHub die App automatisch
   (Reiter **Actions**, Workflow „Veröffentlichen“, dauert etwa eine Minute).
4. Die Adresse steht danach unter **Settings → Pages**, z. B. `https://<name>.github.io/budget-app/`.

Jede spätere Änderung auf `main` wird automatisch neu veröffentlicht. Die App zeigt dann
„Neue Version verfügbar“. Deine Daten bleiben dabei erhalten.

## Aufs iPhone holen

1. Die Adresse in **Safari** öffnen (nicht in Chrome, nur Safari kann das).
2. Unten auf **Teilen** tippen (Quadrat mit Pfeil nach oben).
3. **Zum Home-Bildschirm** wählen, Name „Budget“ lassen, **Hinzufügen**.
4. Ab jetzt die App immer über das Symbol auf dem Homescreen starten. Sie läuft im Vollbild und auch im Flugmodus.

Wichtig: Die Daten der Homescreen-App sind getrennt von denen in Safari. Deshalb die App nur über das Symbol nutzen.

## Datensicherung

Töpfe-Symbol unten rechts → Reiter **Daten** → **Backup erstellen** → z. B. „In Dateien sichern“ → iCloud Drive.
Wiederherstellen über **Backup wiederherstellen**. Die App fragt vor dem Überschreiben nach.

## Für Entwickler

```bash
npm install      # einmalig: Werkzeuge installieren
npm run dev      # App lokal zum Ausprobieren starten
npm test         # automatische Tests (Rechenlogik, Spracherkennung, Backup)
npm run build    # fertige App in den Ordner dist/ bauen
```

- `src/logic/`: Rechenlogik (Übertrag, Rest, Rückbuchung), Monatsabschluss, Spracherkennung, Backup/CSV
- `src/db.js`: Datenspeicher auf dem Gerät und Startdaten
- `src/views/`: die Bildschirme der App
- `src/styles/`: Design und lokal eingebundene Schriften (Inter, Instrument Serif; SIL Open Font License)
- `sw-template.js`: Offline-Speicher (Service Worker), wird beim Bauen befüllt
- `.github/workflows/deploy.yml`: automatische Veröffentlichung auf GitHub Pages
- `tests/`: automatische Tests

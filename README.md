# Budget

Private Budget-App (PWA) fürs iPhone. Kein Login, kein Server: alle Daten liegen nur auf dem Gerät (IndexedDB).
Online liegen nur die Programmdateien.

## Befehle

```bash
npm install      # einmalig: Werkzeuge installieren
npm run dev      # App lokal zum Ausprobieren starten
npm test         # automatische Tests der Rechenlogik
npm run build    # fertige App in den Ordner dist/ bauen
```

## Aufbau

- `src/logic/` – Rechenlogik (Übertrag, Rest, Rückbuchung), Beträge in Cent, Monate
- `src/db.js` – Datenspeicher auf dem Gerät und Startdaten
- `src/views/` – die Bildschirme der App
- `src/styles/` – Design und lokal eingebundene Schriften (Inter, Instrument Serif; SIL Open Font License)
- `sw-template.js` – Offline-Speicher (Service Worker), wird beim Bauen befüllt
- `tests/` – automatische Tests

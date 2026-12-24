# Klarsee (Testversion)

Ein ruhiger Begleiter für Menschen, die ihre ersten ETFs oder Aktien haben. Die Seite erklärt kurz, was passiert ist. Sie läuft ohne Bauschritt direkt aus diesem Ordner: https://ianoptimal007.github.io/klarsee/

## Regeln

- Nur erklären, nie empfehlen oder bewerten.
- Ein Text je Anlage, für alle gleich.
- Die Auswahl bleibt im Browser (`localStorage`, Schlüssel `klarsee-auswahl`). Kein Konto, keine Beträge.
- Jede Zahl braucht eine amtliche oder zwei andere Quellen. Lieber kein Text als ein falscher.

## Dateien

| Datei | Wofür |
| --- | --- |
| `anlagen.json` | Die 20 Anlagen, ihre Texte, Quellen und Belege je Zahl. Ohne `text` steht dort „kommt bald“. |
| `app.js`, `app.css`, `index.html` | Die Seite. Ab 900 Pixel Breite liegt das Blatt rechts neben dem See. |
| `bilder/` | Platzhalter für den See, gemalt von `werkzeug/see.py` |
| `werkzeug/pruefen.py` | Vor jedem Veröffentlichen ausführen: `python3 werkzeug/pruefen.py` |

Nach Änderungen an `app.js` oder `app.css` die Nummer hinter `?v=` in `index.html` erhöhen.

Schriften: Inter und Newsreader, beide unter der SIL Open Font License (`schrift/`).

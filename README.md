# Tal-App (Arbeitsname)

**Das ist die Tal-App für alle, nicht die App meiner Mutter, die liegt in mein-depot.** Es sind zwei getrennte Apps. Hier geht es nur um die Tal-App.

Ein ruhiger Begleiter für Menschen, die gerade anfangen, Geld anzulegen. Man wählt aus, welche Anlagen man hat, und bekommt kurz erklärt, was passiert ist. Testversion, für Suchmaschinen gesperrt. Läuft unter https://ianoptimal007.github.io/tal-app/ und wird aus diesem Ordner gebaut, ohne weiteren Schritt.

## Feste Regeln

- Nur erklären, nie empfehlen, auch nicht zwischen den Zeilen. Kein Kaufen, Halten oder Verkaufen, keine Kursziele.
- Pro Anlage ein Text für alle. Gefragt wird nur, welche Anlagen jemand hat. Keine Beträge, kein Konto.
- Jede Zahl braucht eine geprüfte Quelle. Lieber keine Nachricht als eine falsche.
- Nichts Persönliches. Der Ordner und die Seite sind öffentlich.
- Alles Gemerkte liegt nur im Browser, mit dem Vorsatz `talapp-`. Unter derselben Adresse laufen andere Seiten, deshalb nie den ganzen Speicher löschen.
- Es gibt keine Mitteilungen und keine automatische Aktualisierung.

## Herkunft

Die App ist eine eigenständige Kopie der Seite in mein-depot. Die wird von hier aus nie verändert. Neue Jahreszeiten entstehen dort und werden danach hierher kopiert, nicht doppelt gebaut.

## Inhalte (JSON, ohne Code änderbar)

| Datei | Wofür |
| --- | --- |
| `inhalt.json` | Nachrichten, Termine, Anlagen, Wissen, Tagebuch. `fuer` nennt die Anlagen, zu denen eine Nachricht oder ein Termin gehört. |
| `drin.json` | Was in den Anlagen steckt (der Wald mit 100 Bäumen). `teile` ergibt zusammen 100. |
| `jahre.json` | Börsenjahre seit 1970. Neues Jahr hinten anhängen. |
| `fakten.json` | Fakt des Tages |
| `tage.json` | Besondere Tage und die Sätze des Schneemanns |
| `landschaften.json` | Jahreszeiten, Bilder, Farben, Tippflächen |

Neue Anlage: Eintrag unter `anlagen` in `inhalt.json` (nach dem Alphabet), ihre `id` bei passenden Nachrichten und Terminen unter `fuer` ergänzen, auf Wunsch den Wald in `drin.json`.

Vor jedem Veröffentlichen: `python3 werkzeug/pruefen.py <alte inhalt.json>`

## Stimme

`stimme/` enthält jeden Absatz als Tonaufnahme, gesprochen von einer Computerstimme (Supertonic 3). `python3 werkzeug/stimme.py` spricht neue Texte ein und räumt alte weg. `werkzeug/fest.json` enthält die festen Überschriften der Seite. Fehlt auf einer Seite eine Aufnahme, liest das Gerät die ganze Seite selbst vor.

## Aufbau

- `app.js`, `app.css`: Seiten, Auswahl und Gestaltung. Ab 960 Pixel Breite gilt die Klasse `breit` (MacBook).
- `extra.js`: Wald, Jahre, Tagebuch, Vorlesen
- `winter.js` Schneefall und Rauch, `schneehaus.js` Schnee zum Anfassen, `leben.js` Fensterlicht, Briefkasten, Fuchs, Sternschnuppe, `himmel.js` Polarlicht, Vögel, Schlitten, `feuerwerk.js` Silvester
- `bilder/winter`: Handybilder 1000 x 1450. `bilder/winter/weit`: Panorama, 2,55 Handybilder breit. Das Handybild liegt darin deckungsgleich ab 0,8 Breiten von links.

## Vorschau

An die Adresse anhängen: `#bild-morgen-ruhig` (morgen, mittag, abend, nacht und ruhig, bewegt), `#tag-heiligabend`, `#tag-silvester`, `#willkommen`, `#fakt`, `#auswahl`

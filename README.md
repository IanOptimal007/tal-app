# Tal-App (Arbeitsname)

**Das ist die Tal-App für alle, nicht die App meiner Mutter, die liegt in mein-depot.** Es sind zwei getrennte Apps. Hier geht es nur um die Tal-App.

Eine Info-App für Menschen, die gerade anfangen, Geld anzulegen. Man wählt aus, welche Anlagen man hat, und bekommt ruhig und einfach erklärt, was bei genau diesen los ist. Kein Spiel, keine Lektionen, keine Belohnungen. Testversion, für Suchmaschinen gesperrt. Läuft unter https://ianoptimal007.github.io/tal-app/ und wird aus diesem Ordner gebaut, ohne weiteren Schritt.

## Feste Regeln

- Nur erklären, nie empfehlen, auch nicht zwischen den Zeilen. Kein Kaufen, Halten oder Verkaufen, keine Kursziele.
- Pro Anlage ein Text für alle. Gefragt wird nur, welche Anlagen jemand hat. Keine Beträge, kein Konto.
- Jede Zahl braucht eine geprüfte Quelle. Lieber keine Nachricht als eine falsche.
- Nie Wörter wie „günstig bewertet“ oder „Einstiegschance“, keine Urteile von Analysten, Ampeln, Ranglisten oder Bankprognosen.
- Keine Kurs- und Indextabellen, keine genauen Anteile der Firmen in ETFs. Die Rechte daran sind nicht geklärt.
- Es bleibt gut sichtbar, dass Texte und Stimme mit KI entstehen.
- Nichts Persönliches. Der Ordner und die Seite sind öffentlich.
- Alles Gemerkte liegt nur im Browser, mit dem Vorsatz `talapp-`. Unter derselben Adresse laufen andere Seiten, deshalb nie den ganzen Speicher löschen.
- Es gibt keine Mitteilungen und keine automatische Aktualisierung.

## Herkunft

Die App ist eine eigenständige Kopie der Seite in mein-depot. Die wird von hier aus nie verändert. Neue Jahreszeiten entstehen dort und werden danach hierher kopiert, nicht doppelt gebaut.

## Inhalte (JSON, ohne Code änderbar)

| Datei | Wofür |
| --- | --- |
| `inhalt.json` | Nachrichten, Termine, Anlagen, Wissen, Tagebuch |
| `firmen.json` | Welche bekannten Firmen in mehreren Anlagen stecken, nur Namen und keine Anteile |
| `fakten.json` | Fakt des Tages |
| `tage.json` | Besondere Tage und die Sätze des Schneemanns |
| `landschaften.json` | Jahreszeiten, Bilder, Farben, Tippflächen |

### Nachrichten

- `kurz` ist genau ein Satz. `passiert` und `bedeutet` kommen in der Länge „Normal“ dazu, `hintergrund`, `fest`, `offen` und `quellen` in „Genau“.
- `fuer` nennt je betroffener Anlage einen eigenen Satz: `"a-nvidia": "…"`. Man sieht nur die Sätze zu den eigenen Anlagen, jeder denselben Text.
- `gewicht`: 3 sehr wichtig, 2 wichtig, 1 Randnotiz. `neuAb` ist das Datum, ab dem eine Nachricht in dieser Ausgabe als neu gilt. Ist nichts Neues mit Gewicht 2 oder 3 dabei, steht oben „Heute nichts Wichtiges“.

### Anlagen und Termine

- `gruppe`: etf, gold oder aktie, darin nach dem Alphabet. `bei` ist der Name im Satz zur Lage („beim DAX“). `suche` enthält Wörter für das Suchfeld. `vielLos` nur bei wichtigen Nachrichten oder starken Schwankungen.
- Neue Anlage: Eintrag unter `anlagen`, dazu ein Satz bei passenden Nachrichten, die `id` bei Terminen und in `firmen.json`.
- Termine ohne festen Tag bekommen `ungefaehr` („Ende Januar“). `datum` dient dann nur zum Sortieren und Ausblenden.

Vor jedem Veröffentlichen: `python3 werkzeug/pruefen.py <alte inhalt.json>`

## Stimme

`stimme/` enthält jeden Absatz als Tonaufnahme, gesprochen von einer Computerstimme (Supertonic 3). `python3 werkzeug/stimme.py` spricht neue Texte ein und räumt alte weg. `werkzeug/fest.json` enthält die festen Überschriften der Seite. Fehlt auf einer Seite eine Aufnahme, liest das Gerät die ganze Seite selbst vor.

## Aufbau

- `app.js`, `app.css`: Seiten, Auswahl und Gestaltung. Ab 960 Pixel Breite gilt die Klasse `breit` (MacBook).
- `extra.js`: Firmen in mehreren Anlagen, Tagebuch, Vorlesen
- `winter.js` Schneefall und Rauch, `schneehaus.js` Schnee zum Anfassen, `leben.js` Fensterlicht, Briefkasten, Fuchs, Sternschnuppe, `himmel.js` Polarlicht, Vögel, Schlitten, `feuerwerk.js` Silvester
- `bilder/winter`: Handybilder 1000 x 1450. `bilder/winter/weit`: Panorama, 2,55 Handybilder breit. Das Handybild liegt darin deckungsgleich ab 0,8 Breiten von links.

## Vorschau

An die Adresse anhängen: `#bild-morgen-ruhig` (morgen, mittag, abend, nacht und ruhig, bewegt), `#tag-heiligabend`, `#tag-silvester`, `#willkommen`, `#fakt`, `#auswahl`

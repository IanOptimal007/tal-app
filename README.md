# Tal-App (Arbeitsname)

**Das ist die Tal-App für alle, nicht die App meiner Mutter, die liegt in mein-depot.** Es sind zwei getrennte Apps. Hier geht es nur um die Tal-App.

Eine Info-App für Menschen, die gerade anfangen, Geld anzulegen. Man wählt aus, welche Anlagen man hat, und bekommt ruhig und einfach erklärt, was bei genau diesen los ist. Kein Spiel, keine Lektionen, keine Belohnungen. Testversion, für Suchmaschinen gesperrt. Läuft unter https://ianoptimal007.github.io/tal-app/ und wird aus diesem Ordner gebaut, ohne weiteren Schritt.

## Feste Regeln

- Nur erklären, nie empfehlen, auch nicht zwischen den Zeilen. Kein Kaufen, Halten oder Verkaufen, keine Kursziele.
- Pro Anlage ein Text für alle. Gefragt wird nur, welche Anlagen jemand hat. Keine Beträge, kein Konto.
- Jede Zahl braucht eine geprüfte Quelle. Lieber keine Nachricht als eine falsche.
- Nie Wörter wie „günstig bewertet“ oder „Einstiegschance“, keine Kaufurteile von Analysten, keine Ranglisten. Erlaubt ist nur die Einstufung einer Nachricht je Anlage („Eher gut für“, siehe `wirkung`).
- Erlaubt sind belegte Angaben mit Quelle und Datum zu Firmenzahlen, Prognosen der Firma, Erwartungen des Marktes und zur Stimmung, damit man es selbst einschätzen kann. Zuversicht und Zweifel stehen immer nebeneinander.
- Keine Kurs- und Indextabellen, keine genauen Anteile der Firmen in ETFs. Die Rechte daran sind nicht geklärt.
- Dass Texte und Stimme mit KI entstehen und die App nichts empfiehlt, steht genau einmal: klein ganz unten bei „Wissen“, mit der Seite „So entstehen die Texte“ dahinter. Nirgends sonst wiederholen, auch nicht in Nachrichten, Terminen, Lagen oder im Wochenüberblick, also kein „Das ist nur eine Einschätzung“ oder „kein Rat zum Kaufen“. Dafür bleiben die Texte selbst vorsichtig („könnte“, „spricht eher für“). `pruefen.py` achtet darauf.
- Nichts Persönliches. Der Ordner und die Seite sind öffentlich.
- Alles Gemerkte liegt nur im Browser (Ausnahme: „Mitteilungen“), mit dem Vorsatz `talapp-`. Unter derselben Adresse laufen andere Seiten, deshalb nie den ganzen Speicher löschen.
- Mitteilungen sind freiwillig und kommen höchstens einmal am Tag. Nur wer sie einschaltet, dessen Auswahl wird verschlüsselt gespeichert, siehe „Mitteilungen“.
- Eine geplante Aufgabe erneuert die Nachrichten von Sonntag bis Freitag spät am Abend, siehe „Ausgabe am Abend“. Schlägt die Prüfung fehl, wird nichts veröffentlicht. Der alte Stand bleibt mit seinem Datum stehen.

## Herkunft

Die App ist eine eigenständige Kopie der Seite in mein-depot. Die wird von hier aus nie verändert. Neue Jahreszeiten entstehen dort und werden danach hierher kopiert, nicht doppelt gebaut.

## Inhalte (JSON, ohne Code änderbar)

| Datei | Wofür |
| --- | --- |
| `anlagen.json` | Feste Seiten der Anlagen: Erklärung, Kosten, Kennungen, Themen. Ändert sich selten |
| `inhalt.json` | Was sich täglich ändert: `lage` je Anlage, Nachrichten, Termine, Wochenüberblick, dazu Wissen und Tagebuch |
| `firmen.json` | Welche bekannten Firmen in mehreren Anlagen stecken, nur Namen und keine Anteile |
| `tiefe.json` | Mehr Tiefe je Firma: Zusammenhänge, Zahlen, Erwartungen, Konkurrenz, Meinungen |
| `fakten.json` | Fakt des Tages, steht unter „Wissen“ |
| `tage.json` | Besondere Tage und die Sätze des Schneemanns |
| `landschaften.json` | Jahreszeiten, Bilder, Farben, Tippflächen |

### Ausgabe am Abend

Dafür gibt es `werkzeug/abend.py`. Niemand muss dabei die ganze `inhalt.json` lesen oder umschreiben.

1. `python3 werkzeug/abend.py lesen` zeigt in Kurzform, was drin steht und was fällig ist: Termine, deren Tag da ist, und Anlagen, deren Lage alt wird. Mit einer zweiten `inhalt.json` dahinter zeigt es auch, was dort schon geprüft wurde.
2. Nur die Änderungen kommen in eine kleine Datei. Ihr Aufbau steht oben in `abend.py`.
3. `python3 werkzeug/abend.py einbauen <Datei>` baut sie ein, setzt `stand` und `neuAb`, erneuert den Rückblick und entfernt Vergangenes. Nachrichten bleiben je nach Gewicht 5, 12 oder 21 Tage, „Viel los“ sieben Tage.
4. Prüfen, einsprechen, veröffentlichen. An ruhigen Abenden reicht eine Datei nur mit `ueberschrift` und `tageslage`.

`seit` an einer Nachricht ist der Abend, an dem sie zum ersten Mal hier stand. `vom` an einer Lage ist der Tag, an dem sie geschrieben wurde. Beides setzt das Werkzeug. Etwas wirklich Neues bekommt immer eine neue Kennung. Bleibt die App im Hintergrund offen, holt sie die neue Ausgabe beim Zurückkommen (`holeNeues` in `app.js`).

#### Neue Quartalszahlen

`tiefe.json` ändert sich abends nur, wenn eine Firma gemeldet hat. Das kommt zuletzt, nach Nachrichten und Terminen, und darf die Ausgabe nie aufhalten.

1. `python3 werkzeug/quartal.py lesen` zeigt, welche Firmen gemeldet haben und hier noch alt sind, höchstens fünf am Abend. Der Rest steht an den nächsten Abenden wieder da. Steht dort „nichts zu tun“, ist dieser Teil fertig.
2. Je Firma die Mitteilung der Firma suchen. Eintragen, was dort steht: Umsatz, Gewinn und die übrigen Reihen, soweit gemeldet, den Vergleich mit dem Vorjahr und die neue Prognose. Dazu, was der Markt vorher erwartet hatte. Nur was belegt ist, der Rest bleibt weg. Meldet eine Firma halbjährlich oder nur das ganze Jahr, bleibt es bei dem, was sie meldet. Nie ein Quartal selbst ausrechnen, ohne es zu sagen.
3. Alles in eine kleine Datei, der Aufbau steht oben in `quartal.py`. `python3 werkzeug/quartal.py einbauen <Datei>` prüft und baut ein. Es nimmt das neue Quartal dazu, lässt das älteste weg und entfernt überholte Prognosen.
4. Danach prüfen wie immer. Meldet `pruefen.py` einen Fehler in der Tiefe, der sich nicht beheben lässt: `git checkout -- tiefe.json` und ohne sie veröffentlichen. Die Firma steht am nächsten Abend wieder in der Liste.

`bis` in `ausblick` ist der letzte Tag des Quartals, das als Nächstes gemeldet wird. Daran erkennt das Werkzeug, was fehlt. Es muss deshalb jedes Mal weiterrücken.

#### Zahlen ohne Quartalsbericht, einmal im Monat

ETFs, Zinsen, Gold, Silber und Krypto melden keine Quartalszahlen. Ihre Ersatz-Zahlen erneuert eine eigene Aufgabe am 5. jedes Monats, unabhängig von der Ausgabe am Abend.

1. `python3 werkzeug/ersatz.py lesen` zeigt nur die Themen, die in diesem Monat dran sind: alte Zahlen, Sätze mit Zahlen oder Daten und woher sie kommen. Welches Thema wann dran ist, steht in `werkzeug/ersatz.json`. Zinsen, Krypto und Edelmetalle kommen jeden Monat, der Rest dann, wenn neue Berichte erscheinen.
2. Nur eintragen, was belegt ist. Ohne sichere Quelle bleibt der alte Wert mit seinem alten Datum stehen. Nichts schätzen, nichts fortschreiben. Jede erneuerte Zahl, die sich schnell ändert, nennt ihren Stand im Satz.
3. Sätze, die zu einer neuen Zahl gehören, ändern sich mit. Vergangene Termine werden durch den nächsten belegten ersetzt.
4. Aufbau der kleinen Datei: oben in `ersatz.py`. `python3 werkzeug/ersatz.py einbauen <Datei>` prüft und baut ein, bei einem Fehler ändert sich nichts. Danach prüfen und Stimme wie immer. Hochgeladen werden `tiefe.json`, `werkzeug/ersatz.json` und `stimme/`.

### Nachrichten

- `kurz` ist genau ein Satz. Es steht auf der Karte. Die Seite zeigt `passiert`, `bedeutet`, die Sätze zu den eigenen Anlagen und `quellen`. Es gibt nur eine Länge.
- `fuer` nennt je betroffener Anlage einen eigenen Satz: `"a-nvidia": "…"`. Man sieht nur die Sätze zu den eigenen Anlagen, jeder denselben Text.
- `themen` gilt für alle Anlagen mit diesem Thema: `"chips": "…"`. `g-welt`, `g-zins` und so weiter meint eine ganze Gruppe. So reicht ein Satz für viele Anlagen. Ein eigener Satz unter `fuer` geht vor.
- `wirkung` sagt, ob eine Nachricht für eine Anlage eher gut oder eher schlecht ist, und warum. Pflicht bei jeder Nachricht. Es ist eine Liste: `{"lage": "schlecht", "fuer": ["a-nvidia", "chips"], "satz": "…"}`. Auf der Karte steht „Eher schlecht für Nvidia“, oben auf der Seite dazu der Satz. Jeder sieht nur die eigenen Anlagen, alle denselben Text.
  - `lage`: `gut`, `schlecht`, `gemischt` (beides, belegt), `unklar` (Wirkung noch offen), `klein` („Kaum spürbar für“). Ist die Wirkung offen oder sehr klein, das ehrlich so sagen und nicht raten.
  - Jede Anlage einzeln beurteilen. Dasselbe kann für Nvidia schlecht und für den MSCI World kaum spürbar sein. Gemeint ist die Wirkung auf Geschäft oder Wert, nicht was der Kurs morgen tut.
  - `fuer` nennt Anlagen und Themen aus `fuer` und `themen` der Nachricht, jede genau einmal. Die eigene Kennung geht vor dem Thema. Jede betroffene Anlage braucht eine Einstufung, sonst meldet `pruefen.py` einen Fehler.
  - `satz` nennt den Grund in einfachen Worten, höchstens 180 Zeichen, nur mit Belegtem aus der Nachricht. Er muss für jede genannte Anlage auch allein stimmen. Nie ein Rat, nie eine Vorhersage. Er ersetzt nichts: `bedeutet`, `fuer`, `themen` und `kette` bleiben so ausführlich wie immer.
- `langfristig` beantwortet „Ändert das langfristig etwas?“, also ob eine Nachricht auf Dauer etwas an der Firma oder Anlage ändert oder vor allem kurz den Kurs bewegt. Pflicht bei jeder Nachricht: `{"lage": "ja", "satz": "…"}`. `lage` ist `ja`, `nein` oder `offen`, `satz` nennt den Grund, höchstens 180 Zeichen, nur mit Belegtem. Gemeint ist die Firma oder Anlage, um die es geht. Trifft es nur einen Teil der Anlagen, sagt der Satz, wen („Für Chipfirmen“). Gesetze, lange Verträge und neue Produkte ändern eher etwas, einzelne Börsentage eher nichts. Weiß man es nicht, gilt `offen`. Schlicht formulieren, kein Rat, keine Vorhersage.
- `kette` zeigt bei wichtigen Nachrichten (Gewicht 3 oder `wichtig`), wie eins zum anderen führt, von der Nachricht bis zu den eigenen Anlagen („So hängt es zusammen“). Es ist eine Liste von Schritten: `id`, `nach` (der Schritt davor), `weil` (ein Satz, warum das eine zum anderen führt), `titel` (höchstens 45 Zeichen), `mehr` (zum Aufklappen, darf fehlen) und `fuer` (Anlagen oder Themen, die hier ankommen). Beispiel: `n-chips`.
  - Der erste Schritt hat nur `id` und `titel`. Haben zwei Schritte dasselbe `nach`, teilt sich der Weg. Der wichtigste steht zuerst. Man sieht nur Wege, die zu den eigenen Anlagen führen. Ein letzter Schritt ohne `fuer` schließt den Weg ab („Im ETF kommt nur ein Teil davon an“).
  - Zu jeder Anlage zeigt die Kette ihren Satz aus `fuer` oder `themen`. `weil` und `mehr` sagen deshalb nicht dasselbe noch einmal. Was in keinem Schritt vorkommt, steht darunter.
  - Nur belegte Schritte, die Quellen stehen bei der Nachricht. Unsicheres mit „könnte“, nie vorhersagen, wohin ein Kurs geht. Gibt es keine echte Kette, lass sie weg. Meist reichen drei bis sechs Schritte, ohne zusätzliche Suche. Jede wichtige Nachricht braucht eine, wenn es eine gibt. Wer eine Nachricht mit derselben `id` erneuert, gibt ihre `kette` angepasst wieder mit, sonst geht sie verloren.
- `gewicht`: 3 wichtig, 2 gut zu wissen, 1 Randnotiz. Ohne `wichtig` gilt es für alle betroffenen Anlagen.
- `wichtig` nennt die Anlagen und Themen aus `fuer` und `themen`, für die eine Nachricht wichtig ist: `["a-nvidia", "chips"]`. Für alle anderen zählt `gewicht`, höchstens als 2. So kann etwas für Nvidia wichtig und für den MSCI World nur gut zu wissen sein. Maßstab ist die einzelne Anlage: Quartalszahlen, eine geänderte Prognose, ein großer Auftrag oder Rückschlag, ein Chefwechsel, neue Gesetze, ein ungewöhnlich großer Kurssprung. Weder künstlich selten noch zum Auffüllen. `gewicht` 3 ohne `wichtig` nur, wenn es wirklich für jede genannte Anlage wichtig ist.
- `ueber` nennt die Firmen, um die es geht, bei Nachrichten und Terminen zu einzelnen Firmen: `["a-sap"]`. Wer die Firma nur über einen ETF hat, sieht das weiter unten als Randnotiz und bekommt keine Mitteilung. Bewegt es wirklich den ganzen ETF, belegt durch eine Quelle, kommt der ETF mit unter `wichtig`. Für andere Einzelaktien (Konkurrenz, Zulieferer) ändert `ueber` nichts.
- Unter der Überschrift steht immer, warum man etwas sieht: „Betrifft Nvidia“ oder „Betrifft deinen DAX, SAP steckt darin“ (`grund` in `app.js`). Das Zweite steht nur da, wenn die Firma in `firmen.json` bei diesem ETF belegt ist.
- `neuAb` ist das Datum, ab dem eine Nachricht in dieser Ausgabe als neu gilt. Es zählt `seit`, ohne `seit` das `datum`. Neues zu den eigenen Anlagen gibt der Glocke oben rechts (am MacBook unten links) einen dezenten goldenen Schein und steht dort, bis man es gesehen hat. Danach steht dort „Gerade nichts Neues“ mit den letzten drei Nachrichten zu den eigenen Anlagen.

### Tagesstatus auf der Startseite

- Ganz oben steht, ob sich das Lesen heute lohnt, passend zu den eigenen Anlagen. Er sagt nie, was man mit seinem Geld tun soll. Keine Ampelfarben, nur ein Zeichen in Petrol.
- „Heute wichtig“: neue Nachricht oder heutiger Termin, der für eine der eigenen Anlagen wichtig ist (Gewicht 3 oder `wichtig`). „Gut zu wissen“: neue Nachricht mit Gewicht 2 oder ein anderer heutiger Termin. „Heute ist es ruhig“: nichts davon. Die Karte darunter führt direkt hin und steht dann nicht noch einmal in der Liste.
- Neu ist, was ab `neuAb` hier steht. Deshalb `stand` und `neuAb` bei jeder Ausgabe anpassen, sonst stimmt der Status nicht.
- Ist `stand` älter als gestern, steht „Noch nichts Neues“ mit dem Datum da, nie „ruhig“. Heutige Termine mit festem Tag zählen trotzdem.
- Wer die Karte geöffnet hat, sieht „Das hast du schon gelesen“ (`talapp-gelesen`). Der Code steht in `status()` in `app.js`.

### Seit deinem letzten Besuch

- Über dem Tagesstatus steht, was seit dem letzten Besuch zu den eigenen Anlagen dazukam, auch über mehrere Ausgaben: Nachrichten (`seit`, sonst `datum`), neue Zahlen (`vom` an einer Anlage in `tiefe.json`), geänderte Termine (`geaendert`), der Wochenüberblick, „Was wurde daraus?“ und Meldungen, die nur noch im Rückblick stehen. Gab es nichts, steht das da. „Alles Neue ansehen“ öffnet die ganze Liste (`#seit`).
- Ein neuer Besuch beginnt auf der Startseite, wenn die App mehr als 30 Minuten nicht zu sehen war. Gemerkt werden nur Zeit und Ausgabe (`talapp-besuch`), nur auf dem Gerät.
- Der Tagesstatus gilt für heute, dieser Hinweis für die Zeit seit dem letzten Besuch. Damit sie sich nicht widersprechen, sagt der Status nicht „Du brauchst heute nichts zu lesen“, solange noch etwas Ungelesenes daliegt. Sagt der Status schon alles, bleibt der Hinweis weg.
- `quartal.py` setzt `vom` selbst. Wer Zahlen in `tiefe.json` anders erneuert, setzt es auf den Tag der Ausgabe, aber nur bei Anlagen, deren Zahlen sich geändert haben.
- Der Code steht in `besuch.js`, was als neu zählt in `neuesSeit` in `app.js`.

### Wochenüberblick

- `wochen` in `inhalt.json`: einmal in der Woche, was passiert ist, wie es zusammenspielt und worüber man sich deshalb informieren könnte. Für alle derselbe Text. Geschrieben wird er im Lauf am Sonntag für Montag bis Sonntag, fällt der aus, am Montag oder Dienstag. `abend.py lesen` sagt, wenn er fällig ist, und zeigt, was in der Woche schon geprüft wurde und welche Themen die Wochen davor hatten. In die Datei für `einbauen` kommt er als `woche`, ohne `id`, `datum`, `von` und `bis`. Die letzten acht bleiben stehen.
- `titel` (45 Zeichen) und `kurz` (ein Satz) stehen auf der Startseite. Dazu 2 bis 7 `ereignisse` mit `datum`, `titel`, `satz`, `quelle` und, wenn es sie gibt, `nachricht` (die Kennung).
- `zusammen`: 1 bis 3 Absätze mit `titel` und `text`. Hier steht, wie die Ereignisse ineinandergreifen, nicht noch einmal, was passiert ist. Nur Verbindungen, die eine Quelle nennt oder die sich klar aus belegten Tatsachen ergeben. Unsicheres mit „könnte“.
- `blick`: 0 bis 3 Themen oder Unternehmen, die durch das Zusammenspiel auffallen. Ein Hinweis zum Informieren, nie ein Rat und nie eine Vorhersage. Jedes braucht `thema` (feste Kennung wie `strom-fuer-ki`), `titel`, `warum` (aus den Ereignissen), `dagegen` (das stärkste belegte Gegenargument), `achten` (woran man merkt, wohin es geht) und als Ziel `anlagen` aus der App. Passt keine, dann `artikel`.
- Themen wachsen über die Wochen. Geht eines weiter, bleibt `thema` gleich, `bisher` sagt, was davor war, und das Werkzeug trägt `seit` weiter. Ein Thema, an dem sich nichts getan hat, fällt weg. War ein früherer Hinweis falsch, steht das da.
- Gibt die Woche nichts her, bleibt `blick` leer und `ruhig` sagt das in ein bis zwei Sätzen. Nie auffüllen.

### Was wurde daraus?

Rund vier Wochen nach einer wichtigen Nachricht steht hier, was aus ihr geworden ist: was damals hier stand und was seitdem belegt passiert ist. So sieht man, welche Schlagzeilen wirklich etwas geändert haben.

- `abend.py einbauen` hebt jede wichtige Nachricht (Gewicht 3 oder `wichtig`) von selbst in `werkzeug/daraus.json` auf. Was damals hier stand, bleibt wörtlich und wird nie im Nachhinein umgeschrieben. Die App lädt diese Datei nicht.
- `abend.py lesen` zeigt höchstens eine fällige Nachricht am Abend und höchstens drei in der Woche. Zuerst kommt, was viele Anlagen betraf. Steht dort „nichts zu tun“, ist dieser Teil fertig. Was nach 75 Tagen nicht dran war, fällt weg.
- Das Ergebnis kommt als `daraus` in die Datei für `einbauen`: `{"nachricht": "n-…", "fazit": "teils", "kurz": "…", "passiert": "…", "warum": "…", "quellen": [{…}]}`. Den Rest setzt das Werkzeug.
  - `fazit` beantwortet „War das wirklich wichtig?“: `ja`, `teils`, `nein` („Weniger als gedacht“) oder `offen`. Gemeint ist, ob sich für die Firma oder Anlage etwas geändert hat, nicht, was der Kurs gemacht hat. Offenes kommt nach vier Wochen genau einmal wieder.
  - `kurz` ist genau ein Satz und steht auf der Karte (170 Zeichen). `passiert` sagt mit Datum, was seitdem belegt ist (700). `warum` begründet das Fazit und vergleicht es mit dem, was damals hier stand (400). Lag die Einschätzung daneben, steht das offen da.
  - Dass etwas nach der Nachricht passiert ist, heißt nicht, dass es ihretwegen passiert ist. Einen Zusammenhang nur nennen, wenn eine Quelle ihn nennt. Kein Rat, keine Vorhersage, kein „hättest du“.
  - Mindestens eine Quelle aus der Zeit nach der Nachricht. Findet sich nichts Belegtes oder ist die Nachricht längst durch eine neuere überholt: nichts schreiben, sondern die Kennung in `daraus_weg` nennen.
- `inhalt.json` enthält unter `daraus` die letzten zwölf Ergebnisse, höchstens 90 Tage lang, samt dem Text von damals. Auf der Startseite steht ein Ergebnis eine Woche lang unter den Nachrichten, danach führt der Rückblick der Anlage hin. Man sieht nur, was die eigenen Anlagen betrifft. Tagesstatus und Mitteilungen ändern sich dadurch nie.

### Mitteilungen

Morgens um 8 Uhr, passend zu den eigenen Anlagen und nur, wenn für sie „Heute wichtig“ gilt. Sonst kommt nichts. Jede Nachricht nur einmal, höchstens eine Mitteilung am Tag. Die Einstufung ist dieselbe wie beim Tagesstatus.

- `.github/workflows/mitteilungen.yml` startet `werkzeug/melden.py`, ohne KI und ohne Suche. GitHub startet oft verspätet. Der Lauf beginnt deshalb früher und wartet bis 8 Uhr. Nach 11 Uhr geht nichts mehr raus. `python3 werkzeug/melden.py vorschau 2027-01-27` zeigt, was an einem Tag käme, mit `a-nvidia` dahinter für genau diese Auswahl.
- `post.js` meldet an und ab. Es gibt die Adresse des Geräts beim Push-Dienst und die Kennungen der gewählten Anlagen ab, verschlüsselt, über eine öffentliche Abgabestelle (ntfy). Nach einer geänderten Auswahl gibt es sie neu ab, beim Ausschalten wird beides gelöscht. Lesen kann das nur, wer `TALAPP_KEY` hat, also der Lauf bei GitHub. In dessen Ausgabe stehen nur Anzahlen.
- Der Zweig `mitteilungen` enthält die verschlüsselte Liste, was schon gemeldet wurde und die öffentlichen Schlüssel. Er wird immer durch einen einzigen Commit ersetzt. Nicht von Hand ändern.
- Einrichten: Secret `TALAPP_KEY` im Repository anlegen (mindestens 32 zufällige Zeichen), „Mitteilungen“ unter Actions einmal starten, `VAPID` und `BOX` aus `schluessel.json` im Zweig `mitteilungen` in `post.js` eintragen, `?v=` erhöhen. Solange sie dort leer sind, sieht man in der App nichts davon.
- Probe an alle angemeldeten Geräte: „Mitteilungen“ unter Actions mit `probe` starten.

### Anlagen und Termine

- `anlagen.json` enthält die festen Felder. `inhalt.json` enthält unter `lage` je Anlage nur `zeile` und `zuletzt`, dazu `vielLos` und `quellen`, wenn nötig. Die App setzt beides zusammen. Bei ruhigen Tagen bleibt `lage` einfach stehen.
- `rueckblick.json` enthält belegte Ereignisse der letzten 60 Tage mit Datum, Satz und Quelle. Die Seite einer Anlage zeigt daraus und aus den Nachrichten höchstens fünf. `abend.py` erneuert ihn mit. Nach Änderungen von Hand einmal `python3 werkzeug/rueckblick.py` starten: Es übernimmt neue Nachrichten und entfernt Altes. Gibt es kein Ereignis, steht dort `zuletzt`.
- `gruppe`: welt, region, dividende, thema, zins, rohstoff, krypto, aktie-de, aktie-eu, aktie-us oder aktie-asien, darin nach dem Alphabet. `bei` ist der Name im Satz zur Lage („beim DAX“). `vielLos` nur bei wichtigen Nachrichten oder starken Schwankungen.
- `suche` enthält weitere Wörter für das Suchfeld. `kennungen` nennt ISIN, WKN und Kürzel. Verschiedene ETFs auf denselben Index stehen bei einer Anlage und führen zur selben Seite. Fehlt WKN oder Kürzel, ist es nicht belegt.
- Wählbar sind die 100 Anlagen, die private Anleger besonders oft haben. Alles andere trägt `"ruht": true`: Es ist nicht mehr zu finden, bleibt aber bei allen, die es schon gewählt haben. Nichts davon löschen. Zurückholen heißt `ruht` entfernen. Für Ruhendes wird abends keine Lage mehr geschrieben, `wirkung` muss aber weiter alle nennen.
- Neue Anlage: Eintrag in `anlagen.json` mit `themen`, dazu `lage` in `inhalt.json`. Passende Nachrichten und Termine findet die App über die Themen.
- „Wer hängt noch dran?“ auf einer Nachricht zeigt bis zu drei Einzelaktien aus `fuer`, die man nicht ausgewählt hat. Die Reihenfolge in `fuer` zählt. Deshalb Rivalen und Zulieferer mit eigenem Satz nach vorn stellen.
- `wichtig` bei Terminen ist `true` (für alle betroffenen Anlagen) oder eine Liste wie bei Nachrichten. Quartalszahlen sind für die Firma selbst wichtig: `"wichtig": ["a-sap"], "ueber": ["a-sap"]`.
- Termine ohne festen Tag bekommen `ungefaehr` („Ende Januar“). `datum` dient dann nur zum Sortieren und Ausblenden.

### Mehr Tiefe je Firma

- `tiefe.json` hat drei Teile. `anlagen` enthält je Firma `zahlen`, `ausblick`, `meinungen` und `quellen` und verweist auf ein `paar` und einen `vergleich`. `paare` zeigt zwei Rivalen an denselben Tagen (Schlusskurse in Prozent, mit Quelle). `vergleiche` ist die Tabelle einer Branche und gilt für alle Firmen darin.
- Eine Zahl mit `firma` ist eine Prognose der Firma, mit `markt` eine Schätzung des Marktes. Beides erscheint gestreift. Die vierte Stelle ist die Spanne nach oben und unten. Verluste stehen als negative Zahl.
- `achten` nennt je Anlage zwei bis drei Dinge, an denen man merkt, ob es gut oder schlecht läuft: Überschrift, gutes Zeichen, schlechtes Zeichen. Pflicht für jede wählbare Anlage. Jeder Punkt beginnt mit „Gutes Zeichen: “ und „Schlechtes Zeichen: “. Beides soll messbar sein (Prognose, Quartalszahl, Zinsentscheid) und nur Zahlen nennen, die auf derselben Seite belegt sind. Ändern sie sich, ändert sich der Punkt mit.
- Was nicht sicher belegt ist, bleibt weg. Fehlen dürfen: `ereignisse` (leere Liste), `anteil`, `zuletzt`, `naechstes.firma`, `naechstes.markt`, `privat` und in der Tabelle jede Zahl (`null` wird ein Strich).
- `einheit` in `ausblick` und `vergleiche` ist „Umsatz in Milliarden Dollar“, wenn nichts anderes dasteht.
- Ein Termin mit `firma` zeigt die Erwartungen auch auf seiner Seite.
- ETFs, Rohstoffe und Krypto melden keine Quartalszahlen. Sie bekommen stattdessen, was dort genauso wichtig ist, unter eigenem Titel (`zahlen.titel`, bei ETFs die Gewinne der Firmen darin). Dazu kommen `firmen` (große Firmen darin), `halt` (wovon es abhängt) und `aehnlich` (Tabelle mit Verwandten statt `vergleich`). `naechstes.wer` und `wer` an einer Reihe sagen, von wem eine Schätzung stammt, wenn es nicht der Markt ist (z. B. „Der Verband WSTS erwartet“). `stellen` an einer Reihe legt die Nachkommastellen fest, etwa bei Zinsen.
- Die Tabelle zu `firmen` füllt sich selbst: Umsatz und Plus im Jahr stammen aus der Tiefe der Firma, das Datum aus dem Termin mit `firma`. Dort muss nach neuen Quartalszahlen nichts geändert werden.
- Bei Indizes keine genauen Anteile und keine Kurstabellen, nur Größenordnungen („fast drei Viertel“).
- Nach neuen Quartalszahlen: siehe „Neue Quartalszahlen“ bei „Ausgabe am Abend“. Fehlt eine Firma, bleibt ihre Seite einfach kürzer.

Vor jedem Veröffentlichen: `python3 werkzeug/pruefen.py <alte inhalt.json>`

## Stimme

`stimme/` enthält jeden Absatz als Tonaufnahme, gesprochen von einer Computerstimme (Supertonic 3). `python3 werkzeug/stimme.py` spricht neue Texte ein und räumt alte weg. `werkzeug/fest.json` enthält die festen Überschriften der Seite. Fehlt auf einer Seite eine Aufnahme, liest das Gerät die ganze Seite selbst vor.

## Aufbau

- `app.js`, `app.css`: Seiten, Auswahl und Gestaltung. Ab 960 Pixel Breite gilt die Klasse `breit` (MacBook).
- Startbildschirm: `#auftakt` in `index.html`, Ablauf in `Intro` (`app.js`), Bewegung in `app.css`. Er läuft bei jedem Öffnen der Startseite rund drei Sekunden, Antippen überspringt ihn. Nicht bei Links auf eine einzelne Seite und nicht bei „Bewegung reduzieren“.
- Hinter der Uhr am iPhone: gleiche Lösung wie in Mein Tal, dort zuerst ändern und dann hierher kopieren. Der Streifen zeigt immer den Himmel der Tageszeit, auch beim Scrollen und beim Start. iOS ab 26 nimmt die Farbe vom festen, deckenden `.uhrband` am oberen Rand und liest sie nur beim Laden neu, oder wenn dort eins dazukommt oder verschwindet. `.uhrband` nie entfernen, durchsichtig machen oder dunkel überdecken (`#auftakt` liegt darunter). Wechselt in einer Pause die Tageszeit, lädt die Seite neu.
- Mit einem neu angelegten App-Symbol reicht die Seite selbst bis unter die Uhr (`black-translucent`, `--uhr` in `app.css`). Bei älteren Symbolen ist `--uhr` 0. Neue Elemente am oberen Rand immer um `--uhr` nach unten setzen. Stand davor: Zweig `sicherung-2026-12-31`.
- `wahl.js`: Auswahl der Anlagen mit Suche, Gruppen und Kennungen
- `tiefe.js`: Zahlen, Zusammenhänge und Konkurrenz aus `tiefe.json`
- `besuch.js`: „Seit deinem letzten Besuch“
- `post.js` Mitteilungen in der App, `sw.js` Empfang auf dem Gerät. `sw.js` speichert nichts und hält keine Seiten zurück
- `extra.js`: Firmen in mehreren Anlagen, Tagebuch, Vorlesen
- `winter.js` Schneefall und Rauch, `schneehaus.js` Schnee zum Anfassen, `leben.js` Fensterlicht, Briefkasten, Fuchs, Sternschnuppe, `himmel.js` Polarlicht, Vögel, Schlitten, `feuerwerk.js` Silvester
- `bilder/winter`: Handybilder 1000 x 1450. `bilder/winter/weit`: Panorama, 2,55 Handybilder breit. Das Handybild liegt darin deckungsgleich ab 0,8 Breiten von links.

## Dorf und Arbeiter

Ab dem Tag in `ausbau.ab` (`landschaften.json`, Winter: 31. Dezember 2026, damit das Dorf beim Feuerwerk da ist) gelten die Felder in `ausbau` statt der normalen: Bilder mit Dorf, Schuppen und vier Leuten, die `arbeiter.js` bewegt. Fehlt `ausbau`, bleibt alles beim alten Winter. Reine Optik: kein Spiel, keine Belohnungen, keine Beträge. Nachts ist nur die Frau mit der Laterne unterwegs, das steht je Person in `stimmungen`.

Bilder, Plan und `arbeiter.js` entstehen in mein-depot und werden hier nie von Hand geändert. `winter.py` ändert beim Kopieren nur die Leinwand: Sie ist hier ein Streifen statt des ganzen Bildes, damit große Fenster flüssig bleiben. Neue Fassung holen: `python3 werkzeug/winter.py /pfad/zu/mein-depot`, danach `?v=` in `index.html` erhöhen.

Am Handy beginnt der Ausschnitt mit dem Dorf 0,09 Handybreiten weiter links, sonst wäre der Schuppen angeschnitten. Die Bilder dazu liegen in `bilder/winter/dorf/handy`, der Wert steht in `ausbau.handy.schub`. Leute, Rauch, Dach, Tippflächen, Feuerwerk und Startbildschirm rücken um denselben Wert mit (`schub` in den Skripten, `--schub` im CSS). Zurück zum alten Ausschnitt: `handy` in `landschaften.json` herausnehmen.

## Feuerwerk

Läuft an Tagen mit `feuerwerk: true` (`tage.json`), abends und nachts, nur mit den Dorfbildern (`ausbau.feuer` in `landschaften.json`). Drei Leinwände in `index.html`: `feuer-fern` liegt hinter den Bergen, `feuer-nah` hinter Bäumen, Dorf und Haus, `feuer-licht` ist der Widerschein. `feuer/licht.jpg` enthält acht in 3D gerechnete Graubilder (oben Tal, unten Berge, je vier Lichter von links nach rechts). `feuerwerk.js` färbt sie passend zu Ort und Farbe jeder Explosion ein. Bilder und `feuerwerk.js` kommen über `werkzeug/winter.py` aus mein-depot und passen nur zu den Dorfbildern von dort.

- Neun Sorten stehen in `SORTEN`, was wann kommt und wie lange dazwischen Ruhe ist, in `regie`. In der ersten Stunde des Jahres sind die Pausen kürzer.
- Hinter der Überschrift ist es zarter, damit sie lesbar bleibt. Kommt ein Gerät nicht nach, sinken Auflösung und Zahl der Funken von selbst.
- Bei „Bewegung reduzieren“ gibt es kein Feuerwerk. Ansehen: `#tag-silvester`.


## Vorschau

An die Adresse anhängen: `#bild-morgen-ruhig` (morgen, mittag, abend, nacht und ruhig, bewegt), `#tag-heiligabend`, `#tag-silvester`, `#bild-mittag-ruhig-dorf` (Dorf und Arbeiter vor dem Starttag), `#willkommen`, `#fakt`, `#neu`, `#auswahl`, `#besuch-2026-12-23` (so sieht es aus, wenn man an dem Tag zuletzt da war)

#!/usr/bin/env python3
"""Übernimmt den Winter mit Dorf und Arbeitern aus einer Kopie von mein-depot. Dort wird nur gelesen.
Aufruf: python3 werkzeug/winter.py /pfad/zu/mein-depot     Jederzeit wiederholbar, alte Bilder werden ersetzt.
Holt die Winterbilder mit "rauch" (Ort des Schornsteins), arbeiter.js, feuerwerk.js, den Block "ausbau" samt "vorn" in landschaften.json und alle Bilder, die dieser Plan wirklich zeigt."""
import json, os, re, shutil, sys
VON, NACH = os.path.abspath(sys.argv[1]), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
lies = lambda w: json.load(open(os.path.join(w, 'landschaften.json'), encoding='utf-8'))
neu, hier = lies(VON)['jahreszeiten']['winter'], lies(NACH)
a, w = neu['ausbau'], hier['jahreszeiten']['winter']
ordner = a['ordner']
if not re.fullmatch(r'bilder/winter/[a-z0-9-]+', ordner): sys.exit(f'Unerwarteter Ordner: {ordner}')
namen = [f'{z}-{l}' for z in ('morgen', 'mittag', 'abend', 'nacht') for l in ('ruhig', 'bewegt')]
v = {**w, 'vorn': neu.get('vorn'), **a}
dateien = {f'{o}/{n}' for o in (ordner, a['weit']) for n in [*(f'{x}.jpg' for x in namen), v['dunkel'], v['himmelmaske']]}
dateien |= {f'{ordner}/leben/{art}-{n}.webp' for art in ('licht', 'kasten', 'brief', 'schatten') for n in namen}
for wer, p in a['arbeiter'].items():
    dateien |= {f'{ordner}/arbeiter/{wer}-{s}.webp' for s in p['stimmungen']} | ({f'{ordner}/arbeiter/{p["maske"]}'} if p.get('maske') else set())
dateien |= {x for x in (a.get('vorn'), neu.get('vorn')) if x}
dateien |= {f'{o}/{n}' for o in (w['ordner'], w['weit']) for n in [*(f'{x}.jpg' for x in namen), w['dunkel']]}      # der bisherige Winter ohne Dorf
if a.get('feuer'): dateien |= {f'{a["feuer"]}/{x}{n}' for x in ('', 'weit/') for n in ('licht.jpg', 'vorn.webp')}
if a.get('handy'):      # eigener Ausschnitt am Handy, samt Feuerwerk
    h = a['handy']['ordner']
    dateien |= {f'{h}/{n}' for n in [*(f'{x}.jpg' for x in namen), v['dunkel'], v['himmelmaske']]} | ({f'{h}/feuer/{n}' for n in ('licht.jpg', 'vorn.webp')} if a.get('feuer') else set())
if 'dach' in a: dateien |= {f'{a["dach"]}/dach-{n}.webp' for n in namen}
# Hier zeichnen die Arbeiter nur auf dem Streifen, in dem sie sind (OBEN und HOCH, dieselben Werte in app.css bei #arbeiter). Das spart Arbeit bei großen Fenstern
js = open(os.path.join(VON, 'arbeiter.js'), encoding='utf-8').read()
for alt, neu_ in [
    ('const Arbeiter = (() => {\n', 'const Arbeiter = (() => {\n  const OBEN = .53, HOCH = .43;                                  // Streifen der Leinwand, Anteile der Bildhöhe\n'),
    ('g.clearRect(-vor * b, 0, c.clientWidth, h)', 'g.clearRect(-vor * b, OBEN * h, c.clientWidth, HOCH * h + 1)'),
    ('h = c.clientHeight; b =', 'h = c.clientHeight / HOCH; b ='),
    ('z = Math.round(h * p)', 'z = Math.round(c.clientHeight * p)'),
    ('vor * b * p, 0)', 'vor * b * p, -OBEN * h * p)')]:
    if js.count(alt) != 1: sys.exit(f'Nichts übernommen: arbeiter.js hat sich geändert, Stelle nicht eindeutig: {alt}')
    js = js.replace(alt, neu_)
fehlt = sorted(d for d in dateien if not os.path.isfile(os.path.join(VON, d)))
if fehlt: sys.exit('Nichts übernommen, es fehlen:\n' + '\n'.join(fehlt))
shutil.rmtree(os.path.join(NACH, ordner), ignore_errors=True)
for d in dateien:
    ziel = os.path.join(NACH, d); os.makedirs(os.path.dirname(ziel), exist_ok=True); shutil.copyfile(os.path.join(VON, d), ziel)
open(os.path.join(NACH, 'arbeiter.js'), 'w', encoding='utf-8').write(js)
shutil.copyfile(os.path.join(VON, 'feuerwerk.js'), os.path.join(NACH, 'feuerwerk.js'))
w['rauch'], w['vorn'], w['ausbau'] = neu['rauch'], neu.get('vorn'), a
s = json.dumps(hier, ensure_ascii=False, indent=2)
s = re.sub(r'\[[^\[\]{}]*\]', lambda m: re.sub(r'\s+', ' ', m[0]).replace('[ ', '[').replace(' ]', ']') if '"' not in m[0] else m[0], s)
open(os.path.join(NACH, 'landschaften.json'), 'w', encoding='utf-8').write(s + '\n')
mb = sum(os.path.getsize(os.path.join(NACH, d)) for d in dateien) / 1e6
print(f'{len(dateien)} Bilder ({mb:.1f} MB), sichtbar ab {a["ab"]}. Jetzt ?v= in index.html erhöhen und in Handy- und MacBook-Größe prüfen.')

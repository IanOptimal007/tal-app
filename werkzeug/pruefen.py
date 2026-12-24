#!/usr/bin/env python3
"""Prueft inhalt.json (und drin.json, jahre.json, alle Texte) vor dem Veroeffentlichen.
Aufruf: python3 werkzeug/pruefen.py /tmp/original.json     Ende mit 0 = in Ordnung, 1 = Fehler"""
import json, os, re, sys, datetime as dt
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
F, H = [], []
def fehler(t): F.append(t)
def hinweis(t): H.append(t)
def lade(p):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception as e: fehler(f'{os.path.basename(p)}: nicht lesbar ({e})')
d = lade(os.path.join(W, 'inhalt.json')); alt = lade(sys.argv[1]) if len(sys.argv) > 1 else None
def tag(s, wo):
    try: return dt.date.fromisoformat(s)
    except Exception: fehler(f'{wo}: Datum "{s}" ist nicht JJJJ-MM-TT')
def texte(x, pfad=''):
    if isinstance(x, dict):
        for k, v in x.items(): yield from texte(v, f'{pfad}.{k}')
    elif isinstance(x, list):
        for i, v in enumerate(x): yield from texte(v, f'{pfad}[{i}]')
    elif isinstance(x, str): yield pfad.lstrip('.'), x
if d:
    PFLICHT = {'nachrichten': ['id', 'titel', 'zeile', 'passiert', 'fuer', 'fuerDich', 'fest', 'einschaetzung', 'quellen'],
               'termine': ['id', 'datum', 'titel', 'zeile', 'heute', 'worum', 'gut', 'wenigerGut', 'fuer', 'quellen'],
               'anlagen': ['id', 'titel', 'kurz', 'zeile', 'was', 'achten', 'quellen'], 'tagebuch': ['datum', 'lage', 'satz']}
    for k in ['stand', 'standText', 'tageslage', 'heute', 'nachrichten', 'termine', 'anlagen', 'wissen']:
        if k not in d: fehler(f'Feld "{k}" fehlt')
    ids = []
    for g, felder in PFLICHT.items():
        for e in d.get(g, []) or []:
            n = e.get('id') or e.get('datum') or '?'
            if 'id' in felder: ids.append(e.get('id'))
            for f in felder:
                if e.get(f) in (None, '', []): fehler(f'{g}/{n}: "{f}" fehlt oder ist leer')
    ids += [d['wissen'][x]['id'] for x in ('sturm', 'ausblick')]
    for i in {i for i in ids if ids.count(i) > 1}: fehler(f'id "{i}" kommt doppelt vor')
    if d['tageslage'] not in ('ruhig', 'bewegt'): fehler('tageslage muss ruhig oder bewegt sein')
    s = tag(d['stand'], 'stand')
    if s and abs((dt.date.today() - s).days) > 1: hinweis(f'stand ist {s}, heute ist {dt.date.today()}')
    h = d['heute']
    for k in ('ueberschrift', 'titel'):
        if not h.get(k): fehler(f'heute.{k} fehlt')
    if len(h.get('ueberschrift', '')) > 28: fehler(f'heute.ueberschrift hat {len(h["ueberschrift"])} Zeichen, erlaubt sind 28')
    da = [a['id'] for a in d['anlagen']]
    for e in d['nachrichten'] + d['termine']:
        for i in e.get('fuer') or []:
            if i not in da: fehler(f'{e["id"]}: fuer nennt "{i}", diese Anlage gibt es nicht')
    if [a['titel'].lower() for a in d['anlagen']] != sorted(a['titel'].lower() for a in d['anlagen']): fehler('anlagen: Reihenfolge ist nicht alphabetisch')
    if not 2 <= len(d['nachrichten']) <= 12: fehler(f'{len(d["nachrichten"])} Nachrichten, erlaubt sind 2 bis 12')
    for t in d['termine']: tag(t['datum'], 'termine/' + t['id'])
    if s:
        k = [t for t in d['termine'] if t['datum'] > str(s)]
        if len(k) < 5: fehler(f'nur {len(k)} kommende Termine, noetig sind 5')
        for t in d['termine']:
            if t['datum'] < str(s): fehler(f'termine/{t["id"]} liegt in der Vergangenheit')
    tb = d.get('tagebuch') or []; td = [e.get('datum', '') for e in tb]
    if td != sorted(td, reverse=True) or len(set(td)) != len(td): fehler('tagebuch: neueste zuerst, jedes Datum nur einmal')
    for e in tb:
        x = tag(e.get('datum', ''), 'tagebuch')
        if x and x.weekday() > 4: fehler(f'tagebuch {x}: kein Boersentag')
        if e.get('lage') not in ('ruhig', 'bewegt'): fehler(f'tagebuch {x}: lage falsch')
        if len(e.get('satz', '')) > 160: fehler(f'tagebuch {x}: satz zu lang ({len(e["satz"])})')
    for g in d.get('geaendert') or []:
        for f in ('datum', 'ziel', 'titel', 'vorher', 'jetzt', 'warum'):
            if not g.get(f): fehler(f'geaendert: "{f}" fehlt')
        tag(g.get('datum', ''), 'geaendert')
        if g.get('ziel') not in ids: fehler(f'geaendert: ziel "{g.get("ziel")}" zeigt auf nichts')
        if len(g.get('vorher', '')) > 40 or len(g.get('jetzt', '')) > 40: hinweis('geaendert: vorher und jetzt kurz halten')
    for p, t in texte(d):
        if p.endswith('.url'):
            if not re.match(r'https://[^\s]+\.[^\s]+', t): fehler(f'{p}: keine https-Adresse')
            continue
        if re.search(r'€|\b\d[\d.]*\s?(Euro|EUR)\b', t): hinweis(f'{p}: Betrag in Euro? "{t[:70]}"')
        if re.search(r'[—–]', t): hinweis(f'{p}: Gedankenstrich')
        if re.search(r'\bDE\d{2}\s?\d{4}|\bIBAN\b|Depotnummer|Kontonummer', t): fehler(f'{p}: Kontodaten')
        if re.match(r'(nachrichten|anlagen|tagebuch)', p) and re.search(r'\b(gestern|vorgestern|heute früh|am (Montag|Dienstag|Mittwoch|Donnerstag|Freitag))\b', t, re.I): hinweis(f'{p}: lieber ein genaues Datum: "{t[:70]}"')
    if alt:
        def nach(x, g): return {e['id']: e for e in x.get(g, [])}
        for i in nach(alt, 'anlagen'):
            if i not in nach(d, 'anlagen'): fehler(f'Anlage {i} fehlt')
        neu = {e['datum']: e for e in tb}
        for e in (alt.get('tagebuch') or [])[:250]:
            if neu.get(e['datum']) != e: fehler(f'tagebuch {e["datum"]} wurde veraendert')
        def felder(a, b, p=''):
            for k in a:
                if k not in b: fehler(f'Feld {p}{k} ist verschwunden')
                elif isinstance(a[k], dict) and isinstance(b[k], dict): felder(a[k], b[k], p + k + '.')
        felder({k: v for k, v in alt.items() if k != 'heute'}, d)
if os.path.exists(os.path.join(W, 'drin.json')):
    x = lade(os.path.join(W, 'drin.json'))
    for i, a in (x or {}).get('anlagen', {}).items():
        su = sum(t[1] for t in a['teile'])
        if abs(su - 100) > .05: fehler(f'drin.json/{i}: zusammen {su:.2f} statt 100')
        if not a['quelle']['url'].startswith('https://') or not a.get('stand'): fehler(f'drin.json/{i}: Quelle oder Stand fehlt')
if os.path.exists(os.path.join(W, 'jahre.json')):
    x = lade(os.path.join(W, 'jahre.json'))
    if x and (x['von'] != 1970 or x['von'] + len(x['jahre']) > dt.date.today().year or any(abs(v) > 60 for v in x['jahre'])): fehler('jahre.json: Anzahl oder Werte passen nicht')
# Alles, was jemand liest: nichts Persoenliches, keine Empfehlung
RAT = r'\b(kaufe?n? jetzt|nicht verkaufen|solltest|sollten Sie|musst du|du musst|empfehl\w*|lohnt sich|am besten|gute Nachricht|Kursziel\w*|dabei ?bleiben|durchhalten|passt zu dir|dein Plan|deinem Plan|geduld\w*|bessere (Wahl|Entscheidung)|guter Weg)\b'
PRIVAT = r'\b(Mama|Mutter|Muttertag|Ian|Mein Tal|Mein Depot|zweiter Kauf|Dein Weg)\b'
for n in ('inhalt.json', 'fakten.json', 'tage.json', 'drin.json', 'jahre.json', 'werkzeug/fest.json', 'manifest.json'):
    for p, t in texte(lade(os.path.join(W, n)) or {}):
        if p.endswith(('.url', 'hinweis')): continue
        if re.search(PRIVAT, t, re.I): fehler(f'{n} {p}: persoenlich? "{t[:80]}"')
        if re.search(RAT, t, re.I): fehler(f'{n} {p}: klingt nach Rat: "{t[:80]}"')
for n in ('app.js', 'extra.js', 'index.html'):
    if 'depot-' in open(os.path.join(W, n), encoding='utf-8').read(): fehler(f'{n}: Speicher-Vorsatz "depot-" gehoert einer anderen Seite')
    if 'localStorage.clear' in open(os.path.join(W, n), encoding='utf-8').read(): fehler(f'{n}: nie den ganzen Speicher loeschen')
for t in F: print('FEHLER  ', t)
for t in H: print('Hinweis ', t)
print(f'{len(F)} Fehler, {len(H)} Hinweise'); sys.exit(1 if F else 0)

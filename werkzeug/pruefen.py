#!/usr/bin/env python3
"""Prueft anlagen.json, inhalt.json (und firmen.json, alle Texte) vor dem Veroeffentlichen.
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
GRUPPEN = ('welt', 'region', 'dividende', 'thema', 'zins', 'rohstoff', 'krypto', 'aktie-de', 'aktie-eu', 'aktie-us', 'aktie-asien')
THEMEN = set('welt usa europa deutschland schwellenlaender china japan indien tech chips ki cloud software auto pharma gesundheit konsum luxus energie strom banken versicherung zahlung industrie ruestung luftfahrt chemie immobilien telekom medien spiele dividende nebenwerte anleihen anleihen-usa geldmarkt gold silber rohstoffe oel krypto'.split()) | {'g-' + g for g in GRUPPEN}
def isin_ok(s):
    if not re.fullmatch(r'[A-Z]{2}[A-Z0-9]{9}\d', s): return False
    t = 0
    for i, c in enumerate(reversed(''.join(str(int(c, 36)) for c in s[:-1]))): n = int(c) * (1 if i % 2 else 2); t += n // 10 + n % 10
    return (10 - t % 10) % 10 == int(s[-1])
if d:  # Feste Seite und taegliche Lage zusammensetzen, genau wie in der App
    A = lade(os.path.join(W, 'anlagen.json')) or {'anlagen': []}; lage = d.get('lage') or {}
    for i in lage:
        if i not in {a['id'] for a in A['anlagen']}: fehler(f'lage: "{i}" gibt es nicht in anlagen.json')
    d['anlagen'] = [{**a, **lage.get(a['id'], {}), 'quellen': (lage.get(a['id'], {}).get('quellen') or []) + a.get('quellen', [])} for a in A['anlagen']]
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
    PFLICHT = {'nachrichten': ['id', 'datum', 'gewicht', 'titel', 'kurz', 'passiert', 'bedeutet', 'wirkung', 'langfristig', 'fuer', 'quellen'],
               'termine': ['id', 'datum', 'titel', 'zeile', 'heute', 'worum', 'gut', 'wenigerGut', 'fuer', 'quellen'],
               'anlagen': ['id', 'gruppe', 'titel', 'bei', 'kurz', 'suche', 'zeile', 'was', 'drin', 'ausschuettung', 'zuletzt', 'schwankt', 'quellen', 'kennungen'], 'tagebuch': ['datum', 'lage', 'satz']}
    for k in ['stand', 'standText', 'neuAb', 'tageslage', 'heute', 'nachrichten', 'termine', 'anlagen', 'wissen']:
        if k not in d: fehler(f'Feld "{k}" fehlt')
    ids = []
    for g, felder in PFLICHT.items():
        for e in d.get(g, []) or []:
            n = e.get('id') or e.get('datum') or '?'
            if 'id' in felder: ids.append(e.get('id'))
            for f in felder:
                if e.get(f) in (None, '', []): fehler(f'{g}/{n}: "{f}" fehlt oder ist leer')
    ids += [d['wissen'][x]['id'] for x in ('sturm', 'ki')]
    for i in {i for i in ids if ids.count(i) > 1}: fehler(f'id "{i}" kommt doppelt vor')
    if d['tageslage'] not in ('ruhig', 'bewegt'): fehler('tageslage muss ruhig oder bewegt sein')
    s = tag(d['stand'], 'stand')
    if s and abs((dt.date.today() - s).days) > 1: hinweis(f'stand ist {s}, heute ist {dt.date.today()}')
    if tag(d['neuAb'], 'neuAb') and d['neuAb'] > d['stand']: fehler('neuAb liegt nach dem Stand')
    if alt and d['stand'] < alt['stand']: fehler('stand ist aelter als der veroeffentlichte')
    h = d['heute']
    if not h.get('ueberschrift'): fehler('heute.ueberschrift fehlt')
    if len(h.get('ueberschrift', '')) > 28: fehler(f'heute.ueberschrift hat {len(h["ueberschrift"])} Zeichen, erlaubt sind 28')
    da = [a['id'] for a in d['anlagen']]
    for e in d['nachrichten'] + d['termine']:
        for i in e.get('fuer') or []:
            if i not in da: fehler(f'{e["id"]}: fuer nennt "{i}", diese Anlage gibt es nicht')
        for i in e.get('ueber') or []:
            if i not in e['fuer'] or not any(a['id'] == i and a['gruppe'].startswith('aktie') for a in d['anlagen']): fehler(f'{e["id"]}: ueber nennt "{i}". Erlaubt sind nur Einzelaktien, die auch unter fuer stehen')
        if 'gewicht' in e and not e.get('ueber') and sum(a['id'] in e['fuer'] for a in d['anlagen'] if a['gruppe'].startswith('aktie')) == 1: hinweis(f'{e["id"]}: Geht es nur um diese eine Firma? Dann fehlt ueber')
        w = e.get('wichtig')
        if isinstance(w, list):
            orte = {*(e.get('fuer') or []), *(e.get('themen') or [])}
            if not w: fehler(f'{e["id"]}: wichtig ist leer. Feld weglassen')
            for i in w:
                if i not in orte and not any(t in orte for a in d['anlagen'] if a['id'] == i for t in [*(a.get('themen') or []), 'g-' + a['gruppe']]): fehler(f'{e["id"]}: wichtig nennt "{i}", das steht weder unter fuer noch unter themen')
        elif w not in (None, True) or (w and 'gewicht' in e): fehler(f'{e["id"]}: wichtig muss eine Liste sein, bei Terminen auch true')
    for g in {a['gruppe'] for a in d['anlagen']}:
        if g not in GRUPPEN: fehler(f'anlagen: Gruppe "{g}" gibt es nicht')
        r = [a['titel'].lower() for a in d['anlagen'] if a['gruppe'] == g]
        if r != sorted(r): fehler(f'anlagen/{g}: Reihenfolge ist nicht alphabetisch')
    if sum(not a.get('ruht') for a in d['anlagen']) != 100: hinweis(f"{sum(not a.get('ruht') for a in d['anlagen'])} Anlagen sind waehlbar, gedacht sind 100")
    for a in d['anlagen']:
        if not a['gruppe'].startswith('aktie') and not a.get('kosten'): fehler(f'{a["id"]}: kosten fehlt')
        meine = set(a.get('themen') or []) | {'g-' + a['gruppe']}
        if meine - THEMEN: fehler(f'{a["id"]}: unbekanntes Thema {meine - THEMEN}')
        if a['gruppe'].startswith('aktie') and not a.get('ruht') and not any(a['id'] in t['fuer'] for t in d['termine']): hinweis(f'{a["id"]}: kein eigener Termin')
        for k in a.get('kennungen') or []:
            if not isin_ok(k['isin']): fehler(f'{a["id"]}: ISIN {k["isin"]} hat eine falsche Pruefziffer')
            if k.get('wkn') and not re.fullmatch('[A-Z0-9]{6}', k['wkn']): fehler(f'{a["id"]}: WKN {k["wkn"]} ist falsch')
            if k.get('wkn') and k['isin'].startswith('DE000') and k['isin'][5:11] != k['wkn']: fehler(f'{a["id"]}: WKN {k["wkn"]} passt nicht zu {k["isin"]}')
        for f, m in (('titel', 24), ('kurz', 54), ('zeile', 80), ('zuletzt', 250)):
            if len(a.get(f, '')) > m: fehler(f'{a["id"]}: {f} hat {len(a[f])} Zeichen, erlaubt sind {m}')
    alle = [k['isin'] for a in d['anlagen'] for k in a.get('kennungen') or []]
    for i in {i for i in alle if alle.count(i) > 1}: fehler(f'ISIN {i} steht bei mehreren Anlagen')
    for e in d['nachrichten'] + d['termine']:
        for t in e.get('themen') or []:
            if t not in THEMEN: fehler(f'{e["id"]}: Thema "{t}" gibt es nicht')
    if not 2 <= len(d['nachrichten']) <= 60: fehler(f'{len(d["nachrichten"])} Nachrichten, erlaubt sind 2 bis 60')
    for n in d['nachrichten']:
        tag(n['datum'], n['id'])
        if n['datum'] > d['stand']: fehler(f'{n["id"]}: Datum liegt nach dem Stand')
        if 'seit' in n and tag(n['seit'], n['id']) and not n['datum'] <= n['seit'] <= d['stand']: fehler(f'{n["id"]}: seit muss zwischen datum und stand liegen')
        if n['gewicht'] not in (1, 2, 3): fehler(f'{n["id"]}: gewicht muss 1, 2 oder 3 sein')
        if not isinstance(n['fuer'], dict): fehler(f'{n["id"]}: fuer braucht je Anlage einen eigenen Satz')
        elif any(not str(x).strip() for x in [*n['fuer'].values(), *(n.get('themen') or {}).values()]): fehler(f'{n["id"]}: leerer Satz unter fuer')
        if len(re.findall(r'[.!?](?:\s|$)', re.sub(r'\d\.', '', n['kurz']))) != 1: fehler(f'{n["id"]}: kurz muss genau ein Satz sein')
        # Eher gut oder schlecht: jede betroffene Anlage braucht genau eine Einstufung mit Begruendung
        w = n.get('wirkung') or []; orte = [i for x in w for i in x.get('fuer') or []]; worte = {*n['fuer'], *(n.get('themen') or {})}
        art = lambda a: [*(a.get('themen') or []), 'g-' + a['gruppe']]
        for x in w:
            if x.get('lage') not in ('gut', 'schlecht', 'gemischt', 'unklar', 'klein'): fehler(f'{n["id"]}/wirkung: lage "{x.get("lage")}" gibt es nicht')
            if not x.get('satz') or len(x['satz']) > 180: fehler(f'{n["id"]}/wirkung: satz fehlt oder ist laenger als 180 Zeichen: "{(x.get("satz") or "")[:60]}"')
            if not x.get('fuer'): fehler(f'{n["id"]}/wirkung: fuer fehlt')
        for i in {i for i in orte if orte.count(i) > 1}: fehler(f'{n["id"]}/wirkung: "{i}" steht zweimal da')
        for i in set(orte):
            if i not in worte and not any(t in worte for a in d['anlagen'] if a['id'] == i for t in art(a)): fehler(f'{n["id"]}/wirkung: "{i}" kommt weder unter fuer noch unter themen vor')
        ohne = [a['id'] for a in d['anlagen'] if (a['id'] in worte or any(t in worte for t in art(a))) and a['id'] not in orte and not any(t in orte for t in art(a))]
        if ohne: fehler(f'{n["id"]}/wirkung: Einstufung fehlt fuer {", ".join(ohne)}')
        g = n.get('langfristig') or {}
        if g and (g.get('lage') not in ('ja', 'nein', 'offen') or not g.get('satz') or len(g['satz']) > 180): fehler(f'{n["id"]}/langfristig: lage muss ja, nein oder offen sein, satz hoechstens 180 Zeichen')
        k = n.get('kette') or []; ki = [x.get('id') for x in k]; orte = [i for x in k for i in x.get('fuer') or []]; saetze = {*n['fuer'], *(n.get('themen') or {})}
        hat = lambda i: i in saetze or any(t in saetze for a in d['anlagen'] if a['id'] == i for t in [*(a.get('themen') or []), 'g-' + a['gruppe']])
        if (n['gewicht'] == 3 or n.get('wichtig')) and not k: hinweis(f'{n["id"]}: wichtig, aber ohne kette. Richtig nur, wenn es keine echte Kette gibt')
        if len(set(ki)) != len(ki) or len(set(orte)) != len(orte): fehler(f'{n["id"]}/kette: Schritt oder Anlage kommt doppelt vor')
        for j, x in enumerate(k):
            wo = f'{n["id"]}/kette/{x.get("id")}'; davor = next((y for y in k[:j] if y.get('id') == x.get('nach')), None)
            if not x.get('id') or not x.get('titel'): fehler(f'{wo}: id oder titel fehlt')
            if j and (not davor or not x.get('weil')): fehler(f'{wo}: braucht weil und ein nach, das weiter oben steht')
            if not j and (x.get('nach') or x.get('weil') or x.get('fuer')): fehler(f'{wo}: der erste Schritt ist nur die Nachricht selbst')
            if j and not x.get('fuer') and not any(y.get('nach') == x.get('id') for y in k) and not (davor or {}).get('fuer'): fehler(f'{wo}: führt zu keiner Anlage')
            for f, m in (('titel', 45), ('weil', 110), ('mehr', 240)):
                if len(x.get(f) or '') > m: fehler(f'{wo}: {f} hat {len(x[f])} Zeichen, erlaubt sind {m}')
            for i in x.get('fuer') or []:
                if not hat(i): fehler(f'{wo}: zu "{i}" gibt es keinen Satz unter fuer oder themen')
        for i in saetze - set(orte) if k else []: hinweis(f'{n["id"]}/kette: "{i}" kommt nicht vor und steht deshalb darunter')
    # Wochenueberblick: was passiert ist, wie es zusammenspielt, worueber man sich informieren koennte. Immer mit Gegenargument
    wo = d.get('wochen') or []; wd = [w.get('datum', '') for w in wo]
    if wd != sorted(wd, reverse=True) or len(set(wd)) != len(wd): fehler('wochen: neueste zuerst, je Sonntag nur eine')
    quelle_ok = lambda q: bool(q and q.get('name') and str(q.get('url', '')).startswith('https://'))
    def lang(wer, x, grenzen):
        for f, m in grenzen:
            if not x.get(f): fehler(f'{wer}: {f} fehlt')
            elif len(x[f]) > m: fehler(f'{wer}: {f} hat {len(x[f])} Zeichen, erlaubt sind {m}')
    for w in wo:
        n = f'wochen/{w.get("id")}'; x = tag(w.get('datum', ''), n)
        if x and (x.weekday() != 6 or w['id'] != f'w-{x}' or w.get('bis') != str(x) or w.get('von') != str(x - dt.timedelta(days=6))): fehler(f'{n}: datum muss ein Sonntag sein, id, von und bis setzt abend.py')
        lang(n, w, (('titel', 45), ('kurz', 170)))
        if len(re.findall(r'[.!?](?:\s|$)', re.sub(r'\d\.', '', w.get('kurz', '')))) != 1: fehler(f'{n}: kurz muss genau ein Satz sein')
        if not 2 <= len(w.get('ereignisse') or []) <= 7: fehler(f'{n}: 2 bis 7 ereignisse')
        if not 1 <= len(w.get('zusammen') or []) <= 3: fehler(f'{n}: 1 bis 3 Absaetze unter zusammen')
        if len(w.get('blick') or []) > 3: fehler(f'{n}: hoechstens 3 Themen unter blick')
        if not w.get('blick') and not w.get('ruhig'): fehler(f'{n}: ohne blick braucht es unter ruhig einen Satz, dass die Woche nichts hergab')
        if not w.get('quellen') or not all(map(quelle_ok, w['quellen'])): fehler(f'{n}: quellen fehlen oder sind unvollstaendig')
        for e in w.get('ereignisse') or []:
            lang(f'{n}/ereignisse', e, (('titel', 45), ('satz', 240))); y = tag(e.get('datum', ''), n)
            if y and not str(w.get('von')) <= str(y) <= str(w.get('bis')): fehler(f'{n}: Ereignis vom {y} liegt nicht in der Woche')
            if not quelle_ok(e.get('quelle')): fehler(f'{n}: "{e.get("titel")}" braucht eine Quelle')
        for z in w.get('zusammen') or []: lang(f'{n}/zusammen', z, (('titel', 45), ('text', 520)))
        for b in w.get('blick') or []:
            m = f'{n}/blick/{b.get("thema")}'; lang(m, b, (('titel', 45), ('warum', 520), ('dagegen', 460), ('achten', 320)))
            if not re.fullmatch(r'[a-z0-9-]+', b.get('thema') or ''): fehler(f'{m}: thema ist eine Kennung aus kleinen Buchstaben, die ueber die Wochen gleich bleibt')
            if tag(b.get('seit', ''), m) and b['seit'] > w['datum']: fehler(f'{m}: seit liegt nach der Woche')
            if len(b.get('bisher') or '') > 400: fehler(f'{m}: bisher ist laenger als 400 Zeichen')
            if not b.get('anlagen') and not b.get('artikel'): fehler(f'{m}: braucht eine Anlage aus der App oder einen Artikel')
            for q in b.get('artikel') or []:
                if not quelle_ok(q): fehler(f'{m}: Artikel ohne Name oder https-Adresse')
            if w is wo[0]:   # aeltere Wochen duerfen auf etwas zeigen, das es nicht mehr gibt, die App laesst es dann weg
                for i in b.get('anlagen') or []:
                    if i not in da: fehler(f'{m}: Anlage "{i}" gibt es nicht')
                    elif any(a['id'] == i and a.get('ruht') for a in d['anlagen']): fehler(f'{m}: Anlage "{i}" ruht und steht nicht mehr zur Auswahl')
    # Was wurde daraus: erst nach vier Wochen, nur mit Quelle, und was damals hier stand, bleibt woertlich
    dr = d.get('daraus') or []; vorher = {e['id']: e for e in (alt or {}).get('daraus') or []}
    if len({e.get('id') for e in dr}) != len(dr): fehler('daraus: eine Nachricht kommt doppelt vor')
    for e in dr:
        n, m = f'daraus/{e.get("id")}', e.get('damals') or {}
        if e.get('id') != f'was-{m.get("id")}': fehler(f'{n}: id und damals setzt abend.py, nicht von Hand')
        if e.get('fazit') not in ('ja', 'teils', 'nein', 'offen'): fehler(f'{n}: fazit muss ja, teils, nein oder offen sein')
        lang(n, e, (('kurz', 170), ('passiert', 700), ('warum', 400)))
        if len(re.findall(r'[.!?](?:\s|$)', re.sub(r'\d\.', '', e.get('kurz') or ''))) != 1: fehler(f'{n}: kurz muss genau ein Satz sein')
        if not e.get('quellen') or not all(map(quelle_ok, e['quellen'])): fehler(f'{n}: quellen fehlen oder sind unvollstaendig')
        x, y = tag(e.get('geprueft') or '', n), tag(m.get('datum') or '', n)
        if x and y and (x - y).days < 28: fehler(f'{n}: zu frueh, es muessen vier Wochen vergangen sein')
        if x and str(x) > d['stand']: fehler(f'{n}: geprueft liegt nach dem Stand')
        for f in ('titel', 'kurz', 'bedeutet', 'wirkung', 'langfristig', 'gewicht', 'quellen'):
            if not m.get(f): fehler(f'{n}: damals.{f} fehlt')
        if e['id'] in vorher and vorher[e['id']]['damals'] != m: fehler(f'{n}: was damals hier stand, wurde veraendert')
    for m in (lade(os.path.join(W, 'werkzeug', 'daraus.json')) or {}).get('wartet', []):
        for f in ('id', 'datum', 'titel', 'kurz', 'bedeutet', 'wirkung', 'langfristig', 'gewicht', 'quellen'):
            if not m.get(f): fehler(f'werkzeug/daraus.json/{m.get("id")}: {f} fehlt')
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
        if re.search(r'\bDE\d{2}(\s?\d{4}){4}|\bIBAN\b|Depotnummer|Kontonummer', t): fehler(f'{p}: Kontodaten')
        if re.match(r'(nachrichten|anlagen|tagebuch|wochen|daraus)', p) and re.search(r'\b(gestern|vorgestern|heute früh|am (Montag|Dienstag|Mittwoch|Donnerstag|Freitag))\b', t, re.I): hinweis(f'{p}: lieber ein genaues Datum: "{t[:70]}"')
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
        for i in alt.get('lage') or {}:
            if i not in lage: fehler(f'lage: {i} fehlt')
        felder({k: v for k, v in alt.items() if k not in ('heute', 'lage')}, d)
x = lade(os.path.join(W, 'firmen.json'))
if x and d:
    for e in x['firmen']:
        for i in e['in'] + ([e['aktie']] if e.get('aktie') else []):
            if i not in da: fehler(f'firmen.json/{e["name"]}: "{i}" gibt es nicht')
    for e in x['paare']:
        for i in e['von']:
            if i not in da: fehler(f'firmen.json/paare: "{i}" gibt es nicht')
r = lade(os.path.join(W, 'rueckblick.json'))
if r and d:
    for e in r['ereignisse']:
        n = f'rueckblick/{e.get("datum")} {e.get("fuer")}'; tag(e.get('datum', ''), n)
        if e.get('datum', '') > d['stand']: fehler(f'{n}: Datum liegt nach dem Stand')
        if not e.get('satz') or len(e['satz']) > 170: fehler(f'{n}: satz fehlt oder ist laenger als 170 Zeichen')
        if not str((e.get('quelle') or {}).get('url', '')).startswith('https://') or not e['quelle'].get('name'): fehler(f'{n}: Quelle fehlt')
        if not e.get('fuer') and not e.get('themen'): fehler(f'{n}: betrifft keine Anlage')
        for i in e.get('fuer') or []:
            if i not in da: fehler(f'{n}: "{i}" gibt es nicht')
        for t in e.get('themen') or []:
            if t not in THEMEN: fehler(f'{n}: Thema "{t}" gibt es nicht')
    drin = {e.get('id') for e in r['ereignisse']}
    if any(x['id'] not in drin for x in d['nachrichten'] if (dt.date.fromisoformat(d['stand']) - dt.date.fromisoformat(x['datum'])).days <= 60): fehler('rueckblick.json ist nicht aktuell: werkzeug/rueckblick.py starten')
tf = lade(os.path.join(W, 'tiefe.json'))
if tf and d:  # Zahlen, Zusammenhaenge, Konkurrenz und Meinungen je Firma
    for i, x in tf['anlagen'].items():
        if i not in da: fehler(f'tiefe.json: "{i}" gibt es nicht')
        if x.get('paar') and x['paar'] not in tf['paare'] or x.get('vergleich') and x['vergleich'] not in tf['vergleiche']: fehler(f'tiefe/{i}: paar oder vergleich fehlt')
        elif x.get('vergleich') and i not in [z['id'] for z in tf['vergleiche'][x['vergleich']]['zeilen']]: fehler(f'tiefe/{i}: steht nicht im eigenen Vergleich')
        if not x['meinungen']['dafuer'] or not x['meinungen']['dagegen']: fehler(f'tiefe/{i}: beide Seiten muessen zu Wort kommen')
        if x['meinungen'].get('privatHinweis') and not x['meinungen'].get('privat'): fehler(f'tiefe/{i}: Hinweis zu privaten Anlegern ohne Aussage')
        if not x['ausblick']['naechstes'].get('firma') and not x['ausblick']['naechstes'].get('markt'): hinweis(f'tiefe/{i}: keine Erwartung fuer das naechste Quartal')
        for j in (x.get('firmen') or {}).get('ids', []):  # Tabelle grosser Firmen: Zahlen kommen aus deren eigener Tiefe
            if j not in tf['anlagen']: fehler(f'tiefe/{i}: "{j}" hat keine eigenen Zahlen')
        for z in (x.get('aehnlich') or {}).get('zeilen', []):
            if len(z) != len(x['aehnlich']['spalten']) + 1: fehler(f'tiefe/{i}: Zeile und Spalten passen nicht')
        if x.get('aehnlich') and i not in [z[0] for z in x['aehnlich']['zeilen']]: fehler(f'tiefe/{i}: steht nicht im eigenen Vergleich')
        for r in x['zahlen']['reihen']:
            for w in r['werte']:
                if len(w) > 2 and w[2] not in ('firma', 'markt'): fehler(f'tiefe/{i}/{r["name"]}: Prognose von wem?')
    for i, l in tf.get('achten', {}).items():
        for e in l:
            if len(e) != 3 or not e[1].startswith('Gutes Zeichen: ') or not e[2].startswith('Schlechtes Zeichen: '): fehler(f'tiefe/achten/{i}: je Punkt Überschrift, "Gutes Zeichen: …" und "Schlechtes Zeichen: …"')
    for a in d['anlagen']:
        if not a.get('ruht') and not 2 <= len(tf.get('achten', {}).get(a['id'], [])) <= 3: fehler(f'tiefe/achten/{a["id"]}: zwei bis drei Punkte')
    for n, x in [*tf['paare'].items(), *tf['vergleiche'].items(), *tf['anlagen'].items()]:
        if not x.get('quellen'): fehler(f'tiefe/{n}: Quellen fehlen')
    for x in tf['paare'].values():
        for i in x['von'] + [j for e in x['kette'] for j in e['ids']]:
            if i not in da: fehler(f'tiefe/paare: "{i}" gibt es nicht')
        for e in x['ereignisse']: tag(e['datum'], 'tiefe/paare')
    for t in d['termine']:
        if t.get('firma') and t['firma'] not in tf['anlagen']: fehler(f'termine/{t["id"]}: firma steht nicht in tiefe.json')
# Alles, was jemand liest: nichts Persoenliches, keine Empfehlung
RAT = r'\b(kaufe?n? jetzt|nicht verkaufen|solltest|sollten Sie|musst du|du musst|empfehl\w*|lohnt sich|am besten|gute Nachricht|Kursziel\w*|dabei ?bleiben|durchhalten|passt zu dir|dein Plan|deinem Plan|geduld\w*|bessere (Wahl|Entscheidung)|guter Weg|günstig bewertet|unterbewertet|überbewertet|Einstiegschance\w*|Kaufgelegenheit\w*|jetzt halten|Analyst\w*|Kurspotenzial\w*)\b'
# Der Hinweis auf KI und „empfiehlt nichts“ steht nur einmal, unten bei „Wissen“ (Ian, 28.12.2026). In den Texten nicht wiederholen
HINWEIS = r'(\b(Texte?|Stimme|App)\b[^.]{0,40}\bmit KI (gemacht|erstellt|geschrieben)|Testversion|\bist (nur )?(eine|unsere) Einschätzung\b|kein(e|en)? (Rat zum|Anlageberatung|Kaufempfehlung|Handlungsempfehlung)|empfiehlt nichts|nichts empfohlen)'
PRIVAT = r'\b(Mama|Mutter|Muttertag|Ian|Mein Tal|Mein Depot|zweiter Kauf|Dein Weg)\b'
for n in ('inhalt.json', 'anlagen.json', 'fakten.json', 'tage.json', 'firmen.json', 'rueckblick.json', 'tiefe.json', 'werkzeug/fest.json', 'manifest.json'):
    for p, t in texte(lade(os.path.join(W, n)) or {}):
        if p.endswith(('.url', 'hinweis')): continue
        if re.search(PRIVAT, t, re.I): fehler(f'{n} {p}: persoenlich? "{t[:80]}"')
        if re.search(RAT, t, re.I): fehler(f'{n} {p}: klingt nach Rat: "{t[:80]}"')
        if 'wissen.ki' not in p and re.search(HINWEIS, t, re.I): fehler(f'{n} {p}: Hinweis steht schon einmal bei Wissen, hier weglassen: "{t[:80]}"')
for n in ('app.js', 'wahl.js', 'extra.js', 'tiefe.js', 'post.js', 'besuch.js', 'sw.js', 'index.html'):
    if 'depot-' in open(os.path.join(W, n), encoding='utf-8').read(): fehler(f'{n}: Speicher-Vorsatz "depot-" gehoert einer anderen Seite')
    if 'localStorage.clear' in open(os.path.join(W, n), encoding='utf-8').read(): fehler(f'{n}: nie den ganzen Speicher loeschen')
code = ''.join(open(os.path.join(W, n), encoding='utf-8').read() for n in ('app.js', 'wahl.js', 'extra.js', 'tiefe.js', 'post.js', 'besuch.js', 'index.html'))
if len(re.findall(HINWEIS, code, re.I)) != 2 or code.count('${kiHinweis}') != 1: fehler('Code: Der Hinweis auf KI gehört genau einmal in die App, unten bei Wissen (kiHinweis in app.js)')
for t in F: print('FEHLER  ', t)
for t in H: print('Hinweis ', t)
print(f'{len(F)} Fehler, {len(H)} Hinweise'); sys.exit(1 if F else 0)

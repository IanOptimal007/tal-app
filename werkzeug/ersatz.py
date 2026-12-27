#!/usr/bin/env python3
"""Erneuert einmal im Monat die Zahlen der Anlagen, die keine Quartalszahlen melden: ETFs, Zinsen, Gold, Silber und Krypto.
Welche Themen wann dran sind und woher die Zahlen kommen, steht in ersatz.json.

python3 werkzeug/ersatz.py lesen [thema …]       zeigt, was dran ist, was dasteht und welche Sätze Zahlen oder Daten enthalten
python3 werkzeug/ersatz.py einbauen neu.json     prüft und baut ein. Bei einem Fehler bleibt alles unverändert

Aufbau von neu.json, je Thema. Was gleich bleibt, fehlt einfach. Gab es keine sichere Quelle oder nichts Neues, steht nur "nichts" mit dem Grund da:
{"krypto": {
  "reihen": [{"anlagen": ["a-bitcoin"], "name": "Fonds", "werte": [["2025", 21.4], ["2026", -7.9]], "einheit": "…", "satz": "…"}],
  "naechstes": {"a-geldmarkt": {"markt": "rund 3 %", "marktHinweis": "bis Juni 2027, Stand 4. Februar"}},
  "saetze": {"alter Satz, ganz genau": "neuer Satz"},      gilt überall im Thema: Texte, Fragen, Tabellen, „Worauf du achten kannst“
  "quellen": {"a-bitcoin": [{"name": "…", "url": "https://…"}]}},
 "edelmetalle": {"nichts": "kein neuer Bericht"}}
Ein Satz, der in mehreren Anlagen steht, wird überall ersetzt. Eine Reihe gilt für alle Anlagen, die bei ihr stehen.
"""
import datetime as dt, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abend import MON, W, ausgabetag, lies, schreib
PLAN = os.path.join(W, 'werkzeug', 'ersatz.json')
ZEITLICH = re.compile(rf'\d|{"|".join(MON)}|zuletzt|gerade|jetzt|Weihnachten', re.I)
NICHT = {'quellen', 'ids', 'datum', 'url', 'von', 'vom', 'namen', 'paar', 'reihen', 'naechstes', 'ereignisse'}

def dran(plan, h): return [k for k, x in plan['themen'].items() if h.month in x['monate'] and x['geprueft'][:7] != h.isoformat()[:7]]

def teile(t, ids):
    """Alles, was zu diesen Anlagen gehört. Paare, die auch andere Anlagen zeigen, bleiben außen vor"""
    for i in ids:
        yield i, t['anlagen'][i]
        yield i, t['achten'].get(i)
    for k in sorted({t['anlagen'][i].get('paar') or '' for i in ids} - {''}):
        if all(x.get('paar') != k or i in ids for i, x in t['anlagen'].items()): yield k, t['paare'][k]

def saetze(o, k=''):
    if k in NICHT: return
    if isinstance(o, dict):
        for a, b in o.items(): yield from saetze(b, a)
    elif isinstance(o, list):
        for b in o: yield from saetze(b, k)
    elif isinstance(o, str): yield o

def tausche(o, neu, war):
    if isinstance(o, dict): return {k: v if k in ('quellen', 'ereignisse') else tausche(v, neu, war) for k, v in o.items()}
    if isinstance(o, list): return [tausche(v, neu, war) for v in o]
    if isinstance(o, str) and o in neu: war.add(o); return neu[o]
    return o

def lesen(nur):
    plan, t = lies(PLAN), lies(os.path.join(W, 'tiefe.json'))
    themen = nur or dran(plan, dt.date.today())
    if not themen: print('ERSATZ-ZAHLEN: nichts zu tun'); return
    for k in themen:
        x = plan['themen'][k]; print(f"\n##### {k}, zuletzt geprüft {x['geprueft']}\nWas: {x['was']}\nWoher:", *x['quellen'], sep='\n  ')
        gleich = {}
        for i in x['anlagen']:
            for r in t['anlagen'][i]['zahlen']['reihen']: gleich.setdefault(json.dumps(r, ensure_ascii=False, sort_keys=True), (r, []))[1].append(i)
        for r, ids in gleich.values(): print(f"REIHE {r['name']} bei {', '.join(ids)} | {r['einheit']} | {json.dumps(r['werte'], ensure_ascii=False)}\n   {r['satz']}")
        for i in x['anlagen']: print('NÄCHSTES', i, json.dumps(t['anlagen'][i]['ausblick']['naechstes'], ensure_ascii=False))
        da = {}
        for i, o in teile(t, x['anlagen']):
            for s in saetze(o):
                if ZEITLICH.search(s): da.setdefault(s, set()).add(i)
        for s, ids in da.items(): print(f"SATZ [{', '.join(sorted(ids))}] {s}")
        print('QUELLEN BISHER', *sorted({q['url'] for i in x['anlagen'] for q in t['anlagen'][i]['quellen']}))

def einbauen(p):
    n, plan, t, probleme, heute = lies(p), lies(PLAN), lies(os.path.join(W, 'tiefe.json')), [], dt.date.today().isoformat()
    for k, x in n.items():
        f = lambda s: probleme.append(f'{k}: {s}')
        thema = plan['themen'].get(k)
        if not thema: f('gibt es nicht'); continue
        ids = thema['anlagen']; geaendert = set()
        if x.get('nichts'):
            if len(x) > 1: f('entweder „nichts“ oder Änderungen')
            thema['geprueft'] = heute; continue
        if not any(x.get(y) for y in ('reihen', 'naechstes', 'saetze')): f('keine Änderung. Dann bitte „nichts“ mit dem Grund'); continue
        for r in x.get('reihen') or []:
            if not r.get('anlagen') or not r.get('werte') or not r.get('satz'): f('eine Reihe braucht anlagen, werte und satz'); continue
            if any(len(w) not in (2, 3, 4) or not isinstance(w[0], str) or isinstance(w[1], bool) or not isinstance(w[1], (int, float)) or len(w) > 2 and w[2] not in ('firma', 'markt') for w in r['werte']) or len(r['werte']) > 5: f(f"{r.get('name')}: höchstens fünf Werte, je [Name, Zahl] oder [Name, Zahl, firma/markt]"); continue
            for i in r['anlagen']:
                da = next((y for y in t['anlagen'][i]['zahlen']['reihen'] if y['name'] == r.get('name')), None) if i in ids else None
                if not da: f(f"{i} hat keine Reihe {r.get('name')} in diesem Thema"); continue
                if da['satz'] == r['satz'] and da['werte'] != r['werte']: print(f"HINWEIS  {i} {r['name']}: neue Zahlen, aber derselbe Satz. Stimmt er noch?")
                alt = dict((w[0], w[1]) for w in da['werte'])
                for w in r['werte']:
                    a = alt.get(w[0])
                    if a and w[1] and not 1 / 3 <= abs(w[1] / a) <= 3: print(f"HINWEIS  {i} {r['name']} {w[0]}: {a} auf {w[1]}, stimmt die Einheit ({da['einheit']})?")
                if da['werte'] != r['werte']: t['anlagen'][i]['vom'] = str(ausgabetag())      # „Seit deinem letzten Besuch“ zeigt es dann als neu
                da.update({y: r[y] for y in ('werte', 'satz', 'einheit') if r.get(y)}); geaendert.add(i)
        for i, y in (x.get('naechstes') or {}).items():
            if i not in ids: f(f'{i} gehört nicht zu diesem Thema'); continue
            t['anlagen'][i]['ausblick']['naechstes'].update(y); geaendert.add(i)
        neu, war = x.get('saetze') or {}, set()
        for i in ids:
            vor = json.dumps([t['anlagen'][i], t['achten'].get(i)])
            t['anlagen'][i] = tausche(t['anlagen'][i], neu, war); t['achten'][i] = tausche(t['achten'].get(i), neu, war)
            if vor != json.dumps([t['anlagen'][i], t['achten'].get(i)]): geaendert.add(i)
        for name, _ in list(teile(t, ids)):
            if name in t['paare']: t['paare'][name] = tausche(t['paare'][name], neu, war)
        for s in set(neu) - war: f(f'diesen Satz gibt es nicht: „{s[:70]}“')
        for i in geaendert:
            q = (x.get('quellen') or {}).get(i) or []
            if not q or any(not y.get('name') or not str(y.get('url')).startswith('https://') for y in q): f(f'{i}: Quelle fehlt'); continue
            urls = {y['url'] for y in q}; a = t['anlagen'][i]
            a['quellen'] = (q + [y for y in a['quellen'] if y['url'] not in urls])[:9]
        thema['geprueft'] = heute
    for s in probleme: print('FEHLER  ', s)
    if probleme: sys.exit(1)
    schreib('tiefe.json', t)
    with open(PLAN, 'w', encoding='utf-8') as d:
        kopf = ',\n  '.join(f'{json.dumps(k)}: {json.dumps(x, ensure_ascii=False)}' for k, x in plan['themen'].items())
        d.write('{\n "hinweis": ' + json.dumps(plan['hinweis'], ensure_ascii=False) + ',\n "themen": {\n  ' + kopf + '\n }\n}\n')
    print('Eingebaut:', ', '.join(n))

if __name__ == '__main__':
    b = sys.argv[1:]
    if b[:1] == ['lesen']: lesen(b[1:])
    elif len(b) == 2 and b[0] == 'einbauen': einbauen(b[1])
    else: sys.exit(__doc__)

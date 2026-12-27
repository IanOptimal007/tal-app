#!/usr/bin/env python3
"""Hilft am Abend, neue Quartalszahlen in tiefe.json einzutragen. Die Nachrichten hängen nicht davon ab.

python3 werkzeug/quartal.py lesen                 zeigt, welche Firmen gemeldet haben und hier noch alt sind, höchstens MAX am Abend
python3 werkzeug/quartal.py zeigen a-sap          zeigt, was zu einer Firma dasteht
python3 werkzeug/quartal.py einbauen neu.json     prüft und baut ein. Bei einem Fehler bleibt tiefe.json unverändert

Aufbau von neu.json, je Firma, alles außer `werte`, `saetze`, `ausblick` und `quellen` darf fehlen:
{"a-sap": {
  "werte": {"Umsatz": ["Dez 26", 10.9], "Gewinn": ["Dez 26", 2.1]},        nur Gemeldetes, je Reihe genau das neue Quartal
  "erwartet": {"Umsatz": [["Mär 27", 10.6, "markt"]]},                     neue Prognosen, "firma" oder "markt". Alte Prognosen verschwinden
  "saetze": {"Umsatz": "…", "Gewinn": "…"},                                zu jeder geänderten Reihe ein neuer Satz
  "ausblick": {"zuletzt": {"erwartet": 10.8, "gemeldet": 10.9}, "naechstes": {"quartal": "bis März 2027", "markt": "10,6"}, "bis": "2027-03-31", "satz": "…", "fragen": […], "andere": "…"},
  "zeile": {"umsatz": 10.9, "plus": 12, "bleibt": 20, "kgv": null},        die Zeile im Vergleich. Was nicht belegt ist, wird null
  "meinungen": {…}, "achten": […],                                         nur wenn sich etwas geändert hat, sonst weglassen
  "quellen": [{"name": "…", "url": "https://…"}]}}                         die Mitteilung der Firma gehört immer dazu
"""
import datetime as dt, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abend import MON, W, ausgabetag, lies, schreib, zuletzt_online
MAX = 5                            # so viele Firmen am Abend, der Rest kommt an den nächsten Abenden dran
SPANNE = 95                        # liegt die nächste Meldung mehr Tage nach dem Quartalsende, war die davor schon
OHNE = 45                          # so viele Tage nach dem Quartalsende wird auch ohne eingetragenen Termin nachgesehen
KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
VIERTEL = re.compile(rf'^({"|".join(KURZ)}) \d\d$')

def ende(x):
    """Der letzte Monat des Quartals, auf das hier noch gewartet wird, etwa „bis Dezember 2026“. `bis` sagt es genau, wo kein Quartal dasteht"""
    b = (x.get('ausblick') or {}).get('bis')
    if b: return dt.date.fromisoformat(b)
    m = re.search(rf'({"|".join(MON)}) (\d{{4}})', ((x.get('ausblick') or {}).get('naechstes') or {}).get('quartal') or '')
    if not m: return None
    j, n = int(m[2]), MON.index(m[1]) + 1
    return dt.date(j + n // 12, n % 12 + 1, 1) - dt.timedelta(days=1)

def offen(t, termine, h):
    """Heute fällig, oder der nächste Termin ist schon einer weiter als die Zahlen hier"""
    aus = {}
    for x in termine:
        i, d = x.get('firma'), dt.date.fromisoformat(x['datum'])
        if i not in t['anlagen'] or i in aus: continue
        e = ende(t['anlagen'][i])
        if d <= h and not x.get('ungefaehr') and (not e or d > e): aus[i] = f'Termin {d}'
        elif e and (d - e).days > SPANNE: aus[i] = f'hier wird noch auf das Quartal bis {e} gewartet, der nächste Termin ist aber erst am {d}'
    for i, x in t['anlagen'].items():
        e = ende(x)
        if i not in aus and e and (h - e).days > OHNE and not any(y.get('firma') == i for y in termine): aus[i] = f'kein Termin eingetragen, das Quartal endete am {e}. Nachsehen, ob schon gemeldet wurde, und den nächsten Termin eintragen'
    return aus

def zeigen(i):
    t = zuletzt_online('tiefe.json'); x = t['anlagen'].get(i)
    if not x: sys.exit(f'{i} hat keine Tiefe')
    print(f'\n{i}')
    for r in x['zahlen']['reihen']: print(f"  Reihe {r['name']} ({r.get('einheit', '')}):", ', '.join(' '.join(map(str, w)) for w in r['werte']), '\n   ', r['satz'])
    print('  ausblick:', json.dumps(x['ausblick'], ensure_ascii=False))
    v = t['vergleiche'].get(x.get('vergleich')) or {}
    print('  zeile:', json.dumps(next((z for z in v.get('zeilen', []) if z['id'] == i), None), ensure_ascii=False), '|', v.get('einheit', 'Umsatz in Milliarden Dollar'), '|', v.get('stand', ''))
    print('  achten:', json.dumps(t['achten'].get(i), ensure_ascii=False)); print('  quellen:', *(q['url'] for q in x['quellen']))

def lesen():
    t = zuletzt_online('tiefe.json'); o = offen(t, zuletzt_online('inhalt.json')['termine'], ausgabetag())
    if not o: print('QUARTALSZAHLEN: nichts zu tun'); return
    rang = [a['id'] for a in lies(os.path.join(W, 'anlagen.json'))['anlagen'] if not a.get('ruht')]; o = {i: o[i] for i in rang if i in o}
    print(f'QUARTALSZAHLEN: {len(o)} Firmen offen, heute die ersten {min(MAX, len(o))}. Rest an den nächsten Abenden:', ', '.join(list(o)[MAX:]) or 'keiner')
    for i in list(o)[:MAX]: zeigen(i); print('  Grund:', o[i])

def einbauen(p):
    n, t, probleme = lies(p), zuletzt_online('tiefe.json'), []
    for i, x in n.items():
        f = lambda s: probleme.append(f'{i}: {s}')
        a = t['anlagen'].get(i)
        if not a: f('hat keine Tiefe'); continue
        for k in ('werte', 'saetze', 'ausblick', 'quellen'):
            if not x.get(k): f(f'{k} fehlt')
        reihen = {r['name']: r for r in a['zahlen']['reihen']}
        for name, neu in (x.get('werte') or {}).items():
            r = reihen.get(name)
            if not r: f(f'Reihe {name} gibt es nicht'); continue
            if len(neu) != 2 or not isinstance(neu[1], (int, float)): f(f'{name}: bitte [Quartal, Zahl]'); continue
            war = [w for w in r['werte'] if len(w) == 2]
            if neu[0] in [w[0] for w in war]: f(f'{name}: {neu[0]} steht schon da'); continue
            if VIERTEL.match(war[-1][0]) and not VIERTEL.match(neu[0]): f(f'{name}: Quartal bitte wie „{war[-1][0]}“ schreiben'); continue
            alt = abs(war[-1][1])
            if alt and not alt / 4 <= abs(neu[1]) <= alt * 4: print(f'HINWEIS  {i} {name}: {war[-1][1]} auf {neu[1]}, stimmt die Einheit ({r.get("einheit")})?')
            if name not in (x.get('saetze') or {}): f(f'{name}: der Satz dazu ist noch alt')
            r['werte'] = (war + [neu])[-max(len(war), 5):] + ((x.get('erwartet') or {}).get(name) or [])
        for name, e in (x.get('erwartet') or {}).items():
            if name not in reihen: f(f'Reihe {name} gibt es nicht'); continue
            if any(len(w) < 3 or w[2] not in ('firma', 'markt') for w in e): f(f'{name}: erwartet braucht firma oder markt'); continue
            if name not in (x.get('werte') or {}): reihen[name]['werte'] = [w for w in reihen[name]['werte'] if len(w) == 2] + e
        for name, s in (x.get('saetze') or {}).items():
            if name in reihen: reihen[name]['satz'] = s
            else: f(f'Reihe {name} gibt es nicht')
        vorher = ende(a); einheit = a['ausblick'].get('einheit')
        a['ausblick'] = {**({'einheit': einheit} if einheit else {}), **(x.get('ausblick') or {})}
        for k in ('satz', 'fragen', 'bis'):
            if not a['ausblick'].get(k): f(f'ausblick: {k} fehlt')
        if vorher and not (ende(a) and ende(a) > vorher): f(f'ausblick.bis muss nach {vorher} liegen. Es ist der letzte Tag des Quartals, das als Nächstes gemeldet wird')
        if x.get('zeile'):
            z = next((z for z in t['vergleiche'].get(a.get('vergleich'), {}).get('zeilen', []) if z['id'] == i), None)
            if z: z.update({k: v for k, v in x['zeile'].items() if k in z})
        if x.get('meinungen'): a['meinungen'] = {**a['meinungen'], **x['meinungen']}
        if x.get('achten'): t['achten'][i] = x['achten']
        a['vom'] = str(ausgabetag())      # daran erkennt „Seit deinem letzten Besuch“ neue Zahlen
        neu = x.get('quellen') or []; urls = {q['url'] for q in neu}
        a['quellen'] = (neu + [q for q in a['quellen'] if q['url'] not in urls])[:8]
    for s in probleme: print('FEHLER  ', s)
    if probleme: sys.exit(1)
    schreib('tiefe.json', t); print('Eingebaut:', ', '.join(n))

if __name__ == '__main__':
    b = sys.argv[1:]
    if b == ['lesen']: lesen()
    elif len(b) == 2 and b[0] == 'zeigen': zeigen(b[1])
    elif len(b) == 2 and b[0] == 'einbauen': einbauen(b[1])
    else: sys.exit(__doc__)

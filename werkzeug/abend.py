#!/usr/bin/env python3
"""Hilft bei der Ausgabe am Abend, damit niemand die ganze inhalt.json lesen oder umschreiben muss.

python3 werkzeug/abend.py lesen [andere-inhalt.json]   zeigt kurz, was drin steht, was fällig ist und was es anderswo schon geprüft gibt
python3 werkzeug/abend.py einbauen neu.json            baut die Änderungen ein, setzt Stand und neuAb, räumt Altes weg

`einbauen` geht immer von der zuletzt veröffentlichten Fassung aus (git HEAD). Man kann neu.json also verbessern und es noch einmal starten.
Aufbau von neu.json, alles außer `ueberschrift` und `tageslage` darf fehlen:
{"ueberschrift": "…", "tageslage": "ruhig",
 "nachrichten": [ganze Nachricht wie in inhalt.json, `wichtig` nennt, für wen es wichtig ist, dann mit kette, siehe README, `wirkung` stuft je Anlage ein: eher gut oder schlecht, `langfristig` sagt, ob sie auf Dauer etwas ändert], "nachrichten_weg": ["n-…"],
 "termine": [{"id": "t-…", nur die geänderten Felder, bei neuen Terminen alle}], "termine_weg": ["t-…"],
 "geaendert": [{…}], "tagebuch": {"datum", "lage", "satz"},
 "woche": {nur sonntags, siehe „Wochenüberblick“ im README: "titel", "kurz", "ereignisse", "zusammen", "blick", "quellen", ohne blick auch "ruhig"},
 "daraus": {nur wenn `lesen` „WAS WURDE DARAUS: FÄLLIG“ zeigt, siehe README: "nachricht": "n-…", "fazit": "ja" | "teils" | "nein" | "offen", "kurz", "passiert", "warum", "quellen"}, "daraus_weg": ["n-…"],
 "lage": [{"ids": ["a-…", "a-…"], "zeile": "…", "zuletzt": "…", "quellen": [{…}], "vielLos": true}]}
"""
import datetime as dt, json, os, subprocess, sys
from zoneinfo import ZoneInfo
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rueckblick
WARTET = 'werkzeug/daraus.json'    # wichtige Nachrichten, die noch auf „Was wurde daraus?“ warten. Die App lädt das nicht
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
WT = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
BLEIBT = {1: 5, 2: 12, 3: 21}      # so viele Tage bleibt eine Nachricht je Gewicht. Danach steht sie noch im Rückblick
MINDESTENS = 6                     # so viele bleiben immer stehen, auch wenn sie älter sind
VIEL_LOS = 7                       # so viele Tage steht „Viel los“ an einer Anlage
WOCHEN = 8                         # so viele Wochenüberblicke bleiben stehen
REIF = 28                          # so viele Tage nach dem Ereignis wird nachgesehen, was aus einer wichtigen Nachricht wurde
VERFALLEN = 75                     # so alt darf sie dafür höchstens werden
JE_WOCHE = 3                       # so oft wird in sieben Tagen höchstens nachgesehen
DARAUS = (12, 90)                  # so viele Ergebnisse bleiben höchstens stehen, und so viele Tage lang
DAMALS = ('id', 'datum', 'gewicht', 'wichtig', 'ueber', 'titel', 'kurz', 'bedeutet', 'wirkung', 'langfristig', 'quellen')   # das bleibt wörtlich aufgehoben
ALT = {'aktie': 30, 'andere': 7}   # so alt darf die Lage werden, bevor sie als fällig gilt

def lies(p): return json.load(open(p, encoding='utf-8'))
def zuletzt_online(n): return json.loads(subprocess.check_output(['git', '-C', W, 'show', f'HEAD:{n}']))
def schreib(n, d):
    with open(os.path.join(W, n), 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, indent=1); f.write('\n')
def ausgabetag():
    """Der Abend, für den geschrieben wird. Wird es nach Mitternacht fertig, zählt noch der Abend davor"""
    return (dt.datetime.now(ZoneInfo('Europe/Berlin')) - dt.timedelta(hours=6)).date()
def tage(a, b): return (dt.date.fromisoformat(str(b)) - dt.date.fromisoformat(str(a))).days
def hoch(n): return 3 if n.get('wichtig') else n['gewicht']      # so wichtig ist es für die, die es am meisten betrifft
def vom(x): return x.get('vom', '2026-12-25')
def sonntag(h): return h - dt.timedelta(days=(h.weekday() + 1) % 7)      # der letzte Sonntag, am Sonntag selbst der heutige

def woche_lesen(d, h):
    s = sonntag(h); da = any(w['datum'] == str(s) for w in d.get('wochen') or [])
    if da or h.weekday() not in (6, 0, 1): print(f'\nWOCHENÜBERBLICK: nichts zu tun' + (f', der vom {s} steht schon' if da else '')); return
    ab = str(s - dt.timedelta(days=6)); print(f'\nWOCHENÜBERBLICK FÄLLIG für {ab} bis {s} (README, „Wochenüberblick“). Schon geprüft aus dieser Woche:')
    for e in zuletzt_online('rueckblick.json')['ereignisse']:
        if ab <= e['datum'] <= str(s): print(' ', e['datum'], '|', e.get('id', 'ohne Nachricht'), '|', e['satz'], '|', *e['fuer'][:4], '|', e['quelle']['url'])
    print('Themen der letzten Wochen (geht eines weiter, dieselbe Kennung unter thema nehmen und in bisher sagen, was daraus wurde):')
    gezeigt = set()
    for w in d.get('wochen') or []:
        for b in w['blick']:
            if b['thema'] not in gezeigt: gezeigt.add(b['thema']); print(f"  {b['thema']} | seit {b['seit']}, zuletzt {w['datum']} | {b['titel']}: {b['warum']} Dagegen: {b['dagegen']} Achten: {b['achten']}")

def damals(n): return {**{k: n[k] for k in DAMALS if k in n}, 'fuer': sorted(n['fuer']), 'themen': sorted(n.get('themen') or {})}
def daraus_faellig(d, wartet, h):
    """Was jetzt nachgesehen werden kann. Zuerst, was viele Anlagen betraf, dann das Älteste. Ergebnisse, die offen waren, kommen genau einmal wieder"""
    if sum(tage(e['geprueft'], h) < 7 for e in d.get('daraus') or []) >= JE_WOCHE: return []
    l = [n for n in wartet if REIF <= tage(n['datum'], h) <= VERFALLEN]
    l += [e['damals'] for e in d.get('daraus') or [] if e['fazit'] == 'offen' and not e.get('nochmal') and tage(e['geprueft'], h) >= REIF]
    return sorted(l, key=lambda n: (-n['gewicht'], -len(n['fuer']) - len(n['themen']), n['datum']))
def daraus_lesen(d, h):
    l = daraus_faellig(d, zuletzt_online(WARTET)['wartet'], h)
    if not l: print('\nWAS WURDE DARAUS: nichts zu tun'); return
    n = l[0]; e = next((e for e in d.get('daraus') or [] if e['damals']['id'] == n['id']), None)
    print(f"\nWAS WURDE DARAUS: FÄLLIG, nur diese eine (README, „Was wurde daraus?“): {n['id']} vom {n['datum']}")
    print('  Damals:', n['titel'], '|', n['kurz'], '|', n['bedeutet'], '| Langfristig:', n['langfristig']['lage'], '|', n['langfristig']['satz'])
    for w in n['wirkung']: print('  Damals', w['lage'], 'für', *w['fuer'], '|', w['satz'])
    print('  Quellen damals:', *(q['url'] for q in n['quellen']))
    if e: print(f"  War am {e['geprueft']} noch offen: {e['passiert']} {e['warum']}")
    orte = set(n.get('ueber') or n['fuer'] + n['themen']); spaeter = [x for x in zuletzt_online('rueckblick.json')['ereignisse'] if x['datum'] > n['datum'] and orte & {*x['fuer'], *x.get('themen', [])}]
    print('  Seitdem hier schon geprüft (kann dazugehören, muss aber nicht):' if spaeter else '  Seitdem steht hier nichts Weiteres dazu.')
    for x in sorted(spaeter, key=lambda x: -len(orte & {*x['fuer'], *x.get('themen', [])}))[:8]: print('   ', x['datum'], '|', x['satz'], '|', x['quelle']['url'])
def daraus_einbauen(n, d, alt, h):
    """Hebt wichtige Nachrichten wörtlich auf und baut ein Ergebnis ein. Gibt zurück, was weiter wartet"""
    probleme, da = [], {e['damals']['id']: e for e in d.get('daraus') or []}
    wartet = {x['id']: x for x in zuletzt_online(WARTET)['wartet']}
    for x in alt.values():
        if hoch(x) == 3 and x['id'] not in da: wartet[x['id']] = damals(x)     # solange sie hier steht, gilt ihre letzte Fassung. Danach ändert sie niemand mehr
    x = n.get('daraus')
    if x:
        i = x.get('nachricht'); frei = {y['id']: y for y in daraus_faellig(d, list(wartet.values()), h)}
        if i not in frei: probleme.append(f'daraus: {i} ist nicht fällig. Nie früher als {REIF} Tage nach dem Ereignis, höchstens {JE_WOCHE} in der Woche')
        else:
            e = {'id': 'was-' + i, 'geprueft': h, **{k: x.get(k) for k in ('fazit', 'kurz', 'passiert', 'warum', 'quellen')}, 'damals': frei[i]}
            if i in da: e['nochmal'] = True
            da[i] = e; wartet.pop(i, None)
    for i in n.get('daraus_weg') or []: wartet.pop(i, None); da.pop(i, None)
    liste = sorted(da.values(), key=lambda e: (e['geprueft'], e['id']), reverse=True)
    if liste or 'daraus' in d: d['daraus'] = [e for e in liste if tage(e['geprueft'], h) <= DARAUS[1]][:DARAUS[0]]
    return probleme, {'wartet': sorted((x for x in wartet.values() if tage(x['datum'], h) <= VERFALLEN), key=lambda x: (x['datum'], x['id']))}

def lesen(andere=None):
    d, h = zuletzt_online('inhalt.json'), ausgabetag(); A = {a['id']: a for a in lies(os.path.join(W, 'anlagen.json'))['anlagen']}
    print(f'AUSGABE FÜR {WT[h.weekday()]}, {h}. Letzter Stand: {d["stand"]}' + (' (schon von heute!)' if d['stand'] == str(h) else ''))
    print('\nNACHRICHTEN (id | Datum | Gewicht | Titel | Satz)')
    for n in d['nachrichten']: print(' ', n['id'], '|', n['datum'], '|', n['gewicht'], '|', *(['wichtig für', *n['wichtig'], '|'] if n.get('wichtig') else []), n['titel'], '|', n['kurz'], '| fällt heute weg' if tage(n['datum'], h) > BLEIBT[hoch(n)] else '', '| ohne kette' if hoch(n) == 3 and not n.get('kette') else '')
    t = sorted(d['termine'], key=lambda x: x['datum'])
    print('\nTERMINE, die jetzt fällig sind: Ergebnis suchen und den nächsten Termin eintragen')
    for x in t:
        if x['datum'] <= str(h): print(' ', x['id'], '|', x['datum'], '|', x['titel'], '|', x.get('ungefaehr') or ('nicht bestätigt' if x.get('unbestaetigt') else 'fest'))
    print('\nTERMINE der nächsten 8 Tage: Datum prüfen, wenn nicht bestätigt')
    for x in t:
        if 0 < tage(h, x['datum']) <= 8: print(' ', x['id'], '|', x['datum'], '|', x['titel'], '|', x.get('ungefaehr') or ('nicht bestätigt' if x.get('unbestaetigt') else 'fest'))
    f = []
    for i, x in d['lage'].items():
        art = 'aktie' if A[i]['gruppe'].startswith('aktie') else 'andere'
        if A[i].get('ruht'): continue   # nicht mehr wählbar, wird nicht mehr erneuert
        if not x['zeile'].startswith('Keine eigenen') and tage(vom(x), h) > ALT[art]: f.append((art == 'aktie', vom(x), i, x['zeile']))
    print(f'\nLAGE, älteste zuerst ({len(f)} fällig, höchstens 12 gezeigt): neu schreiben, wo es Belegtes gibt')
    for _, v, i, z in sorted(f)[:12]: print(' ', i, '|', v, '|', z)
    woche_lesen(d, h); daraus_lesen(d, h)
    print('\nLetzter Satz im Tagebuch:', json.dumps(d['tagebuch'][0], ensure_ascii=False))
    print('\nALLE ANLAGEN (Gruppe: Kennung = Themen)')
    for g in dict.fromkeys(a['gruppe'] for a in A.values()): print(f' g-{g}:', ', '.join(f"{a['id']} ({' '.join(a.get('themen') or [])}{' RUHT' if a.get('ruht') else ''})" for a in A.values() if a['gruppe'] == g))
    if not andere: return
    m = lies(andere); print(f'\n\nSCHON GEPRÜFT IN DER ANDEREN SEITE, Stand {m["stand"]}' + ('' if m['stand'] == str(h) else ' (NICHT VON HEUTE, selbst suchen)'))
    # Nur Sachliches. Alles, was sich dort an eine bestimmte Person richtet, bleibt draußen
    q = lambda e: ' '.join(x['url'] for x in e.get('quellen') or [e.get('quelle')] if x)
    for n in m.get('nachrichten', []): print(f"\n- {n['id']}: {n['titel']}\n  {n['passiert']}\n  Fest steht: {n.get('fest', '')}\n  {q(n)}")
    for n in m.get('beobachtet', []):
        if n['datum'] > d['stand'] or tage(n['datum'], h) <= 1: print(f"\n- {n['id']} ({n['datum']}): {n['titel']}\n  {n['passiert']}\n  Fest steht: {n.get('fest', '')}\n  {q(n)}")
    for e in m.get('rueckblick', []):
        if tage(e['datum'], h) <= 3: print(f"\n- Rückblick {e['datum']}: {e['satz']} {q(e)}")
    print('\nTermine dort:'); hier = {x['id']: x for x in d['termine']}
    for x in m.get('termine', []):
        if x['id'] == 't-kauf': continue
        y = hier.get(x['id']); print(' ', x['id'], '|', x['datum'], '|', x['titel'], '|', 'fehlt hier' if not y else 'gleich' if y['datum'] == x['datum'] else f'HIER ANDERS: {y["datum"]}')

def einbauen(p):
    n, d, h = lies(p), zuletzt_online('inhalt.json'), str(ausgabetag()); probleme = []
    j, m, t = map(int, h.split('-')); d['stand'] = d['neuAb'] = h; d['standText'] = f'{t}. {MON[m - 1]} {j}, spät am Abend'
    d['heute'] = {**d['heute'], 'ueberschrift': n['ueberschrift']}; d['tageslage'] = n['tageslage']
    alt = {x['id']: x for x in d['nachrichten']}
    for x in n.get('nachrichten') or []:
        a = alt.get(x['id'])
        if a and a['titel'] != x['titel']: probleme.append(f'{x["id"]}: neuer Titel, also etwas Neues. Bitte eine neue Kennung nehmen, sonst gilt es bei manchen schon als gelesen'); continue
        alt[x['id']] = {**x, 'datum': a['datum'], **({'seit': a['seit']} if 'seit' in a else {})} if a else {**x, 'seit': h}
    p2, wartet = daraus_einbauen(n, d, alt, h); probleme += p2
    weg = set(n.get('nachrichten_weg') or [])
    da = sorted((x for i, x in alt.items() if i not in weg), key=lambda x: (x.get('seit', x['datum']), hoch(x)), reverse=True)
    d['nachrichten'] = [x for i, x in enumerate(da) if i < MINDESTENS or tage(x['datum'], h) <= BLEIBT[hoch(x)]]
    term = {x['id']: x for x in d['termine']}
    for x in n.get('termine') or []: term[x['id']] = {k: v for k, v in {**term.get(x['id'], {}), **x}.items() if v is not None}
    for i in n.get('termine_weg') or []: term.pop(i, None)
    vorbei = [i for i, x in term.items() if x['datum'] < h]; d['termine'] = sorted((x for i, x in term.items() if i not in vorbei), key=lambda x: x['datum'])
    ids = {x['id'] for x in d['nachrichten'] + d['termine']}
    d['geaendert'] = [x for x in (n.get('geaendert') or []) + d['geaendert'] if tage(x['datum'], h) <= 30 and x['ziel'] in ids]
    if n.get('tagebuch'): d['tagebuch'] = ([n['tagebuch']] + [x for x in d['tagebuch'] if x['datum'] != n['tagebuch']['datum']])[:260]
    if n.get('woche'):
        s = sonntag(dt.date.fromisoformat(h)); alte = [w for w in d.get('wochen') or [] if w['datum'] != str(s)]
        seit = {b['thema']: b['seit'] for w in reversed(alte) for b in w['blick']}   # die jüngste Woche gewinnt, sie trägt das älteste Datum weiter
        w = {'id': f'w-{s}', 'datum': str(s), 'von': str(s - dt.timedelta(days=6)), 'bis': str(s), **{k: v for k, v in n['woche'].items() if k not in ('id', 'datum', 'von', 'bis')}}
        w['blick'] = [{**b, 'seit': seit.get(b['thema'], str(s))} for b in w.get('blick') or []]
        d['wochen'] = sorted([w] + alte, key=lambda x: x['datum'], reverse=True)[:WOCHEN]
    for x in n.get('lage') or []:
        for i in x['ids']:
            if i not in d['lage']: probleme.append(f'lage: {i} gibt es nicht'); continue
            d['lage'][i] = {**{k: v for k, v in x.items() if k != 'ids'}, 'vom': h}
    for x in d['lage'].values():
        if x.get('vielLos') and tage(vom(x), h) > VIEL_LOS: del x['vielLos']
    for x in probleme: print('FEHLER  ', x)
    if probleme: sys.exit(1)
    schreib('inhalt.json', d); schreib(WARTET, wartet); schreib('rueckblick.json', rueckblick.neu(d, zuletzt_online('rueckblick.json')))
    neu = [x['id'] for x in d['nachrichten'] if x.get('seit') == h]
    print(f'Stand {h}. Neu: {", ".join(neu) or "nichts, die App zeigt Ruhe"}. {len(d["nachrichten"])} Nachrichten, {len(d["termine"])} Termine.' + (f' Vorbei und entfernt: {", ".join(vorbei)}' if vorbei else ''))

if __name__ == '__main__':
    if len(sys.argv) >= 2 and sys.argv[1] == 'lesen': lesen(*sys.argv[2:3])
    elif len(sys.argv) == 3 and sys.argv[1] == 'einbauen': einbauen(sys.argv[2])
    else: sys.exit(__doc__)

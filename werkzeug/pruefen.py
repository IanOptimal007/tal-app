#!/usr/bin/env python3
"""Prüft anlagen.json vor jedem Veröffentlichen. Aufruf: python3 werkzeug/pruefen.py   Ende mit 0 = in Ordnung.
Jede Zahl braucht einen Beleg: eine amtliche Quelle oder zwei andere. Wörter, die nach Rat klingen, sind gesperrt.
Ob die Quelle die Zahl wirklich nennt, kann das Programm nicht prüfen. Das bleibt Handarbeit."""
import datetime as dt, json, os, re, sys
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'anlagen.json'), encoding='utf-8'))
F = []
MONATE = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember'
NAMEN = r'S&P 500|Nasdaq-100|STOXX Europe 600'
TAGE = rf'\b\d{{1,2}}\.(?: und \d{{1,2}}\.)? (?:{MONATE})(?: \d{{4}})?'
RAT = (r'\bkauf|\bverkauf(e|en|st|t)\b(?! darf)|\bhalten\b|\bnachkauf|einsteig|aussteig|\bempf[eio]hl|kursziel|lohnt|chance|sollte|\bmusst\b|\bbesser\b|'
       r'\bgut(e|en|er|es)?\b|\bschlecht|\bsicher(e|er|es)?\b|\bgünstig|\bteuer\b|passt zu|\bruhig bleiben|keine sorge|geduld|attraktiv|solide|\bleider\b|erfreulich|\bdein|\bdu\b')
ids = [a['id'] for a in D['anlagen']]
if len(ids) != 20 or len(set(ids)) != 20: F.append(f'{len(set(ids))} verschiedene Anlagen statt 20')
for q, w in D['quellen'].items():
    if not w['url'].startswith('https://') or not w['name']: F.append(f'Quelle {q}: Adresse oder Name fehlt')
benutzt = set()
for a in D['anlagen']:
    if a['art'] not in ('etf', 'aktie') or not a['kurz']: F.append(f'{a["id"]}: art oder kurz fehlt')
    t = a.get('text')
    if not t: continue
    if dt.date.fromisoformat(t['datum']) > dt.date.fromisoformat(D['stand']): F.append(f'{a["id"]}: Datum liegt nach dem Stand')
    if not (t['satz'] and t['passiert'] and t['heisst'] and t['quellen']): F.append(f'{a["id"]}: Text unvollständig')
    if len(t['satz']) > 150: F.append(f'{a["id"]}: satz hat {len(t["satz"])} Zeichen, erlaubt sind 150')
    alles = ' '.join([t['satz'], *t['passiert'], *t['heisst']])
    for m in re.finditer(RAT, alles, re.I): F.append(f'{a["id"]}: klingt nach Rat oder Wertung: „{alles[max(0, m.start() - 25):m.end() + 15]}“')
    if re.search('[—–]', alles): F.append(f'{a["id"]}: Gedankenstrich')
    zahlen = set(re.findall(r'\d+(?:[.,]\d+)*', re.sub(TAGE, '', re.sub(NAMEN, '', alles))))
    for z in zahlen - set(t['belege']): F.append(f'{a["id"]}: Zahl {z} hat keinen Beleg')
    for z in set(t['belege']) - zahlen: F.append(f'{a["id"]}: Beleg {z} kommt im Text nicht vor')
    for z, qs in t['belege'].items():
        if any(q not in D['quellen'] or q not in t['quellen'] for q in qs): F.append(f'{a["id"]}: Beleg {z} nennt eine Quelle, die beim Text fehlt')
        elif len(set(qs)) < 2 and not any(D['quellen'][q].get('amtlich') for q in qs): F.append(f'{a["id"]}: {z} braucht eine amtliche oder zwei Quellen')
    benutzt |= set(t['quellen'])
for q in set(D['quellen']) - benutzt: F.append(f'Quelle {q} wird nicht benutzt')
for f in F: print('FEHLER ', f)
print(f'{len(F)} Fehler, {sum("text" in a for a in D["anlagen"])} Texte geprüft'); sys.exit(bool(F))

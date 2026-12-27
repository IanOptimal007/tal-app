#!/usr/bin/env python3
"""Hält rueckblick.json aktuell. Abends nach dem Ändern von inhalt.json starten, vor stimme.py und pruefen.py.

Übernimmt jede Nachricht aus inhalt.json, damit sie im Rückblick der Anlagen bleibt, wenn sie dort
später verschwindet. Entfernt Ereignisse, die älter als 60 Tage sind.
"""
import datetime as dt, json, os
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAGE = 60

def neu(d, r):
    ab = str(dt.date.fromisoformat(d['stand']) - dt.timedelta(days=TAGE)); jetzt = {n['id']: n for n in d['nachrichten']}
    e = [x for x in r['ereignisse'] if x.get('id') not in jetzt and x['datum'] >= ab]
    for n in jetzt.values():
        if n['datum'] < ab: continue
        x = {'id': n['id'], 'datum': n['datum'], 'satz': n['kurz'], 'fuer': sorted(n['fuer']), 'quelle': n['quellen'][0]}
        if n.get('seit'): x['seit'] = n['seit']      # für „Seit deinem letzten Besuch“
        if n.get('themen'): x['themen'] = sorted(n['themen'])
        e.append(x)
    return {'ereignisse': sorted(e, key=lambda x: (x['datum'], x.get('id', ''), x['fuer']), reverse=True)}

if __name__ == '__main__':
    d = json.load(open(os.path.join(W, 'inhalt.json'), encoding='utf-8')); p = os.path.join(W, 'rueckblick.json')
    r = neu(d, json.load(open(p, encoding='utf-8')))
    with open(p, 'w', encoding='utf-8') as f: json.dump(r, f, ensure_ascii=False, indent=1); f.write('\n')
    print(len(r['ereignisse']), 'Ereignisse')

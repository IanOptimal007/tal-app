#!/usr/bin/env python3
"""Spricht alle Texte der App ein und legt sie als stimme/<pruefsumme>.mp3 ab. Schon vorhandene Texte werden nicht neu gesprochen.
Aufruf im Hauptordner:  pip install --break-system-packages supertonic   und   pip install --break-system-packages --no-deps num2words   und dann   python3 werkzeug/stimme.py
Braucht ffmpeg. Beim ersten Mal laedt es die Stimme (rund 390 MB) von HuggingFace. Klappt das nicht, 5 Minuten warten und wiederholen."""
import json, os, re, subprocess, sys, tempfile, types
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); Z = os.path.join(W, 'stimme')
# F1 bis F5 weiblich, M1 bis M5 maennlich. Bei einer anderen Stimme vorher alle mp3 loeschen
STIMME, TEMPO = 'M4', 1.0
TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
glatt = lambda t: re.sub(r'[\s\u00ad]+', ' ', t).strip()
def summe(t):
    h, g = 0x811c9dc5, 0x01000193
    for x in glatt(t).encode(): h = ((h ^ x) * 0x01000193) & 0xffffffff; g = ((g ^ x) * 0x85ebca6b) & 0xffffffff
    return f'{h:08x}{g:08x}'
def datum(s): j, m, d = map(int, s.split('-')); return f'{d}. {MON[m - 1]} {j}'
def datum_jahr(s, heute): return datum(s) if s[:4] != heute[:4] else datum(s)[:-5]
def sprich(t):
    """Zahlen und Abkuerzungen so ausschreiben, wie man sie sagt"""
    try: import docopt
    except ImportError: sys.modules['docopt'] = types.ModuleType('docopt'); sys.modules['docopt'].docopt = None  # num2words braucht es nur fuer die Kommandozeile
    from num2words import num2words
    z = lambda n, **k: num2words(n, lang='de', **k)
    jahr = lambda n: z(n) if n >= 2000 else z(n, to='year')
    t = re.sub('[„“”‚‘»«]', '', glatt(t)).replace('·', ',').replace('…', '.').replace('S&P 500', 'S und P fünfhundert').replace('S&P', 'S und P').replace('&', ' und ')
    for a, b in (('MSCI', 'M S C I'), ('EURO STOXX', 'Euro Stocks'), ('STOXX', 'Stocks'), ('IMI', 'I M I'), ('SRI', 'S R I'), ('ETPs', 'E T Pehs'), ('ETP', 'E T P'), ('ETNs', 'E T N s'), ('ETN', 'E T N'), ('WTI', 'W T I'), ('MDAX', 'M Dax'), ('TecDAX', 'Teck Dax'), ('BASF', 'B A S F'), ('JPMorgan', 'J P Morgan'), ('GE Vernova', 'G E Wernowa'), ('KfW', 'K F W'), ('BMW', 'B M W'), ('RWE', 'R W E'), ('E.ON', 'E on'), ('AMD', 'A M D'), ('DHL', 'D H L'), ('VW', 'V W'), ('IGBCE', 'I G B C E'), ('HPE', 'H P E'), ('BNSF', 'B N S F'), ('TAP', 'Tap'), ('LVMH', 'L V M H'), ('BYD', 'B Y D'), ('iBonds', 'Ei Bonds'), ('iShares', 'Ei Schährs'), ('ERGO', 'Ergo'), ('RTX', 'R T X'), ('MAN', 'M A N'), ('ex USA', 'ohne U S A'), ('Small Cap', 'Smoll Käp'), ('All Cap', 'Oll Käp'), ('Nike', 'Naiki'), ('Nikes', 'Naikis'), ('McDonald\'s', 'Mäckdonnalds'), ('PayPal', 'Pehpäll'), ('Palantir', 'Pallantier'), ('Procter', 'Prockter'), ('Gamble', 'Gämbel'), ('ACWI', 'A C W I'), ('TSMC', 'T S M C'), ('HSBC', 'H S B C'), ('ASML', 'A S M L'), ('AWS', 'A W S'), ('SAP', 'S A P'), ('ETCs', 'E T C s'), ('ETC', 'E T C'), ('EUWAX', 'Eu-Wax'), ('iOS 27.3.1', 'i O S siebenundzwanzig Punkt drei Punkt eins'), ('km/h', 'Stundenkilometer'), ('KGV', 'K G V'), ('PCs', 'P C s'), ('Epoch AI', 'Epok E I'), ('OpenAI', 'Open E I'), ('Huang', 'Huäng'), ('KI', 'K I'), ('Nasdaq-100', 'Nasdak hundert'), ('Nasdaq', 'Nasdak'), ('Xetra', 'Xetra'), ('YouTube', 'Ju Tjub'), ('Apple', 'Äppel'), ('Google', 'Guhgel'), ('FTSE', 'Futsi'), ('All-World', 'Oll Wörld'), ('€STR', 'Ester'), ('NBC', 'N B C'), ('AA-', 'Doppel A minus'), ('AAA', 'Dreifach A'), ('AA', 'Doppel A'), ('ETFs', 'E T Effs'), ('ETF', 'E T F'), ('EZB', 'E Zett Be'), ('US-', 'U S '), ('USA', 'U S A'), ('World', 'Wörld'), ('DAX', 'Dax'), ('Nvidia', 'Enwidia'), ('z. B.', 'zum Beispiel'), ('%', ' Prozent')): t = re.sub(r'(?<![A-Za-z])' + re.escape(a) + r'(?![a-z])' if a[-1].isalpha() else re.escape(a), b, t)
    def dat(m):
        v = (m.group(1) or '').strip().lower(); n = z(int(m.group(2)), to='ordinal'); return f'{m.group(1) or ""}{n}{"" if v in ("der", "das", "die") else ("r" if not v else "n")} {m.group(3)}'
    t = re.sub(r'\b(\d{1,2})\. bis (?=\d{1,2}\. (?:' + '|'.join(MON) + '))', lambda m: z(int(m.group(1)), to='ordinal') + 'r bis ', t)
    t = re.sub(r'((?:\b\w+ )?)(\d{1,2})\. (' + '|'.join(MON) + ')', lambda m: dat(m) if m.group(1).strip().lower() in ('der', 'am', 'zum', 'vom', 'dem', 'den', '', 'bis') else f'{m.group(1)}{z(int(m.group(2)), to="ordinal")}n {m.group(3)}', t)
    t = re.sub(r'(\d{1,2}):(\d{2}) Uhr', lambda m: f'{z(int(m.group(1)))} Uhr' + (f' {z(int(m.group(2)))}' if int(m.group(2)) else ''), t)
    t = re.sub(r'\b(1[89]\d\d|20\d\d)\b(?!,\d)', lambda m: jahr(int(m.group(1))), t)
    t = re.sub(r'\b\d{1,3}(?:\.\d{3})+\b', lambda m: z(int(m.group(0).replace('.', ''))), t)
    t = re.sub(r'(\d+),(\d+)', lambda m: f'{z(int(m.group(1)))} Komma ' + ' '.join(z(int(c)) for c in m.group(2)), t)
    t = re.sub(r'\b1(?= (Prozent|Komma))', 'ein', t); t = re.sub(r'(?<!\w)[-−](?=\d)', 'minus ', t)
    t = re.sub(r'\d+', lambda m: z(int(m.group(0))), t)
    return t if re.search(r'[.!?:]$', t) else t + '.'
def texte():
    d = json.load(open(os.path.join(W, 'inhalt.json'), encoding='utf-8')); T = json.load(open(os.path.join(W, 'werkzeug', 'fest.json'), encoding='utf-8'))
    T.append(f"Der letzte Stand ist vom {datum(d['stand'])[:-5]}.")
    for n in d['nachrichten']: T += [n[k] for k in ('titel', 'kurz', 'passiert', 'bedeutet')] + list(n['fuer'].values()) + list((n.get('themen') or {}).values()) + [s.get(k) for s in n.get('kette') or [] for k in ('titel', 'weil', 'mehr')] + [w['satz'] for w in n.get('wirkung') or []] + [(n.get('langfristig') or {}).get('satz')] + [datum_jahr(n['datum'], d['stand'])]
    for w in d.get('wochen') or []:
        a, b = datum(w['von'])[:-5], datum(w['bis'])[:-5]
        T += [w['titel'], w['kurz'], w.get('ruhig'), f"{a.split()[0] if w['von'][5:7] == w['bis'][5:7] else a} bis {b}"] + [e[k] for e in w['ereignisse'] for k in ('titel', 'satz')] + [z[k] for z in w['zusammen'] for k in ('titel', 'text')]
        T += [x.get(k) for x in w['blick'] for k in ('titel', 'warum', 'bisher', 'dagegen', 'achten')]
    for e in d.get('daraus') or []:
        m = e['damals']; T += [m['titel'], m['kurz'], m['bedeutet'], m['langfristig']['satz'], e['kurz'], e['passiert'], e['warum'], f"Nachricht vom {datum(m['datum'])}, nachgesehen am {datum(e['geprueft'])}"] + [w['satz'] for w in m['wirkung']]
    for t in d['termine']:
        import datetime as dt
        T += [t[k] for k in ('titel', 'heute', 'zeile', 'worum', 'gut', 'wenigerGut')]
        for tag in {datum(t['datum']), datum_jahr(t['datum'], t['datum'])}:   # mit und ohne Jahr, je nachdem, wann jemand liest
            T.append((t.get('ungefaehr') or f"{TAGE[dt.date.fromisoformat(t['datum']).weekday()]}, {tag}" + (f", {t['uhrzeit']}" if t.get('uhrzeit') else '')) + (' (nicht bestätigt)' if t.get('unbestaetigt') else ''))
    for g in d.get('geaendert') or []: T += [g['vorher'], g['jetzt'], g['warum']]
    anlagen = [{**a, **d['lage'].get(a['id'], {})} for a in json.load(open(os.path.join(W, 'anlagen.json'), encoding='utf-8'))['anlagen']]
    for a in anlagen: T += [a.get(k) for k in ('titel', 'zeile', 'was', 'drin', 'kosten', 'ausschuettung', 'zuletzt', 'schwankt')]
    for e in json.load(open(os.path.join(W, 'rueckblick.json'), encoding='utf-8'))['ereignisse']:
        T += [e['satz']] + [('Stand ' if e.get('stand') else '') + x for x in {datum(e['datum']), datum_jahr(e['datum'], e['datum'])}]
    T += [x['text'] for x in json.load(open(os.path.join(W, 'firmen.json'), encoding='utf-8'))['paare']]
    s, o = d['wissen']['sturm'], d['wissen']['ki']; T += [s['titel'], s['einleitung'], s['schluss'], o['titel']]
    for x in o['teile']: T += [x['titel'], x['text']]
    for r in s['regeln']: T += [r['titel'], r['text']]
    for f in json.load(open(os.path.join(W, 'fakten.json'), encoding='utf-8'))['fakten']: T += [f['titel'], f['text'], f['mitnehmen']]
    tf = json.load(open(os.path.join(W, 'tiefe.json'), encoding='utf-8'))
    for x in tf['paare'].values():
        T += [x['intro'], x['merke']] + [y for e in x['ereignisse'] for y in (datum(e['datum'])[:-5], e['titel'], e['satz'])] + [y for e in x['kette'] for y in (e['titel'], e['text'])]
    for x in tf['vergleiche'].values(): T += [y for l in x['lesen'] for y in l] + ([x['anteil']['titel'], x['anteil']['satz']] if x.get('anteil') else [])
    T += [y for l in (tf.get('achten') or {}).values() for e in l for y in e]
    for x in tf['anlagen'].values():
        a, m = x['ausblick'], x['meinungen']
        T += [x['zahlen'].get('titel')] + [r['satz'] for r in x['zahlen']['reihen']] + [a['satz'], a['andere'], m.get('privat'), m.get('privatHinweis')] + [y for l in a['fragen'] + m['dafuer'] + m['dagegen'] for y in l]
        for k in ('firmen', 'halt'):
            if x.get(k): T += [x[k]['satz']] + [y for l in x[k].get('punkte', []) for y in l]
        T += [y for l in (x.get('aehnlich') or {}).get('lesen', []) for y in l]
    return {summe(t): glatt(t) for t in T if t and glatt(t)}
def main():
    T = texte(); os.makedirs(Z, exist_ok=True); da = {f[:-4] for f in os.listdir(Z) if f.endswith('.mp3')}
    fehlt = [h for h in T if h not in da]; print(f'{len(T)} Texte, {len(fehlt)} neu')
    if fehlt:
        from supertonic import TTS
        tts = TTS(auto_download=True); st = tts.get_voice_style(STIMME)
        for i, h in enumerate(fehlt):
            w, _ = tts.synthesize(sprich(T[h]), voice_style=st, lang='de', total_steps=10, speed=TEMPO, silence_duration=.28)
            with tempfile.TemporaryDirectory() as o:
                p = os.path.join(o, 'a.wav'); tts.save_audio(w, p)
                subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', p, '-af', 'silenceremove=start_periods=1:start_threshold=-46dB,loudnorm=I=-18:TP=-2', '-ar', '32000', '-ac', '1', '-b:a', '56k', os.path.join(Z, h + '.mp3')])
            if i % 20 == 0: print(i, flush=True)
    for h in da - set(T): os.remove(os.path.join(Z, h + '.mp3'))
    json.dump({'stimme': STIMME, 'dateien': sorted(T)}, open(os.path.join(Z, 'liste.json'), 'w'), indent=0); print('fertig')
if __name__ == '__main__':
    if len(sys.argv) > 1: [print(sprich(x)) for x in sys.argv[1:]]
    else: main()

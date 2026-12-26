#!/usr/bin/env python3
"""Mitteilungen am Morgen für die Tal-App. Läuft von selbst über .github/workflows/mitteilungen.yml, ohne KI und ohne Suche.

python3 werkzeug/melden.py vorschau [JJJJ-MM-TT [a-nvidia …]]   zeigt, was an diesem Morgen gemeldet würde, auch für eine bestimmte Auswahl. Braucht keinen Schlüssel, sendet nichts
TALAPP_KEY=… python3 werkzeug/melden.py lauf       neue Anmeldungen abholen. Morgens dazu: bis 8 Uhr warten und, wenn etwas wichtig ist, einmal senden
TALAPP_KEY=… python3 werkzeug/melden.py probe      schickt sofort eine Probe an alle angemeldeten Geräte, mit den Anlagen, die dort gewählt sind

Jedes Gerät bekommt nur, was für seine Anlagen wichtig ist, sonst nichts.
Der Zweig `mitteilungen` enthält die Liste der Geräte mit ihren Anlagen (verschlüsselt), was schon gemeldet wurde und die öffentlichen Schlüssel. Er besteht immer
aus einem einzigen Commit, damit Abgemeldete nicht im Verlauf stehen bleiben. TALAPP_KEY ist ein Secret des Repositorys und gehört NIE in eine Datei
oder Ausgabe. Wird es geändert, müssen sich alle neu anmelden und VAPID und BOX in post.js neu gesetzt werden.
Braucht: pip install pywebpush requests"""
import base64, datetime as dt, hashlib, json, os, re, subprocess, sys, time
from zoneinfo import ZoneInfo
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEITE, ZWEIG = 'https://ianoptimal007.github.io/tal-app/', 'mitteilungen'
KANAELE = [x + '/talapp-3f8b61d0c95e4a27' for x in ('https://ntfy.adminforge.de', 'https://ntfy.hostux.net')]
UHR, SPAETESTENS = 8, 11      # um 8 Uhr, und wenn GitHub den Lauf verspätet startet, noch bis 11 Uhr
MAX_GERAETE = 1000
DIENSTE = r'https://(web\.push\.apple\.com|fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)/'
ORDNUNG = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
jetzt = lambda: dt.datetime.now(ZoneInfo('Europe/Berlin'))
b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
un = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))

# ---- Was ist heute für wen wichtig? Dieselben Regeln wie in app.js (stufeBei und status) ----
def themen(a): return [*(a.get('themen') or []), 'g-' + a['gruppe']]
def trifft(x, a): return any(k in (x.get('fuer') or []) or k in (x.get('themen') or []) for k in (a['id'], *themen(a)))
def wichtig_bei(x, a):
    w = x.get('wichtig')
    if not trifft(x, a): return False
    if isinstance(w, list): return any(k in w for k in (a['id'], *themen(a)))
    if x.get('ueber') and a['id'] not in x['ueber'] and not a['gruppe'].startswith('aktie'): return False      # die Firma steckt nur im ETF
    return x['gewicht'] == 3 if 'gewicht' in x else bool(w)
def wichtiges(d, A, heute, schon=()):
    """Alles, was heute für mindestens eine Anlage wichtig ist, in der Reihenfolge der App: erst Termine, dann Nachrichten, die genaueren zuerst"""
    alter = (heute - dt.date.fromisoformat(d['stand'])).days
    L = [(t, t['heute']) for t in d['termine'] if t['datum'] == str(heute) and not t.get('ungefaehr')]
    if 0 <= alter <= 1:
        neu = sorted((n for n in d['nachrichten'] if (n.get('seit') or n['datum']) >= d['neuAb']), key=lambda n: n['datum'], reverse=True)
        L += [(n, n['kurz']) for n in sorted(neu, key=lambda n: sum(trifft(n, a) for a in A.values()))]
    aus = [{'id': f'{x["id"]} {x["datum"]}', 'satz': satz, 'ziel': '#' + x['id'], 'fuer': [a['id'] for a in A.values() if wichtig_bei(x, a)]} for x, satz in L]
    return [x for x in aus if x['fuer'] and x['id'] not in schon]
def fuer_geraet(w, auswahl, A):
    """Die eine Mitteilung für ein Gerät, oder nichts"""
    m = [x for x in w if set(x['fuer']) & set(auswahl)]
    if not m: return None
    n = [A[i]['titel'] for i in A if i in auswahl and i in m[0]['fuer']]
    wen = n[0] if len(n) == 1 else f'{n[0]} und {n[1]}' if len(n) == 2 else f'{len(n)} deiner Anlagen'
    return f'Wichtig für {wen}', m[0]['satz'] + (' In der App steht noch mehr Wichtiges.' if len(m) > 1 else ''), m[0]['ziel']
def nachricht(titel, satz, ziel):
    # web_push: neuere iPhones zeigen die Mitteilung damit selbst an, alle anderen Geräte über sw.js
    return json.dumps({'web_push': 8030, 'app_badge': '1', 'notification': {'title': titel, 'body': satz, 'lang': 'de', 'navigate': SEITE + ziel, 'icon': SEITE + 'icon-192.png', 'tag': 'tal-app'}}, ensure_ascii=False).encode()

# ---- Schlüssel ----
def schluessel(zweck):
    from cryptography.hazmat.primitives.asymmetric import ec
    s = os.environ.get('TALAPP_KEY', '').strip()
    if len(s) < 32: sys.exit('TALAPP_KEY ist zu kurz, es braucht mindestens 32 zufällige Zeichen')
    if s not in schluessel.da: schluessel.da[s] = hashlib.scrypt(s.encode(), salt=b'tal-app-mitteilungen', n=2**15, r=8, p=1, maxmem=2**26, dklen=32)
    return ec.derive_private_key(int.from_bytes(ableiten(schluessel.da[s], zweck), 'big') % (ORDNUNG - 1) + 1, ec.SECP256R1())
schluessel.da = {}
def ableiten(k, info):
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    return HKDF(hashes.SHA256(), 32, b'tal-app', info).derive(k)
def punkt(k):
    from cryptography.hazmat.primitives import serialization as s
    return b64(k.public_key().public_bytes(s.Encoding.X962, s.PublicFormat.UncompressedPoint))
def oeffne(x):
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    p = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), un(x['k']))
    s = json.loads(AESGCM(ableiten(schluessel(b'box').exchange(ec.ECDH(), p), b'geraet')).decrypt(un(x['n']), un(x['c']), None))
    if not re.match(DIENSTE, s['endpoint']): raise ValueError('unbekannter Push-Dienst')
    if hashlib.sha256(s['endpoint'].encode()).hexdigest() != x['id']: raise ValueError('id passt nicht')
    if not s.get('weg') and not (len(un(s['keys']['p256dh'])) == 65 and len(un(s['keys']['auth'])) == 16): raise ValueError('Schlüssel des Geräts fehlen')
    s['am'] = int(s.get('am') or 0); s['a'] = [i for i in s.get('a') or [] if isinstance(i, str)][:300]
    return s

# ---- Ablage im Zweig `mitteilungen` ----
def git(*a, **k): return subprocess.run(['git', '-C', W, *a], check=True, capture_output=True, **k).stdout
class Ablage:
    def __init__(self):
        r = git('ls-remote', '--heads', 'origin', ZWEIG).split(); self.alt = r[0].decode() if r else ''      # schlägt das fehl, bricht der Lauf ab und nichts geht verloren
        if self.alt: git('fetch', '--depth', '1', 'origin', ZWEIG)
        self.geraete, self.stand = self.lies('geraete.json', []), self.lies('stand.json', {'tag': '', 'gemeldet': []}); self.war = self.bild()
    def lies(self, n, sonst): return json.loads(git('show', f'{self.alt}:{n}')) if self.alt else sonst
    def bild(self):
        return {n: json.dumps(x, ensure_ascii=False, indent=1) + '\n' for n, x in (('geraete.json', self.geraete), ('stand.json', self.stand), ('schluessel.json', {'VAPID': punkt(schluessel(b'vapid')), 'BOX': punkt(schluessel(b'box'))}))}
    def sichern(self):
        b = self.bild()
        if self.alt and b == self.war: return
        baum = git('mktree', input=''.join(f'100644 blob {git("hash-object", "-w", "--stdin", input=t.encode()).decode().strip()}\t{n}\n' for n, t in b.items()).encode()).decode().strip()
        wer = ['-c', 'user.name=Tal-App', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com']
        c = git(*wer, 'commit-tree', baum, '-m', 'Mitteilungen: aktueller Stand').decode().strip()
        git('push', f'--force-with-lease=refs/heads/{ZWEIG}:{self.alt}', 'origin', f'{c}:refs/heads/{ZWEIG}'); self.alt, self.war = c, b

def sammeln(a):
    import requests
    zeilen, gut, neu, anders, weg = [], 0, 0, 0, 0
    for kanal in KANAELE:
        try: r = requests.get(kanal + '/json?poll=1&since=12h', timeout=30); r.raise_for_status(); zeilen += r.text.splitlines(); gut += 1
        except requests.RequestException as e: print('Abgabestelle nicht erreichbar:', kanal.split('/')[2], type(e).__name__)
    post = []
    for z in zeilen:
        try: m = json.loads(z); x = json.loads(m.get('message') or '{}'); post.append({f: str(x[f]) for f in ('id', 'k', 'n', 'c')})
        except (ValueError, KeyError, TypeError, AttributeError): continue
    da, stand = {x['id']: x for x in a.geraete}, {}
    for x in a.geraete:
        try: stand[x['id']] = oeffne(x)['am']
        except Exception: da.pop(x['id'])
    offen = []
    for x in post:
        try: offen.append((oeffne(x), x))
        except Exception: continue      # Unlesbares wird übergangen
    for s, x in sorted(offen, key=lambda p: p[0]['am']):      # die jüngste Meldung eines Geräts zählt
        i = x['id']
        if s['am'] <= stand.get(i, 0): continue
        stand[i] = s['am']
        if s.get('weg'): weg += da.pop(i, None) is not None
        elif i in da: da[i] = x; anders += 1
        elif len(da) < MAX_GERAETE: da[i] = x; neu += 1
        else: print('::warning::Liste ist voll')
    a.geraete = list(da.values()); print(f'{neu} neu, {anders} geändert, {weg} abgemeldet, {len(a.geraete)} Geräte'); return gut

def senden(a, was):
    """was(auswahl) gibt Titel, Satz und Ziel für ein Gerät zurück oder None, dann bekommt es nichts"""
    import requests
    from pywebpush import webpush, WebPushException
    from py_vapid import Vapid02
    v = Vapid02(); v.private_key = schluessel(b'vapid'); weg, ok, still, fehler = set(), 0, 0, {}
    for x in a.geraete:
        try: s = oeffne(x)
        except Exception: weg.add(x['id']); continue
        n = was(s['a'])
        if not n: still += 1; continue
        roh = nachricht(*n)
        for versuch in range(3):
            code = 0
            try:
                webpush({'endpoint': s['endpoint'], 'keys': s['keys']}, roh, vapid_private_key=v, vapid_claims={'sub': 'https://ianoptimal007.github.io'}, ttl=6 * 3600, headers={'Urgency': 'normal'}, timeout=20); ok += 1; break
            except WebPushException as e: code = getattr(e.response, 'status_code', 0) or 0
            except Exception as e: print('Fehler beim Senden:', type(e).__name__)      # ein Gerät hält nie die anderen auf
            if code in (404, 410): weg.add(x['id']); break       # am Gerät ausgeschaltet
            if code and code != 429 and code < 500: fehler[code] = fehler.get(code, 0) + 1; break
            if versuch == 2: fehler[code] = fehler.get(code, 0) + 1
            else: time.sleep(5 * (versuch + 1))
    a.geraete = [x for x in a.geraete if x['id'] not in weg]
    print(f'Gesendet an {ok}, nichts Wichtiges für {still}, entfernt {len(weg)}, Fehler {fehler or "keine"}')
    if fehler: print(f'::warning::Nicht alle Mitteilungen gingen raus: {fehler}')

def inhalt():
    lies = lambda n: json.load(open(os.path.join(W, n), encoding='utf-8'))
    return lies('inhalt.json'), {a['id']: a for a in lies('anlagen.json')['anlagen']}
def lauf():
    t = jetzt()
    if 6 <= t.hour < UHR:
        s = (t.replace(hour=UHR, minute=0, second=0, microsecond=0) - t).total_seconds(); print(f'Warte {s / 60:.0f} Minuten bis {UHR} Uhr', flush=True); time.sleep(s + 1)
    a = Ablage(); da = sammeln(a); t = jetzt(); heute = t.date()
    if UHR <= t.hour < SPAETESTENS and a.stand['tag'] != str(heute):
        d, A = inhalt(); w = wichtiges(d, A, heute, a.stand['gemeldet']); a.stand['tag'] = str(heute)
        if w:
            a.stand['gemeldet'] = (a.stand['gemeldet'] + [x['id'] for x in w])[-200:]
            a.sichern()      # erst merken, dann senden: lieber einmal keine Mitteilung als zwei gleiche
            print('Wichtig heute:', ', '.join(x['id'] for x in w)); senden(a, lambda auswahl: fuer_geraet(w, auswahl, A))
        else: print('Heute ist nichts wichtig, es geht nichts raus.')
    a.sichern()
    if not da: print('::warning::Keine Abgabestelle erreichbar, neue Anmeldungen kommen beim nächsten Lauf')
def probe():
    a = Ablage(); sammeln(a); _, A = inhalt()
    def text(auswahl):
        n = [A[i]['titel'] for i in A if i in auswahl]
        return 'Probe: Die Mitteilungen klappen', 'Du bekommst Bescheid zu: ' + (', '.join(n[:4]) + (f' und {len(n) - 4} mehr' if len(n) > 4 else '') or 'noch keiner Anlage') + '.', '#heute'
    senden(a, text); a.sichern()
def vorschau(tag=None, *auswahl):
    d, A = inhalt(); w = wichtiges(d, A, dt.date.fromisoformat(tag) if tag else jetzt().date())
    if auswahl: print(' | '.join(fuer_geraet(w, auswahl, A) or ['Es ginge nichts raus.'])); return
    print('\n'.join(f'{x["ziel"]}: {x["satz"]} | wichtig für {len(x["fuer"])}: {" ".join(x["fuer"][:12])}{" …" if len(x["fuer"]) > 12 else ""}' for x in w) or 'Nichts wichtig, es ginge nichts raus.')
if __name__ == '__main__':
    b = sys.argv[1] if len(sys.argv) > 1 else ''
    if b == 'vorschau': vorschau(*sys.argv[2:])
    elif b in ('lauf', 'probe'):
        if not os.environ.get('TALAPP_KEY'): print('::notice::TALAPP_KEY ist noch nicht eingerichtet, es passiert nichts.')
        else: (lauf if b == 'lauf' else probe)()
    else: sys.exit(__doc__)

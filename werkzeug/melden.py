#!/usr/bin/env python3
"""Mitteilungen am Morgen für die Tal-App. Läuft von selbst über .github/workflows/mitteilungen.yml, ohne KI und ohne Suche.

python3 werkzeug/melden.py vorschau [JJJJ-MM-TT]   zeigt, was an diesem Morgen gemeldet würde. Braucht keinen Schlüssel, sendet nichts
TALAPP_KEY=… python3 werkzeug/melden.py lauf       neue Anmeldungen abholen. Morgens dazu: bis 8 Uhr warten und, wenn etwas wichtig ist, einmal senden
TALAPP_KEY=… python3 werkzeug/melden.py probe      schickt sofort eine Probe an alle angemeldeten Geräte

Alle Geräte bekommen dieselbe Nachricht. Ob sie zur eigenen Auswahl passt, entscheidet erst das Gerät (sw.js). Die Auswahl ist hier nicht bekannt.
Der Zweig `mitteilungen` enthält die Liste der Geräte (verschlüsselt), was schon gemeldet wurde und die öffentlichen Schlüssel. Er besteht immer
aus einem einzigen Commit, damit Abgemeldete nicht im Verlauf stehen bleiben. TALAPP_KEY ist ein Secret des Repositorys und gehört NIE in eine Datei
oder Ausgabe. Wird es geändert, müssen sich alle neu anmelden und VAPID und BOX in post.js neu gesetzt werden.
Braucht: pip install pywebpush requests"""
import base64, datetime as dt, hashlib, json, os, re, subprocess, sys, time
from zoneinfo import ZoneInfo
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEITE, ZWEIG = 'https://ianoptimal007.github.io/tal-app/', 'mitteilungen'
KANAELE = [x + '/talapp-3f8b61d0c95e4a27' for x in ('https://ntfy.adminforge.de', 'https://ntfy.hostux.net')]
UHR, SPAETESTENS = 8, 11      # um 8 Uhr, und wenn GitHub den Lauf verspätet startet, noch bis 11 Uhr
MAX_GERAETE, MAX_BYTES = 1000, 3800
DIENSTE = r'https://(web\.push\.apple\.com|fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)/'
ORDNUNG = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
jetzt = lambda: dt.datetime.now(ZoneInfo('Europe/Berlin'))
b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
un = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))

# ---- Was ist heute wichtig? Dieselbe Regel wie „Heute wichtig“ in app.js (status) ----
def wichtiges(d, heute, schon=()):
    alter = (heute - dt.date.fromisoformat(d['stand'])).days; L = []
    for t in d['termine']:
        if t['datum'] == str(heute) and t.get('wichtig') and not t.get('ungefaehr'): L.append((t, t['titel'], t['heute']))
    if 0 <= alter <= 1:
        neu = [n for n in d['nachrichten'] if n['gewicht'] == 3 and (n.get('seit') or n['datum']) >= d['neuAb']]
        L += [(n, n['titel'], n['kurz']) for n in sorted(neu, key=lambda n: n['datum'], reverse=True)]
    return [{'t': titel, 's': satz, 'z': '#' + x['id'], 'f': [*(x.get('fuer') or []), *(x.get('themen') or [])], 'id': f'{x["id"]} {x["datum"]}'}
            for x, titel, satz in L if f'{x["id"]} {x["datum"]}' not in schon]
def nachricht(w):
    w = [{k: x[k] for k in 'tszf'} for x in w]
    while True:
        n = {'title': 'Heute ist etwas wichtig', 'body': 'Schau nach, ob es deine Anlagen betrifft.', 'lang': 'de', 'navigate': SEITE + '#heute', 'icon': SEITE + 'icon-192.png', 'tag': 'tal-app', 'data': {'w': w}}
        # web_push und mutable: neuere iPhones zeigen notfalls title und body, wenn sw.js nicht antwortet
        roh = json.dumps({'web_push': 8030, 'mutable': True, 'notification': n}, ensure_ascii=False, separators=(',', ':')).encode()
        if len(roh) <= MAX_BYTES: return roh
        lang = [x for x in w if x['s']]
        if lang: lang[-1]['s'] = ''
        else: w = []      # viel zu viel auf einmal: dann nur der allgemeine Satz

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
    zeilen, gut, neu, weg = [], 0, 0, 0
    for kanal in KANAELE:
        try: r = requests.get(kanal + '/json?poll=1&since=12h', timeout=30); r.raise_for_status(); zeilen += r.text.splitlines(); gut += 1
        except requests.RequestException as e: print('Abgabestelle nicht erreichbar:', kanal.split('/')[2], type(e).__name__)
    post = []
    for z in zeilen:
        try: m = json.loads(z); x = json.loads(m.get('message') or '{}'); post.append((m.get('time', 0), {f: str(x[f]) for f in ('id', 'k', 'n', 'c')}))
        except (ValueError, KeyError, TypeError, AttributeError): continue
    da = {x['id']: x for x in a.geraete}; letzte = {}
    for zeit, x in sorted(post, key=lambda p: p[0]): letzte.setdefault(x['id'], []).append(x)
    for i, liste in letzte.items():
        for x in reversed(liste):          # die jüngste echte Meldung eines Geräts zählt, Unlesbares wird übergangen
            try: s = oeffne(x)
            except Exception: continue
            if s.get('weg'): weg += da.pop(i, None) is not None
            elif i not in da:
                if len(da) < MAX_GERAETE: da[i] = x; neu += 1
                else: print('::warning::Liste ist voll')
            break
    a.geraete = list(da.values()); print(f'{neu} neu, {weg} abgemeldet, {len(a.geraete)} Geräte'); return gut

def senden(a, roh):
    import requests
    from pywebpush import webpush, WebPushException
    from py_vapid import Vapid02
    v = Vapid02(); v.private_key = schluessel(b'vapid'); weg, ok, fehler = set(), 0, {}
    for x in a.geraete:
        try: s = oeffne(x)
        except Exception: weg.add(x['id']); continue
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
    print(f'Gesendet an {ok}, entfernt {len(weg)}, Fehler {fehler or "keine"}')
    if fehler: print(f'::warning::Nicht alle Mitteilungen gingen raus: {fehler}')

def inhalt():
    with open(os.path.join(W, 'inhalt.json'), encoding='utf-8') as f: return json.load(f)
def lauf():
    t = jetzt()
    if 6 <= t.hour < UHR:
        s = (t.replace(hour=UHR, minute=0, second=0, microsecond=0) - t).total_seconds(); print(f'Warte {s / 60:.0f} Minuten bis {UHR} Uhr', flush=True); time.sleep(s + 1)
    a = Ablage(); da = sammeln(a); t = jetzt(); heute = t.date()
    if UHR <= t.hour < SPAETESTENS and a.stand['tag'] != str(heute):
        w = wichtiges(inhalt(), heute, a.stand['gemeldet']); a.stand['tag'] = str(heute)
        if w:
            a.stand['gemeldet'] = (a.stand['gemeldet'] + [x['id'] for x in w])[-200:]
            a.sichern()      # erst merken, dann senden: lieber einmal keine Mitteilung als zwei gleiche
            print('Wichtig heute:', ', '.join(x['id'] for x in w)); senden(a, nachricht(w))
        else: print('Heute ist nichts wichtig, es geht nichts raus.')
    a.sichern()
    if not da: print('::warning::Keine Abgabestelle erreichbar, neue Anmeldungen kommen beim nächsten Lauf')
def probe():
    a = Ablage(); sammeln(a); d = inhalt(); A = [x['id'] for x in json.load(open(os.path.join(W, 'anlagen.json'), encoding='utf-8'))['anlagen']]
    # Eine echte Nachricht aus der App, als wäre sie heute neu. So prüft die Probe auch die Auswahl auf dem Gerät
    n = max(d['nachrichten'], key=lambda n: (n['gewicht'], n['datum']))
    senden(a, nachricht([{'t': n['titel'], 's': 'Probe: ' + n['kurz'], 'z': '#' + n['id'], 'f': [*n['fuer'], *(n.get('themen') or [])]}])); a.sichern()
def vorschau(tag=None):
    w = wichtiges(inhalt(), dt.date.fromisoformat(tag) if tag else jetzt().date())
    print('\n'.join(f'{x["z"]}: {x["t"]} | {x["s"]} | für {", ".join(x["f"])}' for x in w) or 'Nichts wichtig, es ginge nichts raus.')
    if w: print(len(nachricht(w)), 'Bytes')
if __name__ == '__main__':
    b = sys.argv[1] if len(sys.argv) > 1 else ''
    if b == 'vorschau': vorschau(*sys.argv[2:3])
    elif b in ('lauf', 'probe'):
        if not os.environ.get('TALAPP_KEY'): print('::notice::TALAPP_KEY ist noch nicht eingerichtet, es passiert nichts.')
        else: (lauf if b == 'lauf' else probe)()
    else: sys.exit(__doc__)

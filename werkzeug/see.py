#!/usr/bin/env python3
"""Malt den Platzhalter für den See (Runde 1). Aufruf: python3 werkzeug/see.py   Braucht numpy und pillow."""
import os
import numpy as np
from PIL import Image, ImageFilter
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bilder')

def farbe(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def verlauf(t, stufen):
    p = [s[0] for s in stufen]; c = np.array([farbe(s[1]) for s in stufen])
    return np.stack([np.interp(t, p, c[:, k]) for k in range(3)], -1).astype(np.float32)
def rauschen(x, r, oktaven, start, rau=.5):
    y = np.zeros_like(x); a = 1.0
    for o in range(oktaven):
        f = start * 2 ** o; g = r.uniform(-1, 1, int(f * 4) + 8)
        p = (x + 1) * f; i = p.astype(int); t = p - i; t = t * t * (3 - 2 * t)
        y += a * (g[i] * (1 - t) + g[i + 1] * t); a *= rau
    return y

def male(name, w, h, horizont, sonne, mass, saat):
    r = np.random.default_rng(saat)
    hz = int(h * horizont)
    x = np.arange(w) / mass                     # gleiche Berge in beiden Formaten
    y = np.arange(hz)[:, None] / hz
    land = np.repeat(verlauf(y[:, 0], [(0, '#1f4454'), (.24, '#376473'), (.44, '#7d9fa6'), (.60, '#d8c9b8'), (.72, '#f2cfae'), (1, '#f6d9bd')])[:, None], w, 1)
    d = np.hypot((np.arange(w)[None] - sonne * w) / mass, (np.arange(hz)[:, None] - hz * .66) / mass * 1.5)
    land += (np.exp(-(d / .42) ** 2) * .55)[..., None] * (farbe('#ffe6c4') - land)
    ebenen = [(.300, .085, 1.6, '#a9bcc0', 5), (.225, .080, 2.1, '#7f9ea7', 5), (.150, .066, 2.7, '#537985', 6), (.086, .046, 3.4, '#2f5563', 6), (.030, .022, 4.2, '#173843', 6)]
    zeile = np.arange(hz)[:, None]
    for n, (hoehe, ausschlag, f, c, okt) in enumerate(ebenen):
        k = hoehe + ausschlag * rauschen(x, r, okt, f, .47)
        if n == 1: k += .10 * np.exp(-((x - sonne * w / mass + .52) / .26) ** 2)
        if n == 4:                              # Baumreihe am Ufer
            k += .020 * np.abs(((x * 95 + rauschen(x, r, 3, 30)) % 1) - .5) * (1 + rauschen(x, r, 2, 20)) + .008
            k += .035 * np.clip(np.abs(x - sonne * w / mass) - .22, 0, 1)
        k = np.maximum(k, .004) * mass
        deckt = np.clip(zeile - (hz - k)[None], 0, 1)[..., None]
        tiefe = np.clip((zeile - (hz - k)[None]) / np.maximum(k, 1)[None], 0, 1)[..., None]
        dunst = (.85 - .15 * n) * tiefe ** 1.6 if n < 4 else tiefe * .10
        land += deckt * (farbe(c) + dunst * (farbe('#e9d9c8') - farbe(c)) - land)
    # Wasser: Spiegelbild, nach vorn dunkler und unruhiger
    n = h - hz; t = np.arange(n) / n
    quelle = np.clip(hz - 1 - np.arange(n) * min(1.0, (hz - 1) / n) * 1.0, 0, hz - 1).astype(int)
    weich = np.asarray(Image.fromarray(np.clip(land, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(mass * .0022)), np.float32)
    wasser = np.empty((n, w, 3), np.float32); sp = np.arange(w)
    feld = np.asarray(Image.fromarray((r.random((n // 3 + 2, 60)) * 255).astype(np.uint8)).resize((w, n), Image.BICUBIC), np.float32) / 255 - .5
    for i in range(n):
        q = np.clip(quelle[i] + (feld[i] * mass * .055 * (t[i] + .06)), 0, hz - 1).astype(int)
        wasser[i] = weich[q, sp]
    tief = (.16 + .74 * np.clip(t * 1.35, 0, 1) ** .8)[:, None, None]
    wasser += tief * (farbe('#0d2b35') - wasser)
    wasser += (np.exp(-(t / .02) ** 2) * .16)[:, None, None] * (farbe('#e6d6c6') - wasser)
    bild = np.concatenate([land, wasser])
    bild += r.normal(0, 1.5, bild.shape[:2])[..., None]
    Image.fromarray(np.clip(bild, 0, 255).astype(np.uint8)).save(os.path.join(ZIEL, name), quality=84, method=6)
male('see-breit.webp', 2400, 1500, .69, .40, 1380, 11)
male('see-hoch.webp', 1200, 2100, .56, .58, 1200, 11)

#!/usr/bin/env python3
"""Malované obrázky příběhů (národy mají od 30. 12. 2026 přímo záběry svých osad, viz build_thumbs.py) → media/art/<jméno>.webp (1000×625) a media/art/s/<jméno>.webp (560×350)

Předlohou jsou záběry našich vlastních osad (scripts/art/shot.cjs podle scripts/art/jobs.json), takže stavby, proporce, světlo i krajina odpovídají
osadám národů, o kterých příběh je. Skript je překreslí jako kvaš: anizotropní Kuwaharův filtr skládá tahy štětce ve směru tvarů, tenký štětec vrátí kmeny, tyče a došky, světlost se srovná do několika vrstev,
barvy se ztlumí a hrany dostanou tenkou tmavou linku. Nejsou to fotografie a nic z nich nepochází.

    python3 -m http.server 8765 &                                             # z kořene repozitáře
    node scripts/art/shot.cjs 8765 ZABERY scripts/art/jobs.json               # asi minuta na záběr
    python3 scripts/build_art.py ZABERY [jméno …]                             # potřebuje numpy, scipy a opencv
"""
import json, os, sys, multiprocessing as mp
import cv2, numpy as np
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'media/art')

s2l = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
l2s = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)
A1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]]); A2 = np.array([[.2104542553, .793617785, -.0040720468], [1.9779984951, -2.428592205, .4505937099], [.0259040371, .7827717662, -.808675766]])
B1 = np.linalg.inv(A1); B2 = np.linalg.inv(A2)
oklab = lambda rgb: np.cbrt(np.clip(rgb, 0, None) @ A1.T) @ A2.T
linear = lambda lab: ((lab @ B2.T) ** 3) @ B1.T

def strokes(lab, radius, q=8, bins=8):
    """tahy štětce: z osmi výsečí kolem bodu vyhraje ta nejklidnější; výseče jsou protažené po směru tvaru"""
    L = lab[..., 0].astype(np.float32); gx = cv2.Sobel(L, cv2.CV_32F, 1, 0); gy = cv2.Sobel(L, cv2.CV_32F, 0, 1); s = .6 * radius
    E = cv2.GaussianBlur(gx * gx, (0, 0), s); G = cv2.GaussianBlur(gy * gy, (0, 0), s); F = cv2.GaussianBlur(gx * gy, (0, 0), s); d = np.sqrt((E - G) ** 2 + 4 * F * F)
    phi = np.arctan2(2 * F, E - G) / 2 + np.pi / 2; along = np.clip((d / (E + G + 1e-9) * 3).round().astype(int), 0, 2); turn = ((phi % np.pi) / np.pi * bins).round().astype(int) % bins
    src = lab.astype(np.float32); sq = src * src; out = np.zeros_like(src)
    for a in range(3):
        e = 1 + a * .6; rx, ry = radius * e, radius / e; R = int(np.ceil(rx * 1.6)) + 1; yy, xx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32)
        for b in range(bins if a else 1):
            m = (along == a) & ((turn == b) if a else True)
            if not m.any(): continue
            t = np.pi * b / bins; u = (xx * np.cos(t) + yy * np.sin(t)) / rx; v = (-xx * np.sin(t) + yy * np.cos(t)) / ry; rr = np.hypot(u, v); ang = np.arctan2(v, u); g = np.exp(-rr ** 2 * 1.6) * (rr < 1.5)
            num = np.zeros((int(m.sum()), 3), np.float32); den = np.zeros(int(m.sum()), np.float32)
            for k in range(8):
                w = g * np.clip(1.25 - np.abs((ang - k * np.pi / 4 + np.pi) % (2 * np.pi) - np.pi) / (np.pi / 4), 0, 1); w = (w / w.sum())[::-1, ::-1]
                me = cv2.filter2D(src, -1, w, borderType=cv2.BORDER_REFLECT); va = cv2.filter2D(sq, -1, w, borderType=cv2.BORDER_REFLECT) - me * me
                ww = 1 / (1 + (np.sqrt(np.clip(va[m], 0, None)).sum(1) * 60) ** q); num += me[m] * ww[:, None]; den += ww
            out[m] = num / den[:, None]
    return out
def layers(L, n, soft=.45):
    x = L * n; f = np.floor(x); r = np.clip((x - f - .5) / soft + .5, 0, 1); return (f + r * r * (3 - 2 * r)) / n
def outline(L, z=1):
    """tenká linka na výrazných hranách; drobné skvrny se zahodí, aby trávník nebyl tečkovaný"""
    a = cv2.GaussianBlur(L, (0, 0), z); b = cv2.GaussianBlur(L, (0, 0), 1.6 * z); D = 17 * a - 16 * b; e = np.clip(np.where(D >= .3, 1, 1 + np.tanh(12 * (D - .3))), 0, 1)
    lb, _ = nd.label(e < .6, np.ones((3, 3))); keep = np.bincount(lb.ravel()) > 90 * z * z; keep[0] = False; return cv2.GaussianBlur(np.where(keep[lb], e, 1).astype(np.float32), (0, 0), .6 * z)
def paint(rgb, tones=14, chroma=.88, ink=.12, lift=.08, light=.93, fine=1):
    """velký štětec na plochy a tenký na to, co by velký smazal: kmeny, tyče, větve, došky, odlesky na vodě"""
    lab = oklab(s2l(rgb)); k = light / np.percentile(lab[..., 0], 99.2); lab = lab * k; z = rgb.shape[1] / 1600; a = strokes(strokes(lab, 5.6 * z * fine), 3.1 * z * fine); f = strokes(lab, 2.6 * z * min(1, fine * 1.5), q=6)
    d = np.abs(f - a); d = (d[..., 0] + .6 * np.hypot(d[..., 1], d[..., 2])).astype(np.float32); m = np.clip((cv2.GaussianBlur(d, (0, 0), 1.2 * z) - .018) / .05, 0, 1) * .75; m = m * m * (3 - 2 * m); a = a + (f - a) * m[..., None]; L = a[..., 0]
    L2 = lift + (1 - lift) * (.62 * L + .38 * layers(L, tones)); L2 = L2 * (1 - ink * (1 - outline(L, z)) * (1 - m)); C = np.hypot(a[..., 1], a[..., 2]); c = chroma * np.minimum(1, .13 / np.maximum(C, 1e-6)) ** .35; c = c * (1 - np.clip((a[..., 1] * .8 - a[..., 2]) / .05, 0, 1) * (.12 + .38 * np.clip((a[..., 1] + .018) / .025, 0, 1)))      # fialová a růžová z večerní oblohy ztichne nejvíc, čistá modrá jen málo (jinak je denní obloha břidlicová)
    a[..., 0] = L2; a[..., 1] *= c; a[..., 2] *= c; a[..., 1:] += np.clip(1 - L2 / .45, 0, 1)[..., None] * np.array([-.012, -.004], np.float32)
    return np.clip(l2s(np.clip(linear(a), 0, 1)), 0, 1).astype(np.float32)
def put(img, name, w, q):
    h = round(w * img.shape[0] / img.shape[1]); x = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA); x = x + .35 * (x - cv2.GaussianBlur(x, (0, 0), .8))
    p = os.path.join(OUT, name + '.webp'); os.makedirs(os.path.dirname(p), exist_ok=True); cv2.imwrite(p, (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q]); return os.path.getsize(p) // 1024
def ship(img):
    """loď do příběhu o Kolumbovi: replika Santa Marie (Xrzt, CC BY-SA 4.0) v protisvětle a s odrazem na hladině"""
    s = cv2.imread(os.path.join(ROOT, 'media/ship-santamaria.webp'), cv2.IMREAD_UNCHANGED)[..., [2, 1, 0, 3]].astype(np.float32) / 255; s[:40, 285:, 3] = 0; H, W = img.shape[:2]; w = int(W * .15); s = cv2.resize(s, (w, round(w * s.shape[0] / s.shape[1])), interpolation=cv2.INTER_AREA); h = s.shape[0]
    a = s[..., 3:]; c = s[..., :3] * np.array([.80, .62, .62]) + np.array([.10, .07, .09]); x, y = int(W * .30), int(H * .545); out = img.copy(); m = out[y:y + h // 2, x:x + w]; f = cv2.resize(np.concatenate([c, a], 2)[::-1], (w, h // 2)); f = cv2.GaussianBlur(f, (0, 0), 2.2); k = f[..., 3:] * np.linspace(.5, 0, h // 2)[:, None, None]
    out[y:y + h // 2, x:x + w] = m * (1 - k) + f[..., :3] * .8 * k; t = out[y - h + 3:y + 3, x:x + w]; out[y - h + 3:y + 3, x:x + w] = t * (1 - a) + c * a; return out.astype(np.float32)
def one(a):
    src, j = a; f = os.path.join(src, j['o'] + '.png')
    if not os.path.exists(f): return j['o'] + ': chybí záběr'
    cv2.setNumThreads(1); raw = cv2.imread(f)[..., ::-1].astype(np.float32) / 255; img = paint(ship(raw) if j.get('ship') else raw, light=j.get('light', .93), chroma=j.get('chroma', .88), lift=j.get('lift', .08), fine=j.get('fine', 1)); kb = [put(img, j['o'], 1000, 84), put(img, 's/' + j['o'], 560, 82)]
    if j.get('band'): y = int(j['band'] * img.shape[0]); kb.append(put(img[y:y + round(img.shape[1] * .17)], 'b/' + j['o'], 1000, 84))
    return f"{j['o']} {kb} kB"
if __name__ == '__main__':
    src, only = sys.argv[1], sys.argv[2:]; jobs = [j for j in json.load(open(os.path.join(ROOT, 'scripts/art/jobs.json'))) if not only or j['o'] in only]
    with mp.Pool(3) as p:
        for r in p.imap(one, [(src, j) for j in jobs]): print(r, flush=True)

#!/usr/bin/env python3
"""Obrázky příběhů → media/story/<id>.webp (1000×625) a media/story/s/<id>.webp (560×350)

Jsou to záběry našich vlastních 3D osad bez překreslení a filtrů: která osada, denní doba a natočení k příběhu patří, říká scripts/art/jobs.json.
Jediná výjimka je Kolumbus: do záběru moře a pobřeží je vložená loď z fotografie repliky (Xrzt, CC BY-SA 4.0), proto má obrázek stejnou licenci.

    python3 -m http.server 8765 &                                             # z kořene repozitáře
    node scripts/art/shot.cjs 8765 ZABERY scripts/art/jobs.json               # asi půl minuty na záběr
    python3 scripts/build_stories.py ZABERY [id …]                            # potřebuje numpy a Pillow
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def ship(im):
    """replika Santa Marie v protisvětle a s odrazem na hladině"""
    W, H = im.size; img = np.asarray(im, np.float32) / 255; s = np.asarray(Image.open(R + '/media/ship-santamaria.webp').convert('RGBA')).copy(); s[:40, 285:, 3] = 0          # utržený kus lana vedle stěžně
    w = int(W * .15); h = round(w * s.shape[0] / s.shape[1]); s = np.asarray(Image.fromarray(s).resize((w, h), Image.LANCZOS), np.float32) / 255
    a = s[..., 3:]; c = s[..., :3] * [.80, .62, .62] + [.10, .07, .09]; x, y = int(W * .30), int(H * .545); out = img.copy(); m = out[y:y + h // 2, x:x + w]
    f = np.concatenate([c, a], 2)[::-1]; f = np.asarray(Image.fromarray((np.clip(f, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((w, h // 2)).filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255
    k = f[..., 3:] * np.linspace(.5, 0, h // 2)[:, None, None]; out[y:y + h // 2, x:x + w] = m * (1 - k) + f[..., :3] * .8 * k
    t = out[y - h + 3:y + 3, x:x + w]; out[y - h + 3:y + 3, x:x + w] = t * (1 - a) + c * a; return Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8))

if __name__ == '__main__':
    src, only = sys.argv[1], sys.argv[2:]; os.makedirs(R + '/media/story/s', exist_ok=True)
    for j in json.load(open(R + '/scripts/art/jobs.json')):
        if only and j['o'] not in only: continue
        im = Image.open(f"{src}/{j['o']}.png").convert('RGB'); im = ship(im) if j.get('ship') else im; kb = []
        for d, size, q in (('', (1000, 625), 86), ('s/', (560, 350), 84)): p = f"{R}/media/story/{d}{j['o']}.webp"; im.resize(size, Image.LANCZOS).save(p, quality=q, method=6); kb.append(os.path.getsize(p) // 1024)
        print(j['o'], kb, 'kB')

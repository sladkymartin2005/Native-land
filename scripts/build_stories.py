#!/usr/bin/env python3
"""Obrázky příběhů → media/story/<id>.webp (1000×625) a media/story/s/<id>.webp (560×350)

Příběh, který není přímo o osadě, má skutečnou fotografii kraje nebo zvířat, o kterých vypráví (přání majitele 30. 12. 2026).
Jen volná díla (public domain a CC0), bez lidí, cest a staveb; autor, místo a odkaz jsou v data/land.json pod "stories".
Fotky mají jméno příběhu (kun.jpg …), PHOTO říká výřez a barvy; barvy sjednocuje stejně jako u krajin scripts/grade_lands.py.

    python3 scripts/build_stories.py fotky SLOZKA [id …]                      # potřebuje numpy, Pillow a opencv-python-headless

Příběhy o městě nebo vesnici (Povstání Pueblanů, Pád Tenochtitlánu) mají záběr naší 3D osady bez překreslení a filtrů: která osada,
denní doba a natočení k příběhu patří, říká scripts/art/jobs.json.

    python3 -m http.server 8765 &                                             # z kořene repozitáře
    node scripts/art/shot.cjs 8765 ZABERY scripts/art/jobs.json               # asi půl minuty na záběr
    python3 scripts/build_stories.py ZABERY [id …]                            # potřebuje Pillow
"""
import glob, json, os, sys
from PIL import Image, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# fotografie: střed výřezu vodorovně a svisle (0–1), šířka výřezu (0–1), odchylky barev pro grade() z grade_lands.py; turn = srovnání obzoru ve stupních
PHOTO = {
    'kun': (.49, .56, .84), 'bizoni': (.5, .5, .9), 'slzy': (.5, .5, 1), 'sacagawea': (.5, .44, 1), 'nezperce': (.5, .5, 1), 'dlouhypochod': (.5, .40, 1),
    'thule': (.5, 0, 1), 'stezkasmrti': (.31, .47, .62), 'kolumbus': (.5, .36, .84, dict(turn=1.1)),
    'sajeni': (.5, .40, 1), 'lenape': (.5, .46, 1), 'cernehory': (.45, .42, .95), 'navraty': (.5, .45, 1),
}
SIZES = ('', (1000, 625), 86), ('s/', (560, 350), 84)

def photo(im, x, y, w, ex):
    from grade_lands import grade
    ex = dict(ex); r = ex.pop('turn', 0)
    if r: m = round(im.width * abs(r) * .0146) + 2; im = im.rotate(r, Image.BICUBIC); im = im.crop((m, m * 2, im.width - m, im.height - m * 2))
    cw = im.width * w; ch = cw / 1.6
    if ch > im.height: ch = im.height; cw = ch * 1.6
    a, b = min(max(x * im.width - cw / 2, 0), im.width - cw), min(max(y * im.height - ch / 2, 0), im.height - ch)
    im = im.crop((round(a), round(b), round(a + cw), round(b + ch))); im.thumbnail((2000, 1250), Image.LANCZOS); return grade(im, **ex)

def save(im, o):
    kb = []
    for d, size, q in SIZES:
        p = f"{R}/media/story/{d}{o}.webp"; im.resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(.7, 45, 2)).save(p, quality=q, method=6); kb.append(os.path.getsize(p) // 1024)
    print(o, kb, 'kB')

if __name__ == '__main__':
    os.makedirs(R + '/media/story/s', exist_ok=True); a = sys.argv[1:]
    if a[0] == 'fotky':
        for o, (x, y, w, *ex) in PHOTO.items():
            if a[2:] and o not in a[2:]: continue
            f = glob.glob(f'{a[1]}/{o}.*')
            if f: save(photo(Image.open(f[0]).convert('RGB'), x, y, w, ex[0] if ex else {}), o)
            else: print('chybí', o)
    else:
        for j in json.load(open(R + '/scripts/art/jobs.json')):
            if a[1:] and j['o'] not in a[1:]: continue
            im = Image.open(f"{a[0]}/{j['o']}.png").convert('RGB'); save(im, j['o'])

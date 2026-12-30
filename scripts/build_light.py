"""Podklady osad pro telefon: python scripts/build_light.py   (pillow, numpy)
   media/camera/*.webp → media/camera/m/*.webp. Telefon si dřív velké obrázky stáhl celé a zmenšil je až v grafické kartě; takhle stáhne rovnou totéž, jen několikrát menší.
   Poměry určuje SCALE; hory a obloha u obzoru zůstávají v plné velikosti. Barvy pod průhlednými okraji listí se zachovají. Spusť po každé změně podkladů."""
import os, re, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media', 'camera'); OUT = os.path.join(D, 'm')
WHOLE = re.compile(r'^(far|near|pan|t|e)-|^in-.*-front$|^(fog|leaves|grass)$')
SCALE = lambda n: .625 if re.search(r'^in-[a-z]+$', n) else .5 if re.search(r'^sky-|^milkyway$|-n$', n) else .66 if n.startswith('p-') else .75
QUALITY = lambda n: 92 if n.startswith('sky-') else 88 if n == 'flame' or re.search(r'^in-.*-', n) else 82 if n.startswith('in-') else 82 if n.startswith('p-') else 72 if n == 'grass' else 76
def one(n):
    im = Image.open(os.path.join(D, n + '.webp')); s = (round(im.width * SCALE(n)), round(im.height * SCALE(n)))
    out = Image.merge(im.mode, [c.resize(s, Image.LANCZOS if n[:2] != 'p-' else Image.BOX if im.width / s[0] == 2 else Image.HAMMING) for c in im.split()])          # každý kanál zvlášť, aby průhlednost nezměnila barvu
    f, full, q = os.path.join(OUT, n + '.webp'), os.path.getsize(os.path.join(D, n + '.webp')), QUALITY(n)
    while True:
        out.save(f, quality=q, method=6, exact=True, **({'alpha_quality': 84} if im.mode == 'RGBA' else {}))
        if os.path.getsize(f) < .8 * full or q <= 40: break          # silně stlačený originál by se po zmenšení zvětšil
        q -= 6
    return n, os.path.getsize(os.path.join(D, n + '.webp')), os.path.getsize(f)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); L = [f[:-5] for f in sorted(os.listdir(D)) if f.endswith('.webp')]
    L = [n for n in L if not WHOLE.search(n) and Image.open(os.path.join(D, n + '.webp')).size != (1600, 1000) and (len(sys.argv) < 2 or n in sys.argv[1:])]
    with ProcessPoolExecutor(3) as P: R = list(P.map(one, L))
    print(len(R), 'souborů', round(sum(r[1] for r in R) / 1e6, 1), '→', round(sum(r[2] for r in R) / 1e6, 1), 'MB'); print([(r[0], r[1] // 1000, r[2] // 1000) for r in R if r[2] > .7 * r[1]])

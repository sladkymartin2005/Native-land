"""Krajiny v seznamech: python scripts/build_lands.py   (pillow)
   Ze skutečných fotografií 11 oblastí (data/land.json, výřez a barvy sjednotil scripts/grade_lands.py) vyrobí náhled 560 × 350 (data/land/s) a pruh 1000 × 170 nad skupinu v Národech (data/land/b).
   Do záhlaví stránky oblasti jde fotka celá. AT = kam se míří: střed náhledu a výška pruhu, 0–1, a přiblížení náhledu."""
import json, os
from PIL import Image, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
AT = {'arctic': (.5, .5, .40), 'subarctic': (.45, .5, .30), 'nwcoast': (.5, .5, .42), 'plateau': (.5, .5, .33), 'california': (.5, .5, .43), 'southwest': (.5, .5, .36),
      'plains': (.5, .5, .45), 'northeast': (.5, .5, .55), 'southeast': (.5, .5, .38), 'aridamerica': (.5, .5, .45), 'mesoamerica': (.5, .5, .45)}
def cut(im, w, h, x, y, z=1):
    s = z * max(w / im.width, h / im.height); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    a, b = (min(max(round(c * n - m / 2), 0), n - m) for c, n, m in ((x, im.width, w), (y, im.height, h)))
    return im.crop((a, b, a + w, b + h)).filter(ImageFilter.UnsharpMask(.7, 45, 2))
if __name__ == '__main__':
    for k in ('s', 'b'): os.makedirs(os.path.join(D, 'land', k), exist_ok=True)
    for r, p in json.load(open(os.path.join(D, 'land.json')))['regions'].items():
        im = Image.open(os.path.join(D, p['f'])).convert('RGB'); x, y, b, *z = AT[r]
        cut(im, 560, 350, x, y, *z).save(os.path.join(D, 'land', 's', r + '.webp'), quality=86, method=6); cut(im, 1000, 170, x, b).save(os.path.join(D, 'land', 'b', r + '.webp'), quality=84, method=6)

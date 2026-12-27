"""Kde nad hladinou začíná vzdálené pohoří: u osad na mořském břehu není blízký pás kopců, a tak by pod horami zůstala mezera.
   Pro každý směr najde ve far-<krajina>.webp nejnižší skutečně vykreslený řádek a zapíše jeho výšku ve stupních do shore.json;
   js/camp.js pak hory svede až k vodě.   python3 scripts/horizon/shore.py oaks woods …"""
import json, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); H = json.load(open(ROOT + '/data/horizon.json'))
OUT = HERE + '/shore.json'; J = json.load(open(OUT)) if os.path.exists(OUT) else {}; N = 256
for land in sys.argv[1:]:
    a, b = H[land]['far']; im = Image.open(f'{ROOT}/media/camera/far-{land}.webp'); W, h = im.size; A = np.asarray(im.convert('RGB'))[:, ::8].astype(int)
    d = np.minimum(np.abs(np.diff(A, axis=0)).sum(2), 30).astype(float); c = np.cumsum(np.vstack([np.zeros((1, d.shape[1])), d]), 0); m = ((c[6:] - c[:-6]) / 6)[::-1]     # klouzavý průměr svislé změny barvy, odspodu
    low = b - (b - a) * (h - 1 - 3 - np.argmax(m > 5, axis=0)) / h; low = np.maximum(low, 0).reshape(N, -1).max(1)
    low = np.max([np.roll(low, q) for q in range(-2, 3)], 0); w = np.exp(-np.arange(-4, 5) ** 2 / 6.); low = sum(np.roll(low, q) * k for q, k in zip(range(-4, 5), w)) / w.sum()
    J[land] = [round(float(x) + .04, 2) for x in low]; print(land, min(J[land]), max(J[land]))
json.dump(J, open(OUT, 'w'), separators=(',', ':'), sort_keys=True)

"""Malé náhledy osad ze snímků media/camera/<id>.webp do media/thumb (pozadí při načítání osady, vejdou se i do verze pro použití bez internetu). Spustit po každé výměně snímku.

Večerní náhledy na kartu „Navštívit osadu“ v profilu (media/eve), aby se neopakoval stejný pohled jako na malovaném obrázku nad ní:
  python3 scripts/build_thumbs.py --jobs ukoly.json          vypíše, co vyfotit (běží u toho místní server)
  node scripts/art/shot.cjs 8765 slozka ukoly.json           snímky osad za západu slunce
  python3 scripts/build_thumbs.py --eve slozka               zmenší je do media/eve
"""
import os, sys, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ids = list(json.load(open(R + '/data/scenes.json'))['camps']); a = sys.argv[1:]
if a[:1] == ['--jobs']: json.dump([dict(o=k, id=k, time='dusk', quick=1, w=1120) for k in ids], open(a[1], 'w')); sys.exit(print('úkolů', len(ids)))
from PIL import Image
def small(src, dst, size, q):
    os.makedirs(os.path.dirname(dst), exist_ok=True); Image.open(src).convert('RGB').resize(size, Image.LANCZOS).save(dst, quality=q, method=6); return os.path.getsize(dst)
if a[:1] == ['--eve']: n = [small(f'{a[1]}/{k}.png', f'{R}/media/eve/{k}.webp', (448, 280), 80) for k in ids if os.path.exists(f'{a[1]}/{k}.png')]
else: n = [small(f'{R}/media/camera/{k}.webp', f'{R}/media/thumb/{k}.webp', (560, 350), 78) for k in ids]
print('náhledů', len(n), sum(n) // 1000, 'kB')

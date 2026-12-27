"""Z fotografií oblohy odstraní kopce a stromy u obzoru; hory tam dodává scripts/horizon/bake.py.
   python scripts/horizon/clean_sky.py <složka původních pan-*.webp a sky-*.webp> <složka výstupu> [krajina …]
   Původní snímky vyrábí scripts/build_camp.py (panorama a dome); hotové už znovu nečistit."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
CAM = sys.argv[1] + '/'
CUT = {                                                                          # po obvodu (0–1): výška ve stupních, pod kterou se obloha dopočítá
    'plains': '0 5.5 .2 5 .27 8.5 .36 10.5 .43 12.5 .5 10.5 .56 8.2 .6 6.9 .65 7.5 .7 10 .72 11.5 .77 11.5 .81 9 .88 6.5 1 5.5', 'forest': '.6 14 .625 13.5 .65 10 .75 6 .81 6.2 .84 10 .87 13.8 .94 12.5 .97 11 1 11',
    'desert': '0 12 .06 12.5 .12 10 .17 16 .205 22.5 .24 16 .28 11 .33 6 .36 5 .45 6 .5 12 .56 15.5 .59 18 .63 15.5 .68 11 .73 10.5 .78 7 .83 9 .9 13.5 .96 15 1 12',
    'mount': '0 7.5 .1 6.5 .2 6.8 .26 9 .3 9.5 .33 9 .37 11 .42 7.5 .46 9 .5 8 .55 4.5 .58 4.2 .6 4.5 .64 6 .7 7.5 .76 8.5 .82 11 .88 9.5 .93 8.5 1 7.5', 'hills': '0 2.5 .2 2.5 .27 3 .32 8 .4 11.5 .45 9.5 .55 8.5 .65 6 .72 8.5 .8 12.5 .86 11 .93 6 1 2.5' }
def clean(k, dst):
    im = np.asarray(Image.open(f'{CAM}pan-{k}.webp').convert('RGB'), 'f4') / 255; H, W = im.shape[:2]; deg = H / 34; c = np.array(CUT[k].split(), 'f4').reshape(-1, 2); x = np.arange(W); u = x / W
    if k == 'forest': u = .6 + abs((u - .6 + .5) % 1 - .5) * .74; im = im[:, (u * W).astype(int) % W]                    # levou půlku zabírá les: obloha se zrcadlí kolem slunce
    top = (30 - gaussian_filter1d(np.interp(u, c[:, 0], c[:, 1]), 60, mode='wrap')) * deg - 4
    y = np.arange(H)[:, None]
    if k == 'desert':                                                           # úzký štít se přemostí oblohou z obou jeho stran
        i, j = int(.125 * W), int(.315 * W); t = np.linspace(0, 1, j - i)[None, :, None]; l, r = im[:, i - 40:i + 1].mean(1), im[:, j:j + 40].mean(1); im = im.copy(); im[:, i:j] = l[:, None] * (1 - t) + r[:, None] * t; top[i:j] = np.linspace(top[i], top[j], j - i)
    over = y - top[None]; ref = np.clip(top[None] - over * .45, 0, H - 1).astype(int); fill = gaussian_filter(im[ref, x[None]].reshape(H, W // 8, 8, 3).mean(2), (10, 14, 0), mode=('nearest', 'wrap', 'nearest')).repeat(8, 1)
    low = np.array([im[max(0, int(t) - 40):int(t) + 1, i].mean(0) for i, t in enumerate(top)]); low = np.stack([gaussian_filter1d(low[:, c], 700, mode='wrap') for c in range(3)], 1); t = np.clip((y - (H - 9 * deg)) / (8 * deg), 0, 1)[..., None]; pale = low * .75 + low.mean(1, keepdims=True) * .25 + .04
    fill = fill * (1 - t * .8) + np.minimum(pale, 1)[None] * t * .8; a = np.clip((over + 10) / 34, 0, 1)[..., None]; a = a * a * (3 - 2 * a); out = im * (1 - a) + fill * a
    # celá obloha (dome) od obzoru do 30° převezme totéž
    d = np.asarray(Image.open(f'{CAM}sky-{k}.webp').convert('RGB'), 'f4') / 255; h, w = d.shape[:2]; el = (.5 - (np.arange(h) + .5) / h) * 180; small = np.asarray(Image.fromarray((np.clip(out, 0, 1) * 255).astype('u1')).resize((w, H)), 'f4') / 255
    band = small[np.clip(((30 - el) / 34 * H).astype(int), 0, H - 1)]; a = np.clip((el + 4) / 1, 0, 1) * np.clip((29.5 - el) / 3, 0, 1); d2 = d * (1 - a)[:, None, None] + band * a[:, None, None]
    if k == 'forest': X = np.arange(w) / w; src = ((.6 + abs((X - .1) % 1 - .5) * .74) * w).astype(int) % w; v = (np.clip((66 - el) / 16, 0, 1) * (el > 26))[:, None, None]; d2 = d * (1 - v) + d[:, src] * v; d2 = d2 * (1 - a)[:, None, None] + band * a[:, None, None]
    for n, i, q in ((f'pan-{k}', out, 93), (f'sky-{k}', d2, 90)): f = f'{dst}/{n}.webp'; Image.fromarray((np.clip(i, 0, 1) * 255 + .5).astype('u1')).save(f, quality=q, method=5); print(f, os.path.getsize(f) // 1000, 'kB')
if __name__ == '__main__':
    for k in sys.argv[3:] or CUT: clean(k, sys.argv[2])

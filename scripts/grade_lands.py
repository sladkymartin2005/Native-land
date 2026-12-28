"""Společný výřez a barvy fotografií 11 krajin: python3 scripts/grade_lands.py <složka s originály> [oblast …]   (pillow, numpy, opencv-python-headless)
   Originály mají jméno oblasti (arctic.jpg …); jsou to jen volná díla (public domain a CC0), zdroje a autoři jsou v data/land.json.
   Všechny snímky jsou stejného druhu: daleký výhled na krajinu bez lidí a staveb, obzor ve 40 % výšky, tlumené přírodní barvy, teplé světlo a smrkové stíny jako na fotce v úvodu.
   Výsledek: data/land/<oblast>.webp (nejvýš 1200 × 800, nezvětšuje se). Potom spusť scripts/build_lands.py."""
import glob, os, sys
import cv2, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'land')
W, H = 1200, 800
# oblast: střed výřezu vodorovně, výška obzoru na originálu, šířka výřezu (0–1), odchylky barev
AT = {'arctic': (.42, .40, 1), 'subarctic': (.45, .30, .92), 'nwcoast': (.5, .32, 1, dict(wb=.15, tgt=33)), 'plateau': (.5, .25, 1), 'california': (.5, .40, 1), 'southwest': (.5, .24, .98),
      'plains': (.62, .29, .72, dict(wb=.3, tgt=31)), 'southeast': (.56, .31, .84, dict(wb=.35, tgt=29)), 'northeast': (.5, .5, 1), 'aridamerica': (.5, .28, 1), 'mesoamerica': (.565, .46, .66, dict(haze=.45, wb=.7, tgt=25))}

def clear(a, w):
    """ubere opar, aby vzdálené hory měly stejnou hloubku jako na ostatních snímcích"""
    A = np.array([.62, .66, .74], np.float32); t = 1 - w * cv2.erode((a / A).min(2), np.ones((31, 31), np.float32))
    y = np.linspace(0, 1, len(a), dtype=np.float32)[:, None]; k = np.clip((y - .26) / .16, 0, 1)                  # nebe zůstává, jak je
    t = 1 - (1 - np.clip(cv2.GaussianBlur(t, (0, 0), 25), .3, 1)) * k; return np.clip((a - A) / t[..., None] + A, 0, 1)


def grade(im, wb=.6, Lm=50, Ls=21, tgt=29, warm=1.0, haze=0):
    a=np.asarray(im).astype(np.float32)/255
    if haze: a = clear(a, haze)
    lab=cv2.cvtColor(a,cv2.COLOR_RGB2LAB); L,A,B=lab[...,0].copy(),lab[...,1].copy(),lab[...,2].copy()
    C=np.hypot(A,B); lo=C<np.percentile(C,45)                                     # barevný závoj podle nejméně barevných míst (skála, mraky)
    A-=wb*np.clip(np.median(A[lo]),-14,14); B-=wb*np.clip(np.median(B[lo])-2,-26,14)
    m=np.clip(np.median(L),18,75); want=m+(Lm-m)*.45; L=100*np.clip(L/100,0,1)**(np.log(want/100)/np.log(m/100))      # jas podle středu, černá zůstane černá
    s=(np.percentile(L,86)-np.percentile(L,14))/2; k=np.clip(Ls/s,.92,1.18); L=(L-want)*k+want
    p=np.percentile(L,1.5); L=L-max(0,p-7)*np.clip(1-L/55,0,1); L=np.where(L>88,88+(L-88)*.6,L); L=np.clip(L,1,98)
    hue=np.degrees(np.arctan2(B,A))%360; C=np.hypot(A,B)
    q=np.percentile(C,85); f=np.clip(tgt/q,.7,1.45); C=C*f; C=np.where(C>34,34+(C-34)*.45,C)
    bell=lambda c,w: np.exp(-(((hue-c+180)%360-180)/w)**2)
    sky=bell(278,34); hue=hue-22*sky; C=C*(1-.25*sky); cy=bell(222,30)*np.clip((L-45)/25,0,1); C=C*(1-.42*cy); hue=hue+16*cy                             # nebe: klidná modř bez fialové
    gr=bell(125,30); hue=hue-9*gr; C=C*(1-.18*gr)                                 # zeleň k olivové
    hue=hue+6*bell(40,24)                                                         # červené skály k okru
    A,B=C*np.cos(np.radians(hue)),C*np.sin(np.radians(hue)); t=np.clip(L/100,0,1)
    B+=warm*(5.0*t**1.6-1.5*(1-t)**2); A+=warm*(1.2*t**1.6-2.4*(1-t)**2)            # teplá světla, stíny do smrkové
    o=cv2.cvtColor(np.stack([L,A,B],-1).astype(np.float32),cv2.COLOR_LAB2RGB); return Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8))

def frame(im, x, h, w, at=.40):
    cw = im.width * w; ch = cw * H / W
    if ch > im.height: ch = im.height; cw = ch * W / H
    x0 = min(max(x * im.width - cw / 2, 0), im.width - cw); y0 = min(max(h * im.height - at * ch, 0), im.height - ch); s = min(1, W / cw)
    return im.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch))).resize((round(cw * s), round(ch * s)), Image.LANCZOS)
if __name__ == '__main__':
    for r in sys.argv[2:] or AT:
        src = glob.glob(os.path.join(sys.argv[1], r + '.*'))
        if not src: print('chybí', r); continue
        x, h, w, *ex = AT[r]; o = grade(frame(Image.open(src[0]).convert('RGB'), x, h, w), **(ex[0] if ex else {})); o.save(os.path.join(OUT, r + '.webp'), quality=88, method=6); print(r, o.size)

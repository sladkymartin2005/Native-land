"""Sedící orel na konec příběhu: python3 scripts/eagle_perch.py <fotka>   (pillow, numpy, opencv-python-headless)
   Předloha: Bald eagle in tree (49558277623), USFWS Pacific Southwest Region, volné dílo, šířka 1920 bodů z Wikimedia Commons.
   Vyřízne orla s kusem větve, na které sedí, a z peří odstraní dvě tenké větvičky před ním. Dívá se doleva jako orel v letu. Výsledek: media/eagle-perch.webp"""
import os, sys
import cv2, numpy as np
from PIL import Image
P = os.path.dirname(os.path.abspath(__file__))
im = np.asarray(Image.open(sys.argv[1]).convert('RGB').crop((640, 290, 1240, 1270))).copy(); H, W = im.shape[:2]
def poly(*p): m = np.zeros((H * 4, W * 4), np.uint8); cv2.fillPoly(m, [np.array(p, np.int32) * 4], 255); return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
bird = poly((247, 131), (256, 98), (272, 70), (296, 50), (330, 44), (352, 37), (376, 39), (398, 50), (412, 62), (430, 65), (445, 80), (450, 100), (441, 125), (436, 110), (416, 109), (408, 135), (409, 195), (416, 236), (430, 290), (456, 335), (478, 380),
            (489, 430), (490, 470), (480, 522), (466, 572), (442, 610), (430, 640), (412, 690), (404, 712), (330, 760), (230, 790), (226, 850), (208, 880), (172, 893), (146, 905), (128, 870), (124, 812), (94, 780), (92, 700), (86, 615), (100, 560), (128, 470), (150, 390), (175, 335), (205, 290), (238, 232), (252, 215))
perch = poly((64, 702), (100, 690), (140, 700), (232, 655), (300, 640), (314, 690), (320, 722), (420, 706), (512, 694), (508, 738), (430, 752), (340, 768), (300, 792), (262, 800), (215, 780), (180, 756), (150, 742), (62, 726))
# nebe pryč: kde modrá převyšuje červenou, tam orel není
r, g, b = (im[..., k].astype(np.float32) for k in range(3)); sky = np.clip((b - r - 34) / 34, 0, 1); a = np.maximum(bird, perch) * (1 - sky)
a = cv2.GaussianBlur(a, (0, 0), .8); a = np.clip((a - .18) / .7, 0, 1)
n, lab, st, _ = cv2.connectedComponentsWithStats((a > .3).astype(np.uint8)); a *= lab == 1 + np.argmax(st[1:, 4])
# větvičky před peřím
tw = np.zeros((H, W), np.uint8)
for line, w in ([[(383, 250), (380, 330), (386, 400), (382, 480), (386, 560), (397, 620), (410, 645), (418, 690)], 19], [[(182, 396), (179, 430), (174, 480), (171, 520), (168, 590), (155, 640), (149, 668)], 19], [[(362, 678), (372, 715)], 13]):
    cv2.polylines(tw, [np.array(line, np.int32)], False, 255, w)
for c in ((396, 308), (377, 366), (403, 452)): cv2.circle(tw, c, 17, 255, -1)
im = cv2.inpaint(im, tw, 7, cv2.INPAINT_NS); f = im.astype(np.float32)
grain = np.random.default_rng(3).normal(0, 1, (H, W, 1)).astype(np.float32); m = cv2.GaussianBlur(tw, (0, 0), 3)[..., None] / 255; f += cv2.GaussianBlur(grain, (0, 0), 1.6)[..., None] * 26 * m
# modrý odlesk na okraji
edge = (cv2.GaussianBlur(a, (0, 0), 3) < .97)[..., None]; cap = np.minimum(f[..., 2:3], np.maximum(f[..., 0:1], f[..., 1:2]) + 4); f[..., 2:3] = np.where(edge, cap, f[..., 2:3])
o = np.dstack([np.clip(f, 0, 255), a * 255]).astype(np.uint8)[:, ::-1]
i = Image.fromarray(o, 'RGBA'); i = i.crop(i.getbbox()); i.thumbnail((420, 420), Image.LANCZOS); i.save(os.path.join(P, '..', 'media', 'eagle-perch.webp'), quality=90, method=6, exact=False); print(i.size)

"""Složí vrstvy kompasu do media/compass-*.webp. python3 pack.py složka   (case.png a needle.png z metal.py, dial-cs.png a dial-en.png z dial.cjs)"""
import os, sys
from PIL import Image
S, R, N = sys.argv[1], os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 312
for n in ('case', 'needle', 'dial-cs', 'dial-en'):
    im = Image.open(f'{S}/{n}.png').convert('RGBA').resize((N, N), Image.LANCZOS); f = f'{R}/media/compass-{n}.webp'; im.save(f, quality=88, method=6, alpha_quality=94); print(n, os.path.getsize(f) // 1000, 'kB')

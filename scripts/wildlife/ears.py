"""Zvětší uši hotového zvířete kolem kloubu na skutečnou délku (podklady ze stavby modelu už nejsou po ruce, build.py má stejné hodnoty).
   python3 scripts/wildlife/ears.py muledeer 1.36 whitetail 1.30 pronghorn 1.22      spustit jen jednou"""
import json, os, sys
import numpy as np
C = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', 'camera'); D = json.load(open(os.path.join(C, 'fauna.json')))
for kind, k in zip(sys.argv[1::2], map(float, sys.argv[2::2])):
    f = os.path.join(C, f'f-{kind}.bin'); b = np.frombuffer(open(f, 'rb').read(), np.uint8).copy(); o = 0; J = np.array(D[kind]['joints'])
    for l in D[kind]['lods']:
        n = l['n']; a = b[o:o + n * 28].reshape(n, 28); p = a[:, :6].copy().view('<i2') / 32767 * l['s'] + np.array(l['c']); long = []
        for bone in (6, 7):
            m = (a[:, 20] == bone) & (a[:, 24] == 255); q = J[bone] + (p[m] - J[bone]) * k; long.append(np.linalg.norm(q - J[bone], axis=1).max() * D[kind]['scale'])
            r = np.round((q - np.array(l['c'])) / l['s'] * 32767); assert np.abs(r).max() <= 32767; a[m, :6] = r.astype('<i2').copy().view(np.uint8).reshape(-1, 6)
        o += n * 28 + (n * 4 if l.get('uv') else 0) + l['t'] * 2 + (2 if l['t'] % 2 else 0); print(kind, n, 'délka ucha', np.round(long, 3), 'm')
    assert o == len(b), (o, len(b)); open(f, 'wb').write(b.tobytes())

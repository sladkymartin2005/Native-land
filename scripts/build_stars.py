"""Noční obloha osad: skutečné hvězdy do 8. velikosti (pouhým okem je vidět 6., slabší dávají Mléčné dráze jemné zrno). Bez čar souhvězdí (přání majitele 27. 12. 2026).
   python3 scripts/build_stars.py <složka package/data z npm balíčku d3-celestial (BSD-3-Clause, Olaf Frohn)>
   → media/camera/stars.bin   po 6 bajtech od nejjasnější: rektascenze a deklinace (int16, 32767 = 180° a 90°), jasnost (uint8, (m + 2) × 25), barva B−V (uint8, (bv + 0,5) × 100)"""
import json, os, struct, sys
OUT = os.path.join(os.path.dirname(__file__), '../media/camera/stars.bin'); clamp = lambda v, a, b: max(a, min(b, v)); rows = []
for f in json.load(open(sys.argv[1] + '/stars.8.json', encoding='utf8'))['features']:
    (ra, de), m, bv = f['geometry']['coordinates'], f['properties']['mag'], f['properties']['bv']
    rows.append((m, struct.pack('<hhBB', round(ra / 180 * 32767), round(de / 90 * 32767), clamp(round((m + 2) * 25), 0, 255), clamp(round((float(bv or .6) + .5) * 100), 0, 255))))
rows.sort(key=lambda r: r[0]); open(OUT, 'wb').write(b''.join(r[1] for r in rows)); print(len(rows), 'hvězd', os.path.getsize(OUT) // 1000, 'kB')

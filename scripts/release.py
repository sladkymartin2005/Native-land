"""Vydání nové verze: zvýší číslo ve version.json i v index.html a přepočítá seznam souborů pro použití bez internetu. Potom stačí commit a push na main.
   python3 scripts/release.py          (python3 scripts/release.py stejna = jen přepočítat, číslo nechat)"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import build_offline
R = build_offline.R; f = os.path.join(R, 'version.json'); d = json.load(open(f)); d['v'] = str(int(d['v']) + (0 if 'stejna' in sys.argv else 1)); json.dump(d, open(f, 'w')); open(f, 'a').write('\n')
p = os.path.join(R, 'index.html'); t = open(p, encoding='utf-8').read(); open(p, 'w', encoding='utf-8').write(re.sub(r"APP_V = '\d+'", f"APP_V = '{d['v']}'", t, count=1)); build_offline.main()

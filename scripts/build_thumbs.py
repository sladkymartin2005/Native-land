"""Malé náhledy osad do profilů (media/thumb) ze snímků media/camera/<id>.webp. Spustit po každé výměně snímku. Vejdou se i do verze pro použití bez internetu."""
import os, json; from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(R + '/media/thumb', exist_ok=True); n = 0
for k in json.load(open(R + '/data/scenes.json'))['camps']: Image.open(f'{R}/media/camera/{k}.webp').convert('RGB').resize((560, 350), Image.LANCZOS).save(f'{R}/media/thumb/{k}.webp', quality=78, method=6); n += os.path.getsize(f'{R}/media/thumb/{k}.webp')
print('náhledy', n // 1000, 'kB')

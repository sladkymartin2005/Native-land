# Divoká zvířata v osadách

Z volných 3D modelů (Sketchfab přes sbírku Objaverse, vše CC BY 4.0) vyrobí soubory `media/camera/f-<druh>.bin`, `t-<druh>.webp` a `fauna.json`.
Autoři a adresy modelů jsou v hlavním `README.md` a v aplikaci na stránce Autorská práva a licence.

Potřeba: Python s balíčky `bpy` (Blender), `numpy`, `scipy`, `pillow`. Pracovní složka je v proměnné `WILD` a do repozitáře nepatří:
`obj/glb/<id modelu>.glb` (stažené modely), `obj/an/` (srovnané modely), `fa/out/` (výsledky). Skripty spouštěj ze složky `$WILD/fa`.

1. `prep.py <id> <jméno>` načte model, `norm.py`, `big.py` (savci), `bnorm.py`, `fnorm.py` (ptáci) ho otočí hlavou dopředu a dají mu jednotnou velikost → `q_<jméno>.npz`.
2. `build.py <druh…>`: savci. `rig.py` = kostra a váhy, `beasts.py` = parohy a rohy; `build.py` = tvar druhu, barvy a délka srsti, dvě úrovně podrobnosti.
3. `eagle1.py`, `eagle2.py`, `flyers.py`: letící ptáci (z jednoho modelu orla, každý druh má vlastní rozměry a barvy).
4. `ground.py <druh…>`, `turkey.py`, `turkey2.py`: ptáci na zemi a na vodě. `gator.py`: aligátor.
5. `collect.py` přenese výsledky do `media/camera/` a složí `fauna.json`.

`node walk.js <druh> stand|walk <výstup>` udělá zkušební snímky pohybu.

Kde který druh žije, určuje seznam `WILD` v `scripts/build_scenes.py`. Pohyb a chování: `js/beasts.js` (savci), `js/birds.js` (ptáci a aligátor), `js/fauna.js` (výběr, stáda, stíny).

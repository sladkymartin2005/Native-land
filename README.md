# Native Land

Interaktivní mapa domovin původních národů USA, Kanady a Mexika. Česky a anglicky.

**Aplikace: https://sladkymartin2005.github.io/Native-land/**

- **iPhone:** otevři adresu v Safari, klepni na Sdílet a zvol „Přidat na plochu“.
- **Mac:** otevři adresu v Safari a v nabídce Soubor zvol „Přidat do Docku“.

## Co umí

- Mapa na zeměkouli: skutečný reliéf hor i mořského dna v tlumených přírodních barvách, 72 národů a kultur v barvách jedenácti krajin.
- Přes 31 tisíc dnešních měst a obcí, které přibývají s přiblížením, a 173 míst k objevení (historická a posvátná místa, bojiště, parky, muzea).
- Siluety zvířat na mapě, po klepnutí s krátkým příběhem.
- V osadách žijí divoká zvířata podle krajiny a denní doby; při každém otevření může být výběr jiný.
- Tři pohledy: **Domoviny** (před vysídlením), **Dnes** (kde národy žijí teď, včetně rezervací) a **V čase** (osa od roku 1000).
- Profil každého národa: historie, krajina a obydlí, obživa, kultura, jazyk, osobnosti, dnešek, galerie, území v čase, zdroje.
- Hledání národů, měst i osobností a filtry podle oblasti, obživy, obydlí, jazyka a období.
- „Kdo tu žil?“ pro libovolné místo nebo město.
- 15 příběhů krok za krokem na mapě, kterými provází orel, a události od roku 1050. V části **Příběhy** se dá v obou seznamech hledat podle názvu, národa nebo roku i bez diakritiky.
- Let orla k náhodnému národu nebo do jedné z jedenácti krajin. V části **Objevuj → Vybrat krajinu** vidíš, kolik národů už máš v deníku. Orel dává přednost dosud neotevřeným profilům.
- **Nastavení mapy** nabízí podklady Terén, Papír a Soumrak i větší názvy národů. Podklad a velikost názvů si prohlížeč pamatuje.
- **Změřit vzdálenost** sečte délky oblouků mezi zadanými body na kouli. Výsledek je orientační a nepočítá s převýšením. Šipka vrátí poslední bod, koš smaže čáru a zavření nástroje zahodí všechny body měření.
- Tlačítko se čtyřmi rohy na mapě skryje ovládání. Stejným tlačítkem nebo klávesou Esc ho vrátíš. Klávesou / otevřeš hledání.
- Otázka dne, kvíz, porovnání dvou národů, oblíbené, náhodný národ a deník otevřených národů.

## Spuštění na počítači

Stačí jakýkoli statický server v kořeni repozitáře:

```bash
python3 -m http.server 8765
```

Pak otevři http://localhost:8765.

## Úprava obsahu

| Soubor | Co v něm je |
|---|---|
| `data/tribes.json`, `data/tribes.en.json` | národy, území, počty, události (česky, anglicky) |
| `data/facets.json` | obživa, obydlí a hlavní domovina každého národa |
| `content/*.txt` | texty příběhů, událostí a profilů; po úpravě spusť `python3 scripts/build_content.py` |
| `content/places.txt` | místa k objevení; po úpravě spusť `python3 scripts/build_places.py` |
| `content/fauna.txt` | zvířata na mapě (`scripts/build_fauna.py`) |
| `js/strings.js` | texty rozhraní, vždy `[česky, anglicky]` |

U území v `tribes.json` je `poly` seznam bodů `[šířka, délka]`, `from`/`to` jsou roky (`null` = před rokem 1000, resp. dodnes)
a `kind` je `home` (původní území), `moved` (po vysídlení), `res` (rezervace) nebo `state` (říše).
Území oříznutá podle pobřeží jsou v `data/territories.geojson`; když se `poly` změní, aplikace použije vyhlazený tvar bez oříznutí.

Po každé změně zvyš číslo ve `version.json`. Otevřené aplikace se pak samy obnoví.

## Soukromí a právní stránky

Aplikace nemá cookies, analytiku, účty ani formuláře. Ukládá jen do `localStorage` (předpona `nl2:`) a kontaktuje jen
GitHub Pages a `s3.amazonaws.com` (výšky pro reliéf). Texty jsou v `js/legal.js` a mají přímé adresy:
`#legal/privacy`, `#legal/storage`, `#legal/terms`, `#legal/licences`, `#legal/respect`.

## Zdroje, autoři a licence

Úplný seznam je v aplikaci: Nastavení → O datech a zdrojích, přehled licencí v Nastavení → Autorská práva a licence.

- **Reliéf:** [Tilezen Joerd / Mapzen Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) přes AWS Open Data. Ze stejných dat jsou hloubky moří (`scripts/build_ocean.py`) a stínování pohoří na malované mapě.
- **Obrys Severní Ameriky, Česka a ostrova Irsko** v malých mapkách: Natural Earth (volné dílo), připravuje `scripts/build_outline.py`.
- **Obrysy, jezera, řeky, hranice:** [Natural Earth](https://www.naturalearthdata.com) (volné dílo), připravuje `scripts/build_base.py`.
- **Krajinné typy v barvách podkladu:** [Ecoregions 2017, RESOLVE](https://ecoregions.appspot.com), CC BY 4.0, zjednodušeno a překresleno (`scripts/build_land.py`).
- **Města a obce:** [GeoNames](https://www.geonames.org), CC BY 4.0, výběr (`scripts/build_places.py`).
- **Siluety zvířat a znak orla:** [PhyloPic](https://www.phylopic.org), volná díla a CC0; orel Andy Wilson, ostatní autoři jsou v `content/fauna.txt` a u každého zvířete v aplikaci.
- **Rezervace:** U.S. Census Bureau (volné dílo), Natural Resources Canada (Contains information licensed under the Open Government Licence – Canada).
- **Mapová knihovna:** [MapLibre GL JS](https://maplibre.org) (BSD-3).
- **Písma:** Grenze (Omnibus-Type) a BC Sans (Province of British Columbia), obě SIL OFL 1.1.
- **Díla v galeriích národů:** [The Metropolitan Museum of Art](https://www.metmuseum.org), [The Cleveland Museum of Art](https://www.clevelandart.org), [Art Institute of Chicago](https://www.artic.edu) (CC0) a [Minneapolis Institute of Art](https://collections.artsmia.org) (volná díla) a [Wikimedia Commons](https://commons.wikimedia.org) (volná díla, CC0, CC BY a CC BY-SA). Snímky jsou zmenšené. Autor, licence a odkaz u každého snímku jsou v `data/gallery.json` a v aplikaci.
- **Fotka v úvodu:** Smith Rock State Park v Oregonu, Patrick Bösiger, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Smith_Rock_State_Park_view.jpg), [CC0](https://creativecommons.org/publicdomain/zero/1.0/); upraveno: výřez, vyhlazená obloha, na výšku doplněná, skály vyříznuté do vlastní vrstvy (`scripts/build_intro.py`).
- **Kreslené krajiny s obydlími** u příběhů, krajin a národů: vytvořené pro tuto aplikaci kódem (`js/scene.js`), bez cizích předloh.
- **Skutečné fotky krajin** na stránkách oblastí: [National Park Service, NPGallery](https://npgallery.nps.gov) (volná díla) a Wikimedia Commons. Autor, licence a odkaz u každé jsou v `data/land.json` a v aplikaci.
- **Obrázky obydlí a ikony:** vytvořené pro tuto aplikaci (`js/art.js`).
- **Orel:** Casey Helton, [Bald eagle, Cannon Beach](https://commons.wikimedia.org/wiki/File:Bald_eagle_-_Cannon_Beach,_Oregon,_5-2026_3.jpg), CC BY-SA 4.0, upraveno na pohled shora (`scripts/eagle_topview.py`).
- **Hlas v úvodu:** káně rudoocasá, Jonathon Jongsma, [xeno-canto XC71575](https://xeno-canto.org/71575), CC BY-SA 3.0, upraveno.
- **Loď:** Xrzt, [Santa Maria replica ship](https://commons.wikimedia.org/wiki/File:Santa_Maria_replica_ship.jpg), CC BY-SA 4.0, upraveno.
- **Ikona aplikace (`media/icon.svg`):** silueta orla od Andyho Wilsona (PhyloPic, CC0), slunce a hory vlastní kresba.
- **Vrstevnice v záhlaví (`media/contours.webp`):** hora Denali, vlastní vykreslení z výškových dat Tilezen Joerd (USGS 3DEP).

Upravené verze orla, lodi a hlasu káně mají stejnou licenci jako jejich předlohy.

Aplikace není spojená s organizací Native Land Digital (native-land.ca) ani s uvedenými národy, muzei a úřady.

### Rekonstrukce osad / Settlement reconstructions · `#camera/<národ>`
72 osad, u každé je v aplikaci uvedené místo a přibližná doba. Podoba domů vychází z profilů národů a jejich zdrojů, rozmístění domů a rostlin je odhad. Obloha a vzdálené kopce jsou skutečné fotografie z jiných míst světa.
72 settlements, each labeled with its place and approximate date. Dwellings follow the nations' profiles and their sources; the layout of homes and plants is an estimate. Skies and distant hills are real photographs from other parts of the world.

- Lakotský tábor / Lakota camp: [Aktá Lakota Museum](https://aktalakota.stjo.org/lakota-tipi/), [W. H. Over Museum](https://whovermuseum.org/exhibit-lakota-family-camp/), porost / vegetation [National Park Service](https://irma.nps.gov/DataStore/FileSource/Get/2190511?filename=1+libirpt.pdf).
- [Three.js Authors r160](https://github.com/mrdoob/three.js/tree/r160) – MIT, vendor/three/LICENSE.
- **Obloha, kopce a světlo / Skies, hills and light** – [Poly Haven](https://polyhaven.com/hdris), CC0, retušováno / retouched: rolling_hills, golden_gate_hills (Dimitrios Savva, Jarod Guest), lilienstein (Andreas Mischok), goegap, kiara_7_late-afternoon (Greg Zaal), table_mountain_2_puresky, kloofendal_48d_partly_cloudy_puresky (Greg Zaal, Jarod Guest), wasteland_clouds_puresky (Sergej Majboroda, Jarod Guest).
- **Skeny stromů, keřů a kamenů / Scanned trees, shrubs and rocks** – [Poly Haven](https://polyhaven.com/models), CC0: fir, pine, island_tree, jacaranda, fern_02 (Rob Tuytel, Rico Cilliers), tree_small_02, shrub_01–04 (Rico Cilliers), searsia, wild_rooibos_bush (James Ray Cock, Jenelle van Heerden), dead_tree_trunk_02 (Jenelle van Heerden, Rico Cilliers), rock_moss_set_01 (Kless Gyzen).
- **Povrchy / Surfaces** – [Poly Haven](https://polyhaven.com/textures), CC0: Rob Tuytel (forest_leaves_02, forest_leaves_03 s / with D. Savva, aerial_grass_rock, coast_sand_01, red_dirt_mud_01, snow_02, riet_01, sandstone_cracks, leather_white, forrest_ground_01, grass_path_2), Dario Barresi (gravelly_sand, weathered_planks s / with D. Savva, rock_face_03 s / with R. Cilliers), Amal Kumar (wood_trunk_wall, ganges_river_pebbles), Dimitrios Savva (stacked_stone_wall, pine_bark, palm_tree_bark s / with R. Cilliers), Charlotte Baglioni (leafy_grass, bark_willow_02).
- **Divoká zvířata / Wildlife** – 3D modely ze Sketchfabu, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno / 3D models from Sketchfab, adapted: [Deer](https://sketchfab.com/3d-models/e1ea4cd3a1a444e6914a858cd09aad75) – Elroy (DayWith), [Bear](https://sketchfab.com/3d-models/25b224e549c644e58bc6cf93ac1a894a) – teruaoi, [Wolf](https://sketchfab.com/3d-models/a330f31c57134b8fb59c93a033b6268f) – Slavonics Bendeguz, [Cow / Vaca](https://sketchfab.com/3d-models/4fe5e63b33074b9892285f452820307a) – @fkpresenza, [Free Eagle](https://sketchfab.com/3d-models/9f25e7c83840435396225970ba47b75e) – Filip, [American Alligator](https://sketchfab.com/3d-models/9da4203cf820465eb9499df27b84c027) – Jeremy E. Grayson, [Turkey](https://sketchfab.com/3d-models/f1c8f97e85c84d288a1b663ce2b9bdcb) – aellis43; Carnegie Museum of Natural History: [Canada Goose](https://sketchfab.com/3d-models/50f4ace96846465f85f2e9a9f5c84453), [Redhead Duck](https://sketchfab.com/3d-models/14f196c232d14b4d819c9377463169ff), [Herring Gull](https://sketchfab.com/3d-models/cb1b6006dbb64f5ba321abf27e0f97f9), [Sage Grouse](https://sketchfab.com/3d-models/de11e621287842619196e18ea0a155f8), [Tundra Swan](https://sketchfab.com/3d-models/648649dd1f6045b09e00153a06cf8826), [American Crow](https://sketchfab.com/3d-models/56e3d41fcab24b6699abf536419b7c47), [Snowy Owl](https://sketchfab.com/3d-models/e63aacf6b63a41f6bf9b302aad460835). Bizon je přetvořený z modelu krávy, jelenci, wapiti, karibu a vidloroh z modelu jelena, kojot z vlka a všichni letící ptáci z modelu orla; parohy, rohy, srst a pohyb jsou vlastní / The bison is reshaped from the cow, the deer, elk, caribou and pronghorn from the deer, the coyote from the wolf and all birds in flight from the eagle; antlers, horns, fur and movement are original. Podklady vyrábí / built by `scripts/wildlife/`.
- **Zvuky / Sounds** – [National Park Service](https://www.nps.gov/subjects/sound/gallery.htm), volné dílo / public domain, zkráceno a zbaveno šumu / shortened, noise reduced: hlasy zvířat, potok, moře, cvrčci a žáby / animal calls, stream, sea, crickets and frogs (rosnička / green treefrog: NPS, Theresa Thom). Jezero je z nahrávky moře / the lake is made from the sea recording.
- **Vlastní tvorba / Original work** – obydlí, tráva, voda, dub, javor, topol, osika, vrba, kaktusy, agáve, palmy, kukuřice a rákos (listí a kůra ze skenů výše), vítr, oheň, kobylky a hmyz v tropech / dwellings, grass, water, oak, maple, cottonwood, aspen, willow, cacti, agave, palms, corn and reeds (leaves and bark from the scans above), wind, fire, grasshoppers and tropical insects.
- Podklady vyrábějí / Assets are built by `scripts/build_scenes.py`, `build_camp.py`, `build_rocks.mjs`, `build_rocks_pad.py`, `build_plants.py`, `render_plants.py`, `pack_plants.py`, `build_sounds.py`. Bez fotoaparátu, mikrofonu, sledování a nového ukládání / No camera, microphone, tracking or new storage.

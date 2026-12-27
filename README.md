# Native Land

Interaktivní mapa domovin původních národů USA, Kanady a Mexika. Česky a anglicky.

**Aplikace: https://sladkymartin2005.github.io/Native-land/**

- **iPhone:** otevři adresu v Safari, klepni na Sdílet a zvol „Přidat na plochu“.
- **Mac:** otevři adresu v Safari a v nabídce Soubor zvol „Přidat do Docku“.

## Co umí

- Mapa na zeměkouli: skutečný reliéf hor i mořského dna v tlumených přírodních barvách, 72 národů a kultur v barvách jedenácti krajin.
- Přes 31 tisíc dnešních měst a obcí, které přibývají s přiblížením, a 173 míst k objevení (historická a posvátná místa, bojiště, parky, muzea).
- Siluety zvířat na mapě, po klepnutí s krátkým příběhem.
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

### Rekonstrukce / Reconstruction · #camera/sioux
Lakotové, údolí Little Bighornu, léto kolem roku 1870. Přibližná ukázka, poloha je smyšlená.
Lakota, Little Bighorn valley, summer c. 1870. Illustrative camp, fictional location.

- [Aktá Lakota Museum](https://aktalakota.stjo.org/lakota-tipi/) – kruh a orientace / layout and orientation. [W. H. Over Museum](https://whovermuseum.org/exhibit-lakota-family-camp/) – kůže / hides.
- [National Park Service](https://irma.nps.gov/DataStore/FileSource/Get/2190511?filename=1+libirpt.pdf) – vegetace / vegetation.
- [Three.js Authors r160](https://github.com/mrdoob/three.js/tree/r160) – MIT, vendor/three/LICENSE.
- [Sergej Majboroda, Quarry 01, Poly Haven](https://polyhaven.com/a/quarry_01) – CC0. Horní polokoule / upper hemisphere, RGBE 512×128, [HDR source](https://github.com/mrdoob/three.js/blob/dev/examples/textures/equirectangular/quarry_01_1k.hdr).
- Native Land · vlastní tvorba / original project assets in js/camera.js and media/camera. Procedural models and Web Audio. Landscape, plant and surface artwork created with OpenAI ImageGen. No camera, microphone, tracking or new storage.

Reconstruction textures · Native Land, original AI-assisted artwork (OpenAI ImageGen). `grove.webp` contains cottonwoods and prairie plants, `hide.webp` simulates sewn hides. Reflections, smoke and individual grass blades are rendered locally.

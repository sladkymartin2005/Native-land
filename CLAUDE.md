# Native Land – pravidla projektu

Interaktivní mapa domovin původních národů USA, Kanady a Mexika: 72 národů a kultur, tisíce měst, 173 míst, zvířata, příběhy s orlem, události, kvíz.
Čeština a angličtina.

- Běží jako statický web na **GitHub Pages**: https://sladkymartin2005.github.io/Native-land/
  (stará adresa martinsladky2005.github.io už nefunguje).
- Majitel ji používá hlavně jako aplikaci na ploše iPhonu (SE 2020) a v Docku na Macu
  („Přidat na plochu“ / „Přidat do Docku“ v Safari).
- **S majitelem komunikuj vždy česky**, i v krátkých průběžných zprávách. Je to začátečník:
  žádný žargon, konkrétní kroky, adresy celé.

## Jak se změny dostanou do aplikace

1. Uprav soubory, vyzkoušej (viz Testování).
2. **Zvyš číslo v `version.json`**. Podle něj `index.html` přidá `?v=` ke stylům, skriptům i datům a otevřená
   aplikace se sama přenačte (kontrola každých 15 s, na úvodní obrazovce hned).
3. Commit a push na `main`. GitHub Pages nasadí za ~30–60 s.
4. Majiteli potvrď, že je to nahrané, a co přesně se změnilo.

## Struktura (bez sestavování, čisté ES moduly)

- `index.html` – kostra; malý skript v `<head>` načte `version.json` a vypíše styly, `importmap` (`nl/…` → `js/….js?v=`) a `js/main.js`.
  Nový modul přidej do seznamu v tomto skriptu.
- `js/strings.js` – texty rozhraní `klíč: [česky, anglicky]`, názvy obydlí a barviv.
- `js/core.js` – stav `S`, data `D`, hledání, filtry, výpočty nad územím, deník (localStorage, předpona `nl2:`).
- `js/map.js` – MapLibre: zeměkoule, reliéf, území, popisky, vrstvy, pohyb kamery, trasy.
- `js/panel.js` – panel (telefon na výšku: polohy mini / polovina / celý a tažení prstem; jinak sloupec vlevo).
- `js/views.js` – obrazovky v panelu. `js/time.js` – časová osa. `js/story.js` – přehrávač příběhů. `js/quiz.js` – kvíz.
- `js/art.js` – barevné obrázky obydlí, ikony, znak orla `eagleMark()` (SVG v kódu, barvy `--eb` a `--ew`) a barvy oblastí `PIGMENT`.
- `js/scene.js` – kreslené krajiny 11 oblastí s obydlími (SVG kódem): `landPic`, `bandPic` (pruh v Národech), `nationPic`, `storyPic`. Denní dobu příběhu určuje `TIME`, Kolumbus má vlastní moře `carib`.
- `js/ink.js` – značky na mapě: siluety zvířat (`beast`), města, místa (`placeIcon`) a směrovka s orlem.
- `js/eagle.js` – orel shora: mávání (`pose`), průvodce příběhem (`guide`), let k náhodnému objevu (`flight`).
- `js/shapes.js` – malé mapky v panelu ve stejnoplochém zobrazení: tvar domoviny (`homeland`), srovnání rozlohy s Českem, anglicky s ostrovem Irsko (`scalePair`), dvě domoviny v porovnání (`twoLands`),
  trasa příběhu (`routeMark`) a mapa objevů v Deníku (`discovery`). Kreslí se jen z dat aplikace.
- `js/legal.js` – právní stránky (soukromí, úložiště, podmínky, licence, respekt), řádek dole a mazání uložených dat.
- `js/intro.js` – úvod, orel, hlas dravce. `js/main.js` – start, klepnutí, adresy `#cherokee`, `#story/slzy`, `#region/plains`, `#compare/navajo/hopi`, `#legal/privacy`, aktualizace.
- `css/style.css` – vzhled; telefon na výšku = `body.phone`, telefon na šířku = `@media (max-height: 500px)`.
- `data/tribes.json` (česky, ručně formátovaný – zachovej formátování), `data/tribes.en.json`, `data/territories.geojson`,
  `data/facets.json` (obživa, obydlí, hlavní domovina), `data/base/` (podklad z Natural Earth, `scripts/build_base.py`), rezervace.
- `content/places.txt` (místa na mapě) a `content/fauna.txt` (zvířata) mají vlastní skripty `scripts/build_places.py` a `scripts/build_fauna.py`.
- `data/towns/` – města a obce z GeoNames po čtvercích 4°; `base.json` se načte první, čtverce až po přiblížení (`needTowns`, `loadTowns` v `js/map.js`).
- `data/base/biomes.webp`, `glow.geojson`, `sea.geojson` – tlumený podklad mapy se stínovanými horami, lem území a poledníky (`scripts/build_land.py`, `build_glow.py`).
- `data/base/ocean.webp` a `ocean.geojson` – mořské dno podle skutečných hloubek (`scripts/build_ocean.py`; `k: 1` = výřez pod obrázkem, `k: 0` = zbytek světa v barvě pozadí).
- `data/base/outline.json` – zjednodušené obrysy Severní Ameriky, Česka a ostrova Irsko pro malé mapky (`scripts/build_outline.py`).
- `media/icon.svg` – zdroj ikony; `icon-512.png`, `apple-touch-icon.png` a `favicon.png` jsou z něj vykreslené. `media/contours.webp` – vrstevnice Denali do tmavých záhlaví.
- `content/*.txt` – texty profilů, příběhů, událostí a oblastí v obou jazycích. **Po úpravě spusť `python3 scripts/build_content.py`**,
  vyrobí `data/profiles.*.json`, `stories.json`, `events.json`, `topics.json` (texty 11 krajin a 13 jazykových rodin jsou v `content/topics.txt`).
  Osobnost, jejíž jméno se v angličtině liší, má zápis `česky || anglicky | roky | česky | anglicky`.
- `data/gallery.json` + `data/gallery/*.webp` – fotografie národů: `{id: [{f soubor, t [česky, anglicky], a autor nebo [česky, anglicky],
  l licence („CC0“, „Public Domain“, „CC BY-SA 4.0“…), s adresa zdroje, w, h}]}`, nejvýš 4 na národ, delší strana 900 px.
  Místo uložení a odkaz na licenci si aplikace odvodí sama (`credit()` v `js/views.js`).
- `data/land.json` + `data/land/*.webp` – skutečná fotka každé z 11 oblastí (na stránce oblasti, `landPhoto` v `js/core.js`) a údaje o fotce v úvodu (`extra.intro`).
- `data/reservations-*.geojson` – dnešní rezervace (USA a Kanada, zjednodušené tvary).

## Dohodnutá pravidla (neměnit bez výslovného přání majitele)

- **Hlavní je mapa a objevování národů.** Časová osa je jen doplněk, který si člověk zapne tlačítkem „V čase“. Ve výchozím stavu není vidět, nedominuje obrazovce a **nikdy se sama nespouští**.
- **Mapa je střízlivý atlas, ne dětská mapa** (přání majitele 26. 12. 2026): tlumené přírodní barvy, skutečný stínovaný reliéf a mořské dno, tenké linky území, popisky písmem BC Sans,
  nenápadná směrovka s orlem. **Žádné kreslené hory, stromy ani kaktusy, bílé obrysy, záře a syté barvy.** Města a místa přibývají při přibližování; při kvízu a časové ose se schovají.
- **Zvířata jsou na mapě jako malé siluety** a klepnutím se otevře jejich příběh. **Nic se nesbírá:** žádné počítání nalezených zvířat, žádné odznaky, medaile ani oznámení o nich.
- **Obrazový atlas v panelu:** Objevuj začíná horou z úvodu s nápisem za štítem (`media/smith-head*.webp`), oblasti v Národech mají kreslený pruh krajiny, každý národ domeček a tvar domoviny,
  příběhy jsou kreslené karty se skutečnou trasou, kvíz má obrázky z dat aplikace a Deník mapu objevů, která se vybarvuje.
- **Orel je symbol aplikace:** znak v liště, ikona, růžice na mapě, průvodce příběhy, let k náhodnému objevu, řádek dole. Nikdy ne orlí pera jako odměna ani ozdoba.
- **Vzhled:** tmavý smrk s vrstevnicemi v záhlaví, šedozelená mlha, akcent kukuřičná žlutá; ohnivá `--ember` jen pro Náhodný objev a ikonu; jinak má barvu jen národ a krajina.
  Nadpisy Grenze, text BC Sans. Žádné přechodové tapety, emoji ani cizí ikony.
- **Úvod:** fotka skal Smith Rock ve večerním světle (Oregon, Patrick Bösiger, CC0; `media/smith-wide*.webp` na šířku a `smith-tall*.webp` na výšku vyrábí `scripts/build_intro.py`) s nápisem za vrcholky, Vstoupit, přelet orla (na výšku zdola nahoru), který odkrývá mapu. Klepnutím se dá přeskočit,
  v Nastavení vypnout. Orel letí i při „Omezit pohyb“. Fotku Smith Rocku si vybral majitel 26. 12. 2026; na fotce nechce sníh a má rád večerní světlo.
- **Hudba:** žádná, aplikace je tichá (jen hlas dravce v úvodu, dá se vypnout). Žádná hudba chráněná autorským právem ani s licencí „jen nekomerčně“.
- **Věcná správnost:** jen ověřené údaje a přesné názvy míst; odhady označit; zdroje v „O datech a zdrojích“.
- **Úcta:** nekreslit ani nezveřejňovat obřadní předměty, masky, kačiny, pískové malby a lidské ostatky.
- **Právní opatrnost:** žádné vlajky ani pečeti národů (jen odkaz), žádné fotky dnešních soukromých osob, žádná novodobá umělecká díla bez doložené licence.
- **Barevné domečky (obydlí) u národů zůstávají**: v seznamu, v hlavičce profilu, na kartách, v porovnání i kvízu. Majitel je má rád.
- **Kreslené krajiny s obydlími** (`js/scene.js`) patří k příběhům, oblastem a národům; majitel si je 26. 12. 2026 výslovně vyžádal zpět místo fotek. Obrázek je nahoře, název v barevném pruhu pod ním, aby nezakrýval obydlí.
  Skutečné fotky krajin jsou jen v úvodu, v záhlaví Objevuj a v textu stránky oblasti. Texty bez reklamních frází, vykřičníků a uvítacích nadpisů.
- **Obrázky, zvuky, písma:** jen volná licence, vždy autor, licence a zdroj v aplikaci i v `README.md`.
  Wikimedia omezuje stahování: používej náhledy (`iiurlwidth` → `thumburl`) a respektuj Retry-After.
- Všechny texty v obou jazycích. Tlačítka nejméně 44 bodů.

## Soukromí a právní stránky (povinné)

- **Při každé nové funkci, která něco ukládá nebo volá cizí server, uprav `js/legal.js`**: seznam `KEYS`, texty Soukromí a Úložiště
  v obou jazycích a datum `VALID`. Totéž při změně zdrojů a licencí (`CREDITS`). Texty jen podle toho, co aplikace opravdu dělá.
- Současný stav: žádné cookies, analytika, účty ani formuláře. Ukládá se jen `localStorage` s předponou `nl2:` a na okamžik `nl-update` v `sessionStorage`.
  Cizí servery: GitHub Pages (hosting) a `s3.amazonaws.com` (výšky pro reliéf). Dokud člověk nic neotevře, neukládá se nic.
- **Lišta se souhlasem není potřeba**, dokud se ukládá jen to, co je nutné pro funkci. **Kdyby se přidala analytika, reklama, vložené video
  nebo jiné měření, musí být předem souhlas** a nic se nesmí načíst, dokud ho člověk nedá.
- Všechny ukládané klíče musí mít předponu `nl2:`, aby je smazalo tlačítko „Smazat moje uložená data“ (nikdy `localStorage.clear()`, adresu sdílí i jiné projekty).
- **Kontakt na provozovatele** (`CONTACT` v `js/legal.js`) je zatím prázdný a stránky říkají, že se doplní. Jméno ani e-mail majitele nevkládej, dokud výslovně neřekne, co má být veřejné.

## Testování

```bash
python3 -m http.server 8765    # z kořene repozitáře, pak http://localhost:8765
```

Playwright s Chromiem potřebuje pro mapu softwarové WebGL:
`args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']`.
`?norelief` v adrese vypne reliéf (rychlejší zkoušky), `document.documentElement.map-idle` = mapa je připravená, `window.nlMap` = mapa.
Zkoušej 375×667 (iPhone SE na výšku), 667×375 (na šířku), 1440×900 (Mac): úvod, klepnutí na území, profil, hledání, filtry,
„Kdo tu žil?“, příběh, kvíz, porovnání, časovou osu, angličtinu. Konzole bez chyb.

## Rekonstrukce osad
- Zatím jen #camera/sioux a odkaz v profilu. Další šest až po schválení, potom další skupiny a ikony schválených scén (44 bodů, bez kolizí, skrýt v kvízu a čase).
- `js/camera.js` = okno, ovládání a zvuk; `js/camp.js` = scéna a dokončení obrazu (terén s displacementem, fraktální stromy, tráva s alpha maskou, stíny PCSS, SSAO, rovinný odraz, flow mapa, částice, sluneční paprsky, bloom).
  Majitel chce co nejrealističtější vzhled, nic kresleného: povrchy z fotografií a skenů CC0 (Poly Haven), obloha a světlo z HDR fotografie. Podklady vyrábí `scripts/build_camp.py` a `scripts/build_rocks.mjs`, retuš moderních prvků je v `scripts/camp_retouch.json`.
- js/camera.js, js/camp.js a vendor/three až při otevření. data/scenes.json určuje období, místo, obydlí a jedinečné uspořádání. Jen místní soubory, do 12 MB na scénu. Žádné ukládání ani přístup ke skutečné kameře.
- Vždy označit rekonstrukci, odhady a zdroje v obou jazycích. Ověřit profil, obydlí, vegetaci a období. Bez lidí, obřadních předmětů, hrobů a posvátných míst. Jen zde lze po klepnutí přehrávat přírodní zvuky bez hudby. Při skrytí pozastavit, při zavření uvolnit prostředky a obnovit mapu.
- Kontrolovat čtyři směry, pohyb vody a větví, snížený pohyb, statickou náhradu a obě orientace telefonu.

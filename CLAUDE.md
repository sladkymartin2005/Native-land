# Native Land – pravidla projektu

Interaktivní mapa domovin původních národů USA, Kanady a Mexika: 72 národů a kultur, příběhy, události, kvíz.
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
- `js/art.js` – barevné obrázky obydlí, ikony a značka `MARK` (SVG v kódu) a barvy oblastí `PIGMENT`.
- `js/intro.js` – úvod, orel, hlas dravce. `js/main.js` – start, klepnutí, adresy `#cherokee`, `#story/slzy`, `#region/plains`, `#compare/navajo/hopi`, aktualizace.
- `css/style.css` – vzhled; telefon na výšku = `body.phone`, telefon na šířku = `@media (max-height: 500px)`.
- `data/tribes.json` (česky, ručně formátovaný – zachovej formátování), `data/tribes.en.json`, `data/territories.geojson`,
  `data/facets.json` (obživa, obydlí, hlavní domovina), `data/base/` (podklad z Natural Earth, `scripts/build_base.py`), rezervace.
- `content/*.txt` – texty profilů, příběhů, událostí a oblastí v obou jazycích. **Po úpravě spusť `python3 scripts/build_content.py`**,
  vyrobí `data/profiles.*.json`, `stories.json`, `events.json`, `topics.json` (texty 11 krajin a 13 jazykových rodin jsou v `content/topics.txt`).
  Osobnost, jejíž jméno se v angličtině liší, má zápis `česky || anglicky | roky | česky | anglicky`.
- `data/gallery.json` + `data/gallery/*.webp` – fotografie národů: `{id: [{f soubor, t [česky, anglicky], a autor nebo [česky, anglicky],
  l licence („CC0“, „Public Domain“, „CC BY-SA 4.0“…), s adresa zdroje, w, h}]}`, nejvýš 4 na národ, delší strana 900 px.
  Místo uložení a odkaz na licenci si aplikace odvodí sama (`credit()` v `js/views.js`).
- `data/land.json` + `data/land/*.webp` – fotky krajin 11 oblastí (`-s` = náhled), hlavičky národů `hero` a příběhů `stories` (jméno souboru z galerie;
  hvězdička = snímek má papírový okraj a přiblíží se). Obrázky skládají `landPic`, `heroPic`, `thumbPic`, `storyPic` v `js/core.js`.
- `data/reservations-*.geojson` – dnešní rezervace (USA a Kanada, zjednodušené tvary).

## Dohodnutá pravidla (neměnit bez výslovného přání majitele)

- **Hlavní je mapa a objevování národů.** Časová osa je jen doplněk v režimu „V čase“, ve výchozím stavu není vidět a **nikdy se sama nespouští**.
- **Vzhled:** tmavý smrk, šedozelená mlha, jediný akcent kukuřičná žlutá; barvu má jen národ a krajina (podle skutečných barviv).
  Nadpisy Grenze, text BC Sans. Žádné přechodové tapety, emoji ani cizí ikony.
- **Úvod:** fotka hor (Glacier Bay, volné dílo NPS) s nápisem za vrcholky, Vstoupit, přelet orla (na výšku zdola nahoru), který odkrývá mapu. Klepnutím se dá přeskočit,
  v Nastavení vypnout. Orel letí i při „Omezit pohyb“.
- **Hudba:** žádná, aplikace je tichá (jen hlas dravce v úvodu, dá se vypnout). Žádná hudba chráněná autorským právem ani s licencí „jen nekomerčně“.
- **Věcná správnost:** jen ověřené údaje a přesné názvy míst; odhady označit; zdroje v „O datech a zdrojích“.
- **Úcta:** nekreslit ani nezveřejňovat obřadní předměty, masky, kačiny, pískové malby a lidské ostatky.
- **Právní opatrnost:** žádné vlajky ani pečeti národů (jen odkaz), žádné fotky dnešních soukromých osob, žádná novodobá umělecká díla bez doložené licence.
- **Barevné domečky (obydlí) u národů zůstávají**: v seznamu, v hlavičce profilu, na kartách, v porovnání i kvízu. Majitel je má rád.
- **Krajiny jen skutečné fotografie**, žádné kreslené ani generované scény. Texty bez reklamních frází, vykřičníků a uvítacích nadpisů.
- **Obrázky, zvuky, písma:** jen volná licence, vždy autor, licence a zdroj v aplikaci i v `README.md`.
  Wikimedia omezuje stahování: používej náhledy (`iiurlwidth` → `thumburl`) a respektuj Retry-After.
- Všechny texty v obou jazycích. Tlačítka nejméně 44 bodů.

## Testování

```bash
python3 -m http.server 8765    # z kořene repozitáře, pak http://localhost:8765
```

Playwright s Chromiem potřebuje pro mapu softwarové WebGL:
`args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']`.
`?norelief` v adrese vypne reliéf (rychlejší zkoušky), `document.documentElement.map-idle` = mapa je připravená, `window.nlMap` = mapa.
Zkoušej 375×667 (iPhone SE na výšku), 667×375 (na šířku), 1440×900 (Mac): úvod, klepnutí na území, profil, hledání, filtry,
„Kdo tu žil?“, příběh, kvíz, porovnání, časovou osu, angličtinu. Konzole bez chyb.

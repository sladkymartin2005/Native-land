# Native Land – pravidla projektu

Interaktivní historická mapa území indiánských kmenů a původních národů USA, Kanady a Mexika
s časovou osou (rok 1000 – dnes), vlajkami, populací, událostmi a přepínáním čeština / angličtina.

- Běží jako statický web na **GitHub Pages**: https://martinsladky2005.github.io/Native-land/
- Majitel ji používá hlavně jako aplikaci na ploše iPhonu (SE 2020) a v Docku na Macu
  („Přidat na plochu“ / „Přidat do Docku“ v Safari).
- **S majitelem komunikuj vždy česky**, i v krátkých průběžných zprávách. Je to začátečník:
  žádný žargon, konkrétní kroky, adresy celé.

## Jak se změny dostanou do aplikace

1. Uprav soubory, vyzkoušej (viz Testování).
2. **Zvyš číslo v `version.json`** (`{"v": "27"}` → `"28"` …). Podle něj se načtou nové
   `style.css`, `i18n.js`, `app.js` a data (`?v=` v adresách) a otevřená aplikace se sama přenačte.
   Bez změny `version.json` ji uživatelé uvidí až po vypršení mezipaměti (až 10 minut).
3. Commit a push na `main`. GitHub Pages nasadí za ~30–60 s; aplikace to pozná do 15 s.
4. Majiteli potvrď, že je to nahrané, a co přesně se změnilo.

## Struktura

- `index.html` – kostra stránky; v `<head>` malý skript načte `version.json` a připojí
  styly a skripty s tou verzí (`window.APP_V`). Meta značky pro „Přidat na plochu“ + `manifest.webmanifest`.
- `app.js` – celá aplikace (Leaflet 1.9.4 ve `vendor/`): mapa, časová osa, seznam národů a detail,
  vrstvy, úvod s orlem, hudba, Kolumbova plavba 1492, průvodce, nápověda, zvětšení vlajek,
  lišta pro procházení území na telefonu (`#tbar`), automatická aktualizace (konec souboru).
- `i18n.js` – texty rozhraní `window.I18N.cs` / `.en` (každý nový text přidej do obou).
- `style.css` – styly; telefon = `@media (max-width: 820px)`.
- `data/tribes.json` (česky, ručně formátovaný – zachovej formátování), `data/tribes.en.json`
  (anglické texty), `data/territories.geojson`, rezervace USA/Kanady, `data/borders.geojson`.
- `data/flags/` + `CREDITS.json` (soubor, autor, licence, zdroj). `file` = velká verze pro zvětšení
  (SVG nebo `-hd.webp` 1920 px), `original_file` = menší náhled.
- `media/` – úvodní fotka (2 vrstvy: pozadí a hory), orel shora (tělo + 2 křídla), zvuk orla,
  hudba, lodě, ikony.
- `scripts/` – stahování vlajek z Wikimedia Commons, zostření rastrových vlajek.

## Dohodnutá pravidla (neměnit bez výslovného přání majitele)

- **Hudba:** jen původní flétnová skladba (`media/music.mp3`) a volba „Bez hudby“.
  Žádný Poslední Mohykán ani jiná hudba chráněná autorským právem.
- **Časová osa** začíná rokem 1000 a po úvodu se sama rozběhne.
- **Úvod:** nápis Native Land za horami, tlačítko Vstoupit, přelet orla (na telefonu zdola nahoru),
  který za sebou odkrývá mapu. Orel letí i při „Omezit pohyb“. Na úvodu není tlačítko nápovědy;
  výběr jazyka je na telefonu dole v rohu, aby nezakrýval nápis.
- **Kolumbus 1492:** realistické lodě (fotky replik), přesná místa odplutí/přistání;
  značka 1492 po odplutí lodí z mapy zmizí.
- **Vrstvy** vlevo dole a sbalitelné; menu Národy sbalitelné.
- **Telefon:** nad časovou osou řádek s rychlostí „1×“ a „všechna období“, pod ním rok s celým
  názvem období. V detailu národa klepnutí na území zavře menu a ukáže lištu nad mapou
  se šipkami ‹ › na další území.
- **Věcná správnost:** jen přesné názvy míst; údaje s odhadem označit; zdroje v „O datech a zdrojích“.
- **Vlajky:** ostré, po kliknutí vycentrované přes skoro celé okno bez bílého rámečku,
  s autorem a licencí. Wikimedia omezuje stahování originálů – použij standardní náhledy
  (`iiurlwidth=1920` → `thumburl`) a respektuj Retry-After.
- Licence obrázků a zvuků uváděj v `README.md` a v „O datech a zdrojích“.

## Testování

```bash
python3 -m http.server 8765    # z kořene repozitáře, pak http://localhost:8765
```

Playwright s Chromiem: projdi úvod (tlačítko `#intro-go`, orel ~6 s), časovou osu, detail národa
(`#lenape` má 3 území), zvětšení vlajky, průvodce (`localStorage.tourSeen`), angličtinu
a telefon (`devices['iPhone SE']`, `devices['iPhone 13']`, i na šířku). Konzole bez chyb
(404 na volitelném `data/nativeland.geojson` je v pořádku).

# Homelands – pravidla projektu

Interaktivní mapa domovin původních národů USA, Kanady a Mexika: 72 národů a kultur, tisíce měst, 173 míst, zvířata, příběhy s orlem, události, kvíz.
Čeština a angličtina. Poprvé se otevře podle jazyka zařízení (čeština a slovenština česky, jinak anglicky).

- Běží jako statický web na **GitHub Pages**: https://sladkymartin2005.github.io/Native-land/
  (stará adresa martinsladky2005.github.io už nefunguje).
- Majitel ji používá hlavně jako aplikaci na ploše iPhonu (SE 2020) a v Docku na Macu
  („Přidat na plochu“ / „Přidat do Docku“ v Safari).
- **S majitelem komunikuj vždy česky**, i v krátkých průběžných zprávách. Je to začátečník:
  žádný žargon, konkrétní kroky, adresy celé.

## Jak se změny dostanou do aplikace

1. Uprav soubory, vyzkoušej (viz Testování).
2. **Úplně nakonec spusť `python3 scripts/release.py`**. Zvýší číslo ve `version.json` i `index.html` a znovu sestaví `data/offline.json` (seznam souborů a jejich otisků pro použití bez internetu).
   Po něm už soubory neměň, jinak otisky nesedí. Podle čísla přidá `index.html` `?v=` ke stylům, skriptům i datům a otevřená
   aplikace se sama přenačte (kontrola každých 15 s, na úvodní obrazovce hned).
3. Commit a push na `main`. GitHub Pages nasadí za ~30–60 s. Ověř, že se nasadil právě poslední commit (`gh api "repos/sladkymartin2005/native-land/actions/runs?per_page=2"`): 28. 12. 2026 GitHub po nahrání znovu sestavil předchozí verzi a pomohlo až další nahrání.
4. Majiteli potvrď, že je to nahrané, a co přesně se změnilo.

## Struktura (bez sestavování, čisté ES moduly)

- `index.html` – kostra; malý skript v `<head>` načte `version.json` a vypíše styly, `importmap` (`nl/…` → `js/….js?v=`) a `js/main.js`.
  Nový modul přidej do seznamu v tomto skriptu.
- `js/strings.js` – texty rozhraní `klíč: [česky, anglicky]`, názvy obydlí a barviv.
- `js/core.js` – stav `S`, data `D`, hledání, filtry, výpočty nad územím, deník (localStorage, předpona `nl2:`). Vzdálenosti a rozlohy piš přes `far(km)` a `wide(km2)`: česky km a km², anglicky míle a km.
- `js/map.js` – MapLibre: zeměkoule, reliéf, území, popisky, vrstvy, pohyb kamery, trasy.
- `js/panel.js` – panel (telefon na výšku: polohy mini / polovina / celý a tažení prstem; jinak sloupec vlevo).
- `js/views.js` – obrazovky v panelu. Neznámou adresu zachytí obrazovka `gone` („Tady nic není“). `js/time.js` – časová osa. `js/story.js` – přehrávač příběhů. `js/quiz.js` – kvíz.
- `js/icons.js` – **všechny ikony na jednom místě** (od 29. 12. 2026): `icon(jméno)`, vlastní kresba na síti 24, čára 1,75, třída `f` = tónovaná plocha, `s` = plná plocha. Ikonu nekreslit jinde ani neopakovat pro jiný význam (domeček není „celá mapa“).
- `js/art.js` – barevné obrázky obydlí (od 30. 12. 2026 prokreslené: materiál, oblost a světlo zleva shora, tvary podle osad; každé je v dokumentu jednou v `<defs>`, `houseIcon` na něj jen odkazuje; **totemový sloup se nekreslí ani tady**), znak orla `eagleMark()` (SVG v kódu, barvy `--eb` a `--ew`) a barvy oblastí `PIGMENT`.
- `js/scene.js` – obrázky národů = záběry jejich 3D osad (`nationPic`), obrázky příběhů (`storyPic`; druhý parametr `true` = velký do záhlaví) a skutečné fotky krajin (`landPic`, `bandPic` = pruh v Národech).
  Fotky: originály → `scripts/grade_lands.py` (společný výřez a barvy → `data/land/<oblast>.webp`) → `scripts/build_lands.py` (náhledy `data/land/s`, pruhy `data/land/b`), popis a autoři v `data/land.json`.
  Národy: `media/nation` (1000 bodů) a `media/thumb` (560), obojí vyrábí `scripts/build_thumbs.py` ze snímků `media/camera/<id>.webp`; spusť ho po každé výměně snímku.
  Příběhy: `media/story` (1000 bodů) a `media/story/s` (560). Fotografie: originály → `python3 scripts/build_stories.py fotky <složka>` (výřez a společné barvy, tabulka `PHOTO`), popis a autoři v `data/land.json` pod `stories`.
  Jen Povstání Pueblanů a Pád Tenochtitlánu mají záběr osady: `scripts/art/jobs.json` (která osada, denní doba, natočení) → `scripts/art/shot.cjs` (záběry v plné kvalitě, asi půl minuty na jeden) → `scripts/build_stories.py <složka>`. Po viditelné změně osady záběr vyrob znovu.
- `js/journal.js` – Deník: zápisky s datem (`jot(druh, id)` v `js/core.js`, uložené v `nl2:log`), vlastní poznámky (`noteBox`, `nl2:notes`) a mapa objevů. `js/sheet.js` – tisk: profil národa jako list pro výuku, jinak čistý text obrazovky.
- `js/names.js` + `content/names.txt` – co znamenají jména na mapě (`scripts/build_names.py` → `data/placenames.json`).
- `js/trip.js` + `content/visits.txt` – plán cesty po muzeích a místech (`scripts/build_trips.py` → `data/trips.json`: silnice Natural Earth, otevřenost a oficiální odkazy ověřené v prosinci 2026). **Místo uzavřené veřejnosti se nenabízí a otevírací doba se nepíše**, jen odkaz.
- `js/offline.js`, `sw.js` – použití bez internetu (Cache Storage `nl-offline`). Seznamy souborů osad vyrábí `scripts/offline/camps.cjs`; spusť ho po změně scén, zvuků nebo pohledů dovnitř. Nová verze se stáhne celá a teprve potom vymění starou.
- `js/inside.js` – pohled dovnitř obydlí, `js/sound.js` – zvuky osad (obojí viz Osady).
- **Let orla** (přidáno 29. 12. 2026): `js/fly.js` = okno letu (orel z úvodu, řízení, kompas, jména míst, přistání v osadě, kroužení kolem místa), `js/land.js` = skutečná krajina ve skutečném měřítku (výšky z `s3.amazonaws.com`, skutečné barvy a porost `data/fly`, voda `data/water`; kraje lesa, stíny a zákryty dopočítá grafická karta při načtení čtverce), `js/woods.js` = prostorové stromy.
  **Krajina v letu nesmí vypadat kresleně, má mít co nejvíc skutečné kresby a ostrosti** (přání majitele 29. 12. 2026). Proto nic není vymyšlená skvrna ani malovaný vzor: barvu dává družice Sentinel-2 po 120 m, kresbu zblízka letecké skeny Poly Haven (`media/fly/ground.webp`, osm povrchů ve více velikostech, `scan`, `plain`, `cut` v `js/land.js`),
  les je seshora vykreslený ze skenů stromů a do 2,2 km (telefon) až 3,9 km (počítač) stojí v terénu jednotlivé stromy ze čtyř výšek a osmi stran. Slunce je ve všech podkladech stejné (`SUN` v `js/fly.js`, 252° a 38°); kdyby se změnilo, musí se podklady vyrobit znovu. Nepravidelnost okrajů se bere ze skenů (`bit`), ne z vymyšleného šumu. Drobné hrany a žlábky skal dodává sken stěny ve třech velikostech (`rocky`), les má tlumený olivový odstín (družice ho vidí do smaragdova) a každý strom jinou výšku a barvu. Mezi sněhem je skála šedá (`alp`, `crag` v `js/land.js`) a sníh se drží jen na mírnějších svazích, jinak vypadají velehory jako zelené skvrny v bílé.
  Podklady: `scripts/fly/mosaic.py` (stažení družicových snímků) → `scripts/build_fly.py` (`barvy`, `kusy`, `dlazdice`, `seznam` → `data/fly`; po změně zkontroluj celý světadíl na úrovni 5, vady na hranách snímků jsou tam hned vidět), `scripts/fly/trees.py` a `canopy.py` (Blender) → `pack.py` a `ground.py` (`media/fly`).
  Sousední čtverce mají různou podrobnost a jejich výšky bývají z jiného měření (v Arktidě až o 15 m). Stíny a sklon za okrajem se proto počítají vždy v jedné úrovni (`rank`, `lay`) a hrana přejde na výšku hrubšího souseda (`side`), jinak je v krajině vidět rovná čára.
  Když telefonu dojde grafická paměť, let se sám otevře znovu na stejném místě a úsporněji (`soar`, `lean` v `js/fly.js`).
  **Výpravy podle indicií v letu nejsou** (majitel je nechal smazat 29. 12. 2026) a nevracejí se. Let je volný: nic se nehledá, neměří ani neboduje. „Výpravy“ v aplikaci jsou jen příběhy krok za krokem.
  Mlha na začátku letu se rozestoupí, až když je krajina ostrá, nejpozději 9 s po prvních kusech (`first`, `calmed` v `js/fly.js`).
  Obrázek `media/fly/let.webp` na kartě v Objevuj je skutečný záběr z letu (`scripts/fly_shots.cjs`), po změně barev v `js/land.js` ho vyrob znovu. Podklady `data/fly` vyrábí `scripts/build_fly.py`. Do souborů bez internetu `data/fly`, `data/water` a `data/tiles/8` nepatří (velikost).
- **Okolí osad v letu 1 : 1 s webkamerou** (přání majitele 31. 12. 2026: „u webkamery je více zeleně, při letu kolem osad není skoro nic“; vzorem jsou záběry krajiny z Red Dead Redemption 2): do 208 m od středu stojí tytéž domy, věci, řeka nebo břeh, stromy, keře, květiny a kameny na týchž místech jako v osadě, dál plynule navazuje skutečný terén, voda a les.
  - `js/layout.js` = plán osady společný pro webkameru i let (terén, koryto, porost, louka); **měnit jen tady**, jinak se oba pohledy rozejdou. Pořadí náhodných čísel se nesmí změnit. `js/hamlet.js` = z plánu a skutečných výšek připraví mimo hlavní program síť domů, reliéf, vodu a seznam rostlin; každá souvislá voda má jednu hladinu, břeh od ní pozvolna stoupá.
  - `js/village.js` = domy, kameny, voda, kouř a země osady. **Barva a stíny země se jednou spočítají do obrázků** (`pA`–`pC` zblízka, `wA`–`wC` do 1,5 km), za letu se jen čtou. Pod vlastní zemí osady se krajina propadne (`pit` v `js/land.js`), aby se nepočítala dvakrát.
  - `js/sprout.js` = rostliny z plánu a louka, `js/grove.js` = les a keře dál od osady (rozmisťuje grafická karta podle svahu, vody a skutečného lesa). Každá rostlina je sken vykreslený ze čtyř výšek a osmi stran (`media/fly/p`, míry `data/fly/plants.json`); mezi snímky se přechází podle hloubky. Hloubka stromů se musí ukládat bez ztráty (`alpha_quality` 100), jinak se kmen rozpadne na kousky; svislé roviny korun musí být rovnoběžné (`stand`), jinak má koruna rovnou šikmou hranu. Koruny listnáčů jsou seshora tmavší než louka a ve škvírách mezi větvemi je stín (`gaps`).
  - Výroba: `scripts/fly/sites.py` (výšky, voda a les kolem osad → `data/fly/sites.json`, `data/fly/site`), `above.py` (Blender) → `pack_above.py` (rostliny), `ground.py` (`glade.webp` = povrchy zblízka).
  - Krajina se kreslí nejřidší sítí, jejíž odchylka je menší než půl bodu obrazovky (`sparse` v `js/land.js`); sklon se čte z obrázku `nx`, proto se stínování nemění. Chyby ve výškách (zářezy, jehly) opravuje `mend` v `js/shade.js`, platí i pro mapu zblízka.
  - Zkoušení: `nlFly.pose = [východ, sever, výška, směr, náklon]` (metry od osady, radiány) a `nlFly.step(čas, budget)` nastaví přesný záběr.
- `js/ink.js` – značky na mapě: siluety zvířat (`beast`), města, místa (`placeIcon`) a ikona osady.
- `js/compass.js` – kompas (střelka jako tlumená pružina, tažení otáčí mapu, klepnutí ji srovná na sever) a měřítko se souřadnicemi. Obrázky `media/compass-*.webp` vyrábí `scripts/compass/` (`metal.py` pouzdro a střelka v Blenderu, `dial.cjs` číselník česky a anglicky, `pack.py`). V kvízu, na časové ose, v příběhu a při měření je schovaný.
- `js/flight.js` – prostorový orel v úvodu a při načítání osady. Nad osadou letí po elipse kolem procent (`circle` v `js/camera.js`). Při zavření nebo skončení letu uvolnit grafický kontext. `js/eagle.js` – záložní kresba na plátno a průvodce příběhem (`guide`).
- `js/shapes.js` – malé mapky v panelu ve stejnoplochém zobrazení: tvar domoviny (`homeland`), srovnání rozlohy s americkým státem nejbližší velikosti, v obou jazycích stejně (`nearState`, `scalePair`), dvě domoviny v porovnání (`twoLands`),
  trasa příběhu (`routeMark`) a mapa objevů v Deníku (`discovery`). Kreslí se jen z dat aplikace.
- `js/legal.js` – právní stránky (soukromí, úložiště, podmínky, licence, přístupnost, opravy a odstranění, respekt), řádek dole a mazání uložených dat.
- `js/intro.js` – úvod, orel, hlas dravce. `js/main.js` – start, klepnutí, půjčené vrstvy (`lend`: události a místa se na mapě ukážou jen po dobu, kdy je otevřená jejich obrazovka), adresy záložek (`#quiz`, `#nations`, `#stories`, `#journal`), `#cherokee`, `#story/slzy`, `#region/plains`, `#compare/navajo/hopi`, `#trip/US-AZ`, `#camera/cheyenne/inside`, `#fly`, `#fly/navajo`, `#legal/privacy`, aktualizace.
- `css/style.css` – vzhled; telefon na výšku = `body.phone`, telefon na šířku = `@media (max-height: 500px)`.
- `data/tribes.json` (česky, ručně formátovaný – zachovej formátování), `data/tribes.en.json`, `data/territories.geojson`,
  `data/facets.json` (obživa, obydlí, hlavní domovina), `data/base/` (podklad z Natural Earth, `scripts/build_base.py`), rezervace.
- `content/places.txt` (místa na mapě) a `content/fauna.txt` (zvířata) mají vlastní skripty `scripts/build_places.py` a `scripts/build_fauna.py`.
- `data/towns/` – města a obce z GeoNames po čtvercích 4°; `base.json` se načte první, čtverce až po přiblížení (`needTowns`, `loadTowns` v `js/map.js`). Šestý údaj je stát nebo provincie z GeoNames (`scripts/build_town_states.py`, spustit po `build_places.py`); podle něj hledání rozumí i „Phoenix AZ“.
- Hledání (`nationResults` v `js/views.js`) prochází národy, příběhy, obydlí, místa, jména na mapě, města, osobnosti a zvířata; jiná běžná slova (teepee, igloo, buffalo) jsou v `ALSO`.
- `js/base.js` + `data/tiles/` + `data/heights/` – podklad mapy: vlastní dlaždice 512 bodů na 256 bodů obrazovky (úrovně 2–8: barvy podle družicového snímku a výšky, stínované hory a mořské dno, ostré pobřeží)
  a výšky pro 3D (úrovně 2–6, moře = 0). Obojí vyrábí `scripts/build_tiles.py` (zdroje a postup jsou v jeho záhlaví), seznam existujících dlaždic je v `index.json`. Úroveň 8 je jen na horách a u vody. **Ještě blíž** (úrovně 9–12) dopočítá `js/shade.js` mimo hlavní program svahy, skály a les z podrobných výšek
  z `s3.amazonaws.com`; barva i výšky na okraji musí pokračovat do sousední dlaždice (`near`, `hem`), jinak je na mapě vidět šev. Vypíná se „Podrobný reliéf zblízka“. Vodu a břehy zblízka kreslí čtverce 3° `data/water` a jména řek a jezer `data/water/names.json` (`scripts/build_water.py`, porost `scripts/build_cover.py`: ESA WorldCover, řeky TDX-Hydro s licencí CC BY-SA 4.0). Když server neodpoví, výšky se dopočítají z vlastních. **Nikdy se nevracet k jednomu obrázku přes celý světadíl, byl rozmazaný.**
- `data/base/glow.geojson`, `sea.geojson` – barevný lem uvnitř hranic území (jen na pevnině) a poledníky (`scripts/build_glow.py`).
- `data/base/names.json` – názvy moří, řek, pohoří a plání. Čáry pro popisky řek (`r`) počítá `scripts/build_ranges.py`, čáry pohoří (`l`) jsou zadané ručně. Moře a řeky kurzívou (`BC Sans Map Italic`), pohoří verzálkami podél hřebenů, a ty mají přednost před městy.
- Trasa příběhu i plánu cesty se kreslí jako červený inkoust (`route-l` ujeté, `route-r` zbývá, `stop-d`/`stop-k`/`stop-n` očíslované zastávky); stejná čísla má seznam v panelu.
- `data/base/outline.json` – zjednodušený obrys Severní Ameriky; `data/base/states.json` – tvary a rozlohy 50 amerických států pro srovnání (`scripts/build_outline.py`).
- `media/pigment.webp` – hromádka mletého barviva na stránce krajiny, barvu dostane ve stylu (`scripts/build_pigment.py`).
- `docs/audit` – zápis velké kontroly před zveřejněním v USA (fáze 0–11), `docs/usa` – připravené představení, text pro učitele a dopisy; nic z toho nebylo nikomu posláno. Obě složky jsou veřejné, nic soukromého do nich.
- `media/icon.svg` – zdroj ikony; `icon-512.png`, `apple-touch-icon.png` a `favicon.png` jsou z něj vykreslené. `media/contours.webp` – vrstevnice Denali do tmavých záhlaví.
- `content/*.txt` – texty profilů, příběhů, událostí a oblastí v obou jazycích. **Po úpravě spusť `python3 scripts/build_content.py`**,
  vyrobí `data/profiles.*.json`, `stories.json`, `events.json`, `topics.json` (texty 11 krajin a 13 jazykových rodin jsou v `content/topics.txt`).
  Osobnost, jejíž jméno se v angličtině liší, má zápis `česky || anglicky | roky | česky | anglicky`.
- `data/gallery.json` + `data/gallery/*.webp` – fotografie národů: `{id: [{f soubor, t [česky, anglicky], a autor nebo [česky, anglicky],
  l licence („CC0“, „Public Domain“, „CC BY-SA 4.0“…), s adresa zdroje, w, h}]}`, nejvýš 4 na národ, delší strana 900 px.
  Místo uložení a odkaz na licenci si aplikace odvodí sama (`credit()` v `js/views.js`).
- `data/land.json` + `data/land/*.webp` – skutečná fotka každé z 11 oblastí (na stránce oblasti, `landPhoto` v `js/core.js`), údaje o fotce v úvodu (`extra.intro`) a fotky příběhů (`stories`: popis v obou jazycích, autor, licence, odkaz).
- `data/reservations-*.geojson` – dnešní rezervace (USA a Kanada, zjednodušené tvary).

## Dohodnutá pravidla (neměnit bez výslovného přání majitele)

- **Hlavní je mapa a objevování národů.** Časová osa je jen doplněk, který si člověk zapne tlačítkem „V čase“. Ve výchozím stavu není vidět, nedominuje obrazovce a **nikdy se sama nespouští**.
- **Mapa je střízlivý atlas, ne dětská mapa** (přání majitele 26. 12. 2026): tlumené přírodní barvy, skutečný stínovaný reliéf a mořské dno, popisky písmem BC Sans,
  mosazný kompas s orlem, jemné poledníky se stupni a dvoubarevné měřítko. **Žádné kreslené hory, stromy ani kaktusy, bílé obrysy, záře a syté barvy.** **Území národů** má uvnitř hranice měkký barevný lem, který se ztrácí dovnitř, a tečkovanou čáru: hory zůstanou vidět, překryvy taky a je poznat, že hranice je přibližná (vybráno 28. 12. 2026 z šesti způsobů porovnaných na snímcích). U moře a jezer tvoří hranici břeh. Výplň malých území při přiblížení slábne (`wash` v `js/map.js`), jinak fialová přes zelenou krajinu zešedne.
  **3D:** náklon 58°, převýšení podle přiblížení od 13násobku po 1,8násobek (`HIGH` v `js/map.js`), po zapnutí se hory zvednou z roviny. Města a místa přibývají při přibližování; při kvízu a časové ose se schovají.
- **Zvířata jsou na mapě jako malé siluety** a klepnutím se otevře jejich příběh. **Nic se nesbírá:** žádné počítání nalezených zvířat, žádné odznaky, medaile ani oznámení o nich.
- **Obrazový atlas v panelu:** Objevuj začíná horou z úvodu s nápisem za štítem (`media/smith-head*.webp`), oblasti v Národech mají pruh ze skutečné fotky krajiny, každý národ domeček a tvar domoviny,
  příběhy jsou karty s fotografií toho, o čem vyprávějí, a skutečnou trasou, kvíz má obrázky z dat aplikace a Deník mapu objevů, která se vybarvuje, a fotky krajin.
- **Orel je symbol aplikace:** znak v liště, ikona, číselník kompasu, průvodce příběhy, řádek dole. **Na konci příběhu dosedne do posledního místa a zůstane sedět** (přání majitele 28. 12. 2026; `sit` v `js/eagle.js`, obrázek `media/eagle-perch.webp` ze `scripts/eagle_perch.py`). Nikdy ne orlí pera jako odměna ani ozdoba.
- **Vzhled:** tmavý smrk s vrstevnicemi v záhlaví, šedozelená mlha, akcent kukuřičná žlutá; ohnivá barva je jen v ikoně; jinak má barvu jen národ a krajina.
  Nadpisy Grenze, text BC Sans. Žádné přechodové tapety, emoji ani cizí ikony. Žádné prostrkané nadpisky velkými písmeny ani vlajky u jazyků. Číslice jsou všude v plné výšce (`lining-nums`). **Velikosti písma jen 12, 13, 14, 15, 16, 17, 19, 21, 24, 27, 30, 34, 38 a 42 bodů** (popisky lišty na šířku 11), **zaoblení jen 4, 10, 12, 16 a 20** a kruhy.
- **Úvod:** fotka skal Smith Rock ve večerním světle (Oregon, Patrick Bösiger, CC0; `media/smith-wide*.webp` na šířku a `smith-tall*.webp` na výšku vyrábí `scripts/build_intro.py`) s nápisem za vrcholky, Vstoupit, přelet orla (na výšku zdola nahoru), který odkrývá mapu. Klepnutím se dá přeskočit,
  v Nastavení vypnout. Orel letí i při „Omezit pohyb“. Fotku Smith Rocku si vybral majitel 26. 12. 2026; na fotce nechce sníh a má rád večerní světlo.
- **Hudba:** žádná. Zvuk má jen hlas dravce v úvodu a příroda v osadách, obojí se dá vypnout. Žádná hudba chráněná autorským právem ani s licencí „jen nekomerčně“.
- **Věcná správnost:** jen ověřené údaje a přesné názvy míst; odhady označit; zdroje v „O datech a zdrojích“.
- **Úcta:** nekreslit ani nezveřejňovat obřadní předměty, masky, kačiny, pískové malby a lidské ostatky. Totéž předměty nejistého účelu (možné amulety) a klanové znaky včetně modelů totemových sloupů.
- **V osadách nejsou žádné vlajky** (rozhodnutí majitele 30. 12. 2026, ruší dřívější vlajky Irokézů, Šajenů a Arapahů) a nevracejí se: ani dnešní vlajky národů, ani USA nebo Británie, ani když je tam doložil dobový pramen. V profilu národa zůstává jen odkaz na jeho vlajku.
- **Právní opatrnost:** žádné pečeti ani vlajky národů (jen odkaz v profilu), žádné fotky dnešních soukromých osob, žádná novodobá umělecká díla bez doložené licence.
- **Barevné domečky (obydlí) u národů zůstávají**: v seznamu, v hlavičce profilu, na kartách, v porovnání i kvízu. Majitel je má rád.
- **Obrázky národů jsou skutečné záběry našich 3D osad** (přání majitele 30. 12. 2026, ruší dřívější malované obrázky): bez tlačítek, bez překreslení a filtrů. Malby ani ploché siluety se nevracejí, fotografiemi se nenahrazují.
  Denní pohled bez zvířat, všude stejný obrázek (karta dne, seznam, profil, porovnání, Deník, kvíz).
- **Příběhy mají skutečnou fotografii toho, o čem vyprávějí** (přání majitele 30. 12. 2026): divocí koně, bizoni, lední medvěd na ledu, hory a pobřeží na trase. Osada je jen tam, kde je příběh přímo o městě nebo vesnici (Povstání Pueblanů, Pád Tenochtitlánu).
  Všech 13 fotek je CC0 z iNaturalist (veřejný archiv `inaturalist-open-data` na `s3.amazonaws.com`, tabulky fotek, pozorování a autorů s místem, datem a licencí; originály do 2048 bodů). Wikimedia automatické stahování odtud odmítá, neobcházet.
  Jen volné dílo nebo CC0 a u snímků amerických úřadů jen práce jejich zaměstnanců (když je v popisu jméno soukromé osoby, fotku nepoužít), pokud možno přímo z místa příběhu, bez lidí, cest, plotů a staveb, bez posvátných míst, která národ nechce ukazovat.
  Autor, místo a rok jsou na úvodní stránce příběhu i v „O datech a zdrojích“. Obrázek je nahoře, název v barevném pruhu pod ním. Nic tak tmavého, aby na malé kartě nebylo poznat, co na fotce je.
- **Krajiny (11 oblastí) jsou skutečné fotografie** (přání majitele 28. 12. 2026): všechny jen volné dílo nebo CC0, všechny stejný druh záběru (daleký výhled, obzor ve 40 % výšky, bez lidí, cest a staveb, žádný detail stromů) a stejné barvy podle `scripts/grade_lands.py`. Texty bez reklamních frází, vykřičníků a uvítacích nadpisů.
- **Obrázky, zvuky, písma:** jen volná licence, vždy autor, licence a zdroj v aplikaci i v `README.md`.
  Wikimedia omezuje stahování: používej náhledy (`iiurlwidth` → `thumburl`) a respektuj Retry-After.
- Všechny texty v obou jazycích. Tlačítka nejméně 44 bodů.
- **Slovo Eskymák** jen tam, kde se vysvětluje, že je cizí a starší. Jazyková rodina je inuitsko-jupicko-unanganská.

## Soukromí a právní stránky (povinné)

- **Při každé nové funkci, která něco ukládá nebo volá cizí server, uprav `js/legal.js`**: seznam `KEYS`, texty Soukromí a Úložiště
  v obou jazycích a datum `VALID`. Totéž při změně zdrojů a licencí (`CREDITS`). Texty jen podle toho, co aplikace opravdu dělá.
- Současný stav: žádné cookies, analytika, účty ani formuláře. Ukládá se jen `localStorage` s předponou `nl2:`, na okamžik `nl-update` v `sessionStorage` a na výslovné přání soubory k použití bez internetu (`nl-offline` a `sw.js`).
  Poloha („Kde právě jsem“, `ACT.here` v `js/main.js`) se zjišťuje jen na klepnutí, zaokrouhlí se na setiny stupně a **nikdy se neukládá, neposílá ani nepíše do adresy**. Mapa se přitom nepřiblíží přes 5,4, aby se nevolal server s výškami.
  Které servery smí aplikace volat, hlídá i prohlížeč: značka Content-Security-Policy v `index.html`. Nový server se musí přidat tam i do `js/legal.js`.
  Cizí servery: GitHub Pages (hosting) a `s3.amazonaws.com` (podrobné výšky, jen při velkém přiblížení mapy a v letu orla). Dokud člověk nic neotevře, neukládá se nic.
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
Po každé změně výpočtů pro grafickou kartu (`js/camp.js`, `water.js`, `ground.js`, `pelt.js` a další) spusť i `scripts/check_shaders.cjs` na velikosti telefonu **i** počítače: telefon skládá jiné programy a chybný se jen tiše nevykreslí (30. 12. 2026 by tak na iPhonu chyběla zem).

## Jazyk a slova (přání majitele 27. 12. 2026)
- **Letopočty česky vždy „kolem roku 1800“**, nikdy „kolem 1800“ (platí i ve skriptech). „Kolem 300 lidí“ je počet, ten zůstává.
- **Angličtina je americká:** fall, railroad, toward, afterward, míle a stopy (metrické hodnoty v závorce), datum „December 28, 2026“. O národech i v přítomném čase.
- **Slovo „rekonstrukce“ se v češtině nepoužívá** (zní jako přestavba domu). V osadě je štítek „Pravděpodobná podoba“, tlačítka a odkazy jsou „Navštívit osadu“. Anglické „Reconstruction“ může zůstat.
- **Náhodný objev, náhodný národ ani výběr krajiny v aplikaci nejsou** a nevracejí se. V úvodu je fotka skal s názvem a podtitulem, vstup a přelet orla.

## Název
- Majitel zvolil **Homelands**. Na úvodní obrazovce je **HOMELANDS** a podtitul „Explore Indigenous North America.“ nebo „Poznej původní národy Severní Ameriky.“ Dřívější audit názvu v `docs/audit/01-nazev.md` je historický záznam. Adresa webu, název repozitáře a označení uložených dat `nl2:` se nemění, jinak přestane fungovat aplikace na ploše a zmizí deník.
- Název píše `t('app')` v `js/strings.js`, dál je v `index.html`, `manifest.webmanifest` a v právních textech. Obrázek pro sdílení odkazu `media/share.jpg` vyrábí `scripts/build_share.cjs`.
- Popisky na mapě mají vlastní řez `BC Sans Map` (`vendor/fonts/fonts.css`), protože tenký význam jmen byl nečitelný.

## Osady
- Každý ze 72 národů má osadu `#camera/<id>`: ikona ohně na mapě (vrstva `camps`), karta se snímkem v profilu. Majitel ji schválil a rozšířil na všechny národy 27. 12. 2026.
- **Skutečný vzhled, nic kresleného:** povrchy, stromy, keře a kameny ze skenů a fotografií CC0 (Poly Haven), obloha a světlo z HDR fotografií, hory na obzoru ze skutečných výšek a družicových barev. Stromy jsou předem vykreslené pohledy na 3D skeny
  (kamera stojí na místě, takže se od modelu neliší, a telefon je utáhne); neměnit je na kreslené ani na hrubé modely.
- `js/camera.js` = okno, ovládání a uložení snímku; `js/camp.js` = scéna a dokončení obrazu (terén s displacementem, vítr v poryvech, stíny mraků, stíny PCSS, SSAO, kouř, paprsky, bloom);
  `js/water.js` = voda, `js/ground.js` = předem spočítaný povrch země na telefonu, `js/clouds.js` = mraky, `js/light.js` = odražené světlo, `js/lens.js` = hloubka ostrosti, `js/stones.js` = kameny, `js/pelt.js` = svaly a prameny srsti (viz Voda, světlo a srst);
  `js/fire.js` = oheň; `js/homes.js` = stavby (týpí, wigwam, dlouhý dům, hliněný dům, pueblo, hogan, iglú, prkenný dům…) a drobné věci kolem nich.
- **Divoká zvířata** (přání majitele 27. 12. 2026): `js/beasts.js` = savci (kostra, chůze s nohama na terénu, dýchání, mrkání, srst), `js/birds.js` = ptáci a aligátor, `js/fauna.js` = náhodný výběr, stáda, chování,
  stíny a ústup trávy. Které druhy kde žijí, určuje `WILD` v `scripts/build_scenes.py` (`'druh min-max váha~'`, `~` = spíš za šera):
  **jen druhy, které v dané krajině a době opravdu žily.** Podklady `media/camera/f-*.bin`, `t-*.webp`, `fauna.json` vyrábí `scripts/wildlife/` (návod v jeho README). **Zvířata se drží nejméně 30 m za okrajem osady a běhají v dálce** (`wildRoom`, přání majitele 27. 12. 2026); vždy přijde aspoň jedno stádo a rozbíhá se hlavně tam, kam se kamera dívá. Oči mají duhovku, zornici, víčka a odlesk (`js/beasts.js`), srst musí být ostrá. První stádo se umisťuje do prvního záběru, a když je celý zakrytý domy, vedle něj (`field` ve `js/fauna.js`); `seen` hlídá, aby ho nezakryl dům, kopec ani koruna stromu. Kolem zvířat ani ve vzduchu žádná světélka, prach ani kruhy na vodě. Druh bez dost dobrého volného modelu se vynechá,
  nenahrazuje se kresbou ani hrubým modelem. Na telefonu (`lite`) je méně zvířat. Zvířata se nepočítají, nesbírají ani neukládají. Snímky osad v `media/camera/<id>.webp` jsou bez zvířat, protože výběr je pokaždé jiný.
- **Voda, světlo a srst** (přání majitele 28. 12. 2026: voda nesmí být plochá, má mít vlnky a skutečné proudy). Všechno se počítá na grafické kartě za běhu, nic se nestahuje:
  - **Voda** (`js/water.js`): vlnky jsou z FFT (tři dlaždice 48, 12 a 3 m), příboj z Gerstnerových vln, které se na mělčině zvednou, zlomí a vyběhnou na břeh. Řeka je simulace proudění na mřížce podél koryta (víry a pěna za kameny; kameny musí být v `inWater`).
    Lom: těsně před kreslením hladiny se odloží hotový obraz i hloubka a paprsek podle Snellova zákona najde, co leží na dně. Kaustika = lomené paprsky dopadající na dno (`net`). Odraz se rozmazává podle drsnosti přes menší úrovně zrcadla, **nikdy náhodnými vzorky, ty zrní a blikají**. Když voda není v záběru, nic se nepočítá.
    Pěna: čelo vlny musí být roztrhané (`torn`), rovná hrana je chyba. Co je v kresbě pěny jemnější než bod obrazovky, se průměruje (`fade`, `pix`), a stín na hladině se čte plynule (`even`), jinak v dálce tečkuje. U okraje obrazu se posun lomu zmenšuje, jinak se dno natáhne do svislých čar.
  - **Mraky** (`js/clouds.js`): paprsek prochází vrstvou páry. Jen tam, kde na fotografii oblohy mraky nejsou (`FAIR` = kolik oblohy zakryjí, víc než třetina působí zataženě). Obloha dokola se dopočítává po dílcích, celá za 3 s. V noci žádné. Drobné útržky se ztratí v tenký závoj, samostatné chomáčky vypadaly jako vata.
  - **Odražené světlo** (`js/light.js`): po načtení se z pohledu shora sledují paprsky se dvěma odrazy do mřížky a výsledek čtou povrchy s volbou `glow_` v `tune`. Nesmí scénu ztmavit: nejméně 80 % původního jasu.
  - **Světlo ve stínech ve dne** (`fill` a `air` u oblohy v `scripts/build_scenes.py`, `FILL` v `js/camp.js`, 30. 12. 2026): rozpálená země a prach v dálce prosvětlují stíny teplým světlem a vzduch má čistě modrou barvu, ne břidlicově fialovou. Černé stíny na Jihozápadě jsou chyba. Zvířat a ptáků se to netýká (`lit: false` v `tune`), srst by zbělela. Převis v Mesa Verde má vlastní pískovec (`buff`, promítaný ze tří stran, `three`) a tiché odražené světlo (`calm`), jinak na něm vznikaly červené a fialové skvrny.
  - **Objektiv** (`js/lens.js`): rozostření jen při přiblížení, sedm lamel clony, ostří na zvíře u středu záběru, jinak na střed. Bez přiblížení je ostré všechno.
  - **Kameny** (`js/stones.js`): čtyři stupně podrobnosti podle velikosti na obrazovce; mimo záběr se nekreslí, stín vrhají všechny.
  - **Zvířata** (`js/pelt.js`): `refine` zjemní síť v ohybech, `anatomy` = 20 svalů mezi kostmi (tloustnou při ohnutí, chvějí se po dopadu kopyta), `strands` = jednotlivé prameny stažené do chomáčů; jejich počet se řídí velikostí na obrazovce. `coatShape` (hustší srst na krku) musí měřítko zvětšit, když bod přesáhne rozsah −1 až 1, jinak přeteče na opačnou stranu těla (bizonům trčel z hřbetu chomáč). Stín zvířete na sobě samém má vůli 25 cm (`NL_SELF` v `js/fauna.js`), jinak si svaly vrhají černé skvrny. Uši mají skutečnou délku (`scripts/wildlife/ears.py`; jelenec ušatý 23 cm). Černá srst se leskne barvou slunce, ne svou (`SHEEN` v `js/beasts.js`), jinak je medvěd jen černá skvrna. Oko má rohovku, která láme pohled, a zornici reagující na světlo.
  - Bez podpory desetinných obrazů (`rich` = false, velmi stará zařízení) zůstane klidná voda s odrazem. iPhone umí jen poloviční přesnost, proto se na telefonu nesmí kreslit do `FloatType`.
- `scripts/build_scenes.py` → `data/scenes.json` (16 krajin `lands` a 72 osad `camps`) a `data/camps.json` (kde ikona leží, od jakého přiblížení je vidět, název místa). Scény neupravovat ručně v JSON.
  Obloha a světlo každé krajiny jsou v `data/skies.json`. Podklady: `scripts/build_camp.py`, `build_rocks.mjs` + `build_rocks_pad.py`, `build_plants.py` a `build_flowers.py` (květiny) → `render_plants.py` → `pack_plants.py`, hory `scripts/horizon/`, retuš `scripts/camp_retouch.json`.
- `media/camera/<id>.webp` = snímek osady (pozadí při načítání, náhrada bez WebGL). `media/eve/<id>.webp` = malý večerní snímek na kartě „Navštívit osadu“ v profilu, aby neopakoval denní obrázek nad ním (`scripts/build_thumbs.py --eve`, postup je v záhlaví). Po viditelné změně scény ho vyrob znovu (1600×1000, bez zvířat).
- **Zvuky přírody** (přání majitele 28. 12. 2026; ty dřívější umělé připomínaly výbuchy a nesmějí se vrátit): `js/sound.js`, jen skutečné nahrávky s volnou licencí, `scripts/build_sounds.py` → `media/sounds`, `data/sounds.json`.
  Vítr, voda, oheň a hmyz podle krajiny a denní doby; zvíře se ozve, jen když v osadě právě je, z místa, kde stojí, a čím dál, tím tišeji. Žádné hluboké dunění, rány ani prudké začátky: horní propust, hlídač špiček (`cap`, u ohně jsou nejhlasitější prasknutí na −11 dB), pozvolný náběh a omezovač.
  Tlačítko s uchem zvuk vypne (`nl2:nature`), při zavření plynule dozní. Druh bez dobré nahrávky zůstává potichu. Po změně zkontroluj spektrogram a špičky.
- **Pohled dovnitř obydlí:** `scripts/inside/<obydlí>.py` (Blender, vypočítané světlo) → `scripts/inside/pack.py` → `scripts/inside/sharp.py` (drobné stíny srsti, švů a dřeva ze skutečného sklonu povrchu, vrstva `LAYERS=detail`; barvy 8192 bodů, světlo 4096) → `media/camera/in-*.webp`, `data/inside.json`, menší verze pro telefon `scripts/build_light.py`; `js/inside.js` přidá plameny, kouř a značky „kde se spalo, vařilo, kudy odcházel kouř“ s ověřenými popisky a zdroji.
  Která osada má který vnitřek, určuje `INSIDE` v `scripts/build_scenes.py`; nabídnou se jen vnitřky, které jsou v `data/inside.json`. `lit` v `js/inside.js` = o kolik se oko přizpůsobí šeru za denního světla; u velmi tmavých domů se to samé dělá už při skládání (třetí údaj u `pack.py`, dlouhý dům 9 a pro oheň 2, hliněný dům 14, vigvam 3.5, prkenný dům 12 a pro oheň 2.6, pueblo 5, 2 a strop 2.4). Bez lidí a obřadních předmětů.
- **Načítání osady:** snímek zahalený mlhou v barvách krajiny, vrstevnice hor na obzoru se kreslí podle skutečného průběhu a krouží nad nimi orel (`veil` v `js/camera.js`, `scripts/build_lines.py` → `data/lines`, struktura mlhy je v `media/camera/fog.webp`). Žádné točící se kolečko. **Během načítání je vidět jen orel a procenta** (přání majitele 28. 12. 2026): žádný název národa, denní doby, tlačítka ani popisky, totéž při přepnutí denní doby a vstupu dovnitř. Jen když to trvá déle než 8 s, ukáže se křížek (`late`), aby se dalo odejít. Po výměně snímku osady spusť `build_lines.py` a `build_thumbs.py`.
- **Příroda má být bohatá, krásná a s hloubkou jako v Red Dead Redemption 2** (přání majitele 27. 12. 2026), hustší stromy, keře a popředí. **Hory na obzoru jsou ale jen tam, kde opravdu jsou** (přání majitele 28. 12. 2026, ruší dřívější „hory všude“): skutečné pohoří z místa osady, ve skutečné výšce, v rovině rovný obzor. Nikdy nepřenášet hory odjinud ani je nezvětšovat.
  Rostliny krajin jsou v `scripts/build_scenes.py` (`plants` + `MORE` hustý porost + `FORE` popředí + `MEADOW` květiny a barevné keře; `DYES` = jaká část stromů má podzimní listí, `VALLEY` = mlha v údolích). Aleuty a delta Yukonu (Jupikové) jsou bez stromů, protože tam nerostly.
- **Krajina má být pestrá jako v Red Dead Redemption 2** (přání majitele 27. 12. 2026): rozkvetlé louky v pruzích, zlaté osiky, rudé a oranžové javory, žluté keře v poušti, opar v údolích, teplé světlo. Květiny jen druhy, které v daném kraji rostou; u zimních osad žádné.
- **Denní doby** (přání majitele 27. 12. 2026): ráno, odpoledne, západ a noc (`TIMES` a `compose` v `js/camp.js`, volba v `js/camera.js`). Když by hlavní stavba ležela ve stínu, natočí se slunce té osady přes `FACE` v `scripts/build_scenes.py`. Nic se neukládá, osada se otevře v denní době své krajiny. Oblohy pro ráno a západ vyrábí `scripts/build_times.py`
  (skutečné HDR fotografie s červánky, 8k), nasvícené hory `scripts/horizon/bake.py --time dawn|dusk` (světlo v `scripts/horizon/times.py`). Noc: skutečné hvězdy z katalogu (`scripts/build_stars.py`), Mléčná dráha z družice Gaia
  (`scripts/build_milkyway.py`), Měsíc ze skutečných map NASA (`scripts/build_moon.py`, krátery u rozhraní světla a stínu), padající hvězda jen výjimečně: tenká, s krátkou slábnoucí stopou (`meteors` v `js/camp.js`). Hvězdy jsou malé ostré body, u obzoru se jen lehce chvějí a ve vodě se neodrážejí. **Žádné čáry ani názvy souhvězdí; Mléčná dráha má být nenápadná a plná jemných detailů, ne jeden světlý flek.**
- **Roční období v osadách nejsou** (majitel je nechal smazat 29. 12. 2026) a nevracejí se. Osada má vždy podobu své krajiny, mění se jen denní doba.
  Pod tlačítkem „i“ jsou dějiny národa, obživa, kultura, současnost a odkazy z profilu (`details` v `js/camera.js`).
- **Polární záře** (`js/aurora.js`, 29. 12. 2026): jen v noci a jen u osad v `OVAL`, kde je opravdu běžná (inuit, dorset, gwichin, dene, yupik, cree, innu). Závoje se počítají ve skutečných výškách do oblohy dokola po dílcích jako mraky (nová za 3 s, plynulé prolnutí), proto nic nebliká. Kamera se tam v noci dívá k severu.
  Barvy tlumené: zelená, nahoře jen náznak červené. Co je jemnější než krok paprsku, se zprůměruje, jinak vzniknou vodorovné pruhy.
- **„Co to je“** (`js/what.js`, 29. 12. 2026): klepnutí na dům, věc, oheň, vodu, zvíře nebo záři ukáže jméno na místě a krátký text dole; klepnutí do prázdna, na jméno nebo změna denní doby vrátí popis osady (`ask`, `forget`, `pin` v `js/camera.js`, na klávesnici Enter = střed obrazu).
  `census` při stavbě změří každou věc po vrstvách, nic se nestaví navíc. Každý nový dům, věc nebo druh zvířete musí mít text v obou jazycích, nejvýš dvě tři věty a jen z profilu národa nebo ze zdroje uvedeného v `CREDITS`. Nic se nepočítá ani neukládá. Při načítání a uvnitř obydlí jména nejsou vidět.
- **Všude nejvyšší rozlišení** (přání majitele 27. 12. 2026): kreslí se v plném rozlišení displeje, povrchy 2048, oblohy 8192, hory 12288 a 16000, rostliny 1400 bodů na výšku, stíny až 8192. Telefon si obrázky při načítání zmenší (`fit` v `js/camp.js`),
  a když mu dojde grafická paměť, osada se sama načte znovu úsporněji (`lean` v `js/camera.js`). Nic neposílat rozmazané, nezmenšovat bez důvodu.
- **Rychlé načítání** (přání majitele 28. 12. 2026): `js/stock.js` začne stahovat podklady dřív, než je scéna potřebuje (na telefonu menší verze `media/camera/m`, `scripts/build_light.py`), pořadí je v `data/camera.json` (vyrábí `scripts/build_offline.py`, potřebné soubory osad měří `scripts/offline/camps.cjs`). Adresy mají `?h=` otisk, takže se po nové verzi stahuje jen změněné.
  Pořadí při otevření: napřed okno s mlhou (`js/camera.js`), potom program (`program`), velké obrázky až za ním; jinak člověk kouká několik sekund na mapu a neví, jestli klepnutí zabralo. Na počítači se obrázky připravují přes `Image`, na telefonu přes `ImageBitmap` (změřeno, naopak je to pomalejší).
- **Čas ve scénách nesmí nikdy běžet pozpátku** (`dt` je vždy nejméně 0). Záporný krok dělal po přepnutí denní doby neplatné barvy a rostliny zmizely.
- **Bílá blikající světýlka jsou chyba.** Neplatné barvy (NaN, přetečení) hlídá `odd_` (`ODD` v `js/camp.js`) u každého materiálu i při dokončení obrazu. Příčiny opravené 28. 12. 2026: díry ve stínech (`pcss`), odlesky silnější než okolí (`GLINT` v `tune`), odrazy hvězd ve vodě a osamocené přepálené body (`film`, `down`). Nové materiály proto stav přes `tune`. Dvě další příčiny opravené 28. 12. 2026: opar vzdálených stromů nesmí brát barvu ze sluneční záře (strom se změnil ve světlou skvrnu; `hz` v `plant`) a stín na vodě se čte z devíti rozptýlených vzorků (`WIDE`), jinak je odlesk slunce hranatý. Hodnoty počítané ve vrcholech sítě (odražené světlo, voda) musí mít `centroid varying`, jinak na hraně terénu vyletí do bílých čárek.
- **Sníh** má jasnou bílou a hřebínky od větru (`DRIFT` v `js/camp.js`), nesmí zešednout. Kajak (`kayak` v `js/homes.js`) má vlastní tvar: špičaté konce, kůži na prutech, kulatý otvor a pádlo, leží na sněhových kvádrech nebo kmíncích. Lodě a sušáky u moře stavět aspoň 3,5 m nad čáru vody, vlny vybíhají daleko.
- **Došky** (`shag` v `js/homes.js`) se ke špičce zužují (`room`), jinak trčí tmavě do stran; každý okraj snopku leží na střeše zvlášť a na rozích je snopek užší (`edge`, `slim`), jinak jsou na bocích vidět rovné hrany jako tašky; hřeben má přeložené snopky a válec s kolíky. Zdi sahají až k terénu i na svahu.
- **Vchod týpí** zakrývá jedna celá kůže (výřez obrázku mezi švy, `ONE` v `js/homes.js`, `one` v `js/camp.js`) přivázaná k hůlce, která visí na řemíncích ze spínacího kolíku. Spodní řada kůry a rohoží stojí až na zemi (`foot` v `clad`), jinak pod ní prosvítá tmavý podklad.
  Po změně tvarů staveb spusť `node scripts/check_shapes.cjs`: díl s neplatnou souřadnicí se tiše nevykreslí. Nová drobnost nesmí brát náhodná čísla z hlavní řady, jinak se přeskládá celá osada (`aside` v `js/camp.js`).
- **Povrchy obydlí mají stejnou kvalitu jako týpí:** kůže `drape`/`hide` se švy a záhyby, dřevo bez hřebíků (`planks` = štípané dřevo), drnové střechy s živou trávou (`sod`).
- **Kámen a omítka** (`js/homes.js`): zídky (`wall`) a podstavce (`pier`) jsou z jednotlivých kamenů (`slabStone`) naskládaných na sebe, ne jedna zvlněná plocha. Pueblo s volbou `skin: 'stones'` má zdivo a přes něj zvlášť vrstvu hliněné omítky, která je místy opadaná (`coat` = o kolik víc omítky); hladká hliněná stěna má uhlazené nerovnosti, stopy deště a vlhčí patu.
  Barva kamene je u každé osady v `scripts/build_scenes.py` podle skutečné horniny (vápenec, sopečný kámen, šedá skála).
  Další volby staveb: `lime` = vápenný nátěr (Mayové), `mud` = hlína na rákosové stěně (Yaquiové), `skin='trunks'` = opřené kmínky (Juteové), `banks` = sníh nebo mech nahrnutý ke stěně (`bank`).
  **Vzhled stavby musí odpovídat větě v popisku a v `js/what.js`** (30. 12. 2026 porovnáno u všech 72 osad). Hromada dřeva nesmí stát v zákrytu před ohněm, vypadá, jako by hořela.
- **Tráva jsou jednotlivá stébla** z trojúhelníků (`tuft` v `js/camp.js`), každé ostré a oddělené od ostatních. Nevracet obrázky trsů. Dál od kamery pokračuje louka řádky stébel dopočítanými přímo v povrchu země.
- **Oheň má být co nejskutečnější** (přání majitele 27. 12. 2026): plameny jsou snímky z vlastní simulace hoření (`scripts/fire/flame.py` → `pack.py` → `media/camera/flame.webp` a `flame.json`), `js/fire.js` je přehrává třikrát přes sebe s jiným posunem; kouř má stejný původ (`smoke.py` → `pack_smoke.py` → `smoke.webp`),
  kreslí polena se žhnoucími puklinami, popel, uhlíky, ojedinělé jiskry a chvění horkého vzduchu; světlo na okolí mihotá přesně podle plamenů. Místo pro oheň si scéna najde sama (`place` v `js/camp.js`): dál od stěn, na suchu a tak, aby na něj bylo od kamery vidět.
- **Hory musí být ostré:** skály, erozní žlábky a koruny lesa se dopočítávají v `bake.py` (`paint_land`, `forest`, `turf`). Rozmazaný kopec je chyba.
- **Hory:** `scripts/horizon/own.py` = která osada má skutečné vzdálené hory (`OWN`: sníh a hranice lesa v metrech nad mořem) a která leží v rovině (`FLAT`); najde poblíž místo s výhledem (`own.json`). `fetch.py` stáhne výšky do 160 km a družicové barvy,
  `bake.py` vykreslí `media/camera/far-<osada>.webp` (2,6–150 km, skutečné měřítko, vlastní pro každou osadu z `OWN`) a `near-<krajina>.webp` (40 m až 2,6 km, společné podle `lands.py`; rovné pásy `grove`, `muskeg`, `bottoms`, `prairie`, `barrens`, `delta`, `milpa`, `chinampa`, `sound`, `mesa`, `bajada`)
  a zapíše úhly do `data/horizon.json`; potom spusť `build_scenes.py` (ten také hlídá, aby terén kolem osady nízké hory nezakryl). `clean_sky.py` odstranil z fotek oblohy původní kopce (spouštět jen na původní snímky z gitu). U osad na břehu (`sea`, `over` v `own.py`) míří voda ve scéně tam, kde opravdu je, a hory jsou vidět přes ni. Den se vykresluje první: večer a ráno (`--time`) podle něj poznají, jak vysoko musí být slunce nad skutečným hřebenem. Kamera stojí na místě, proto stačí obrázky a telefon to utáhne.
- Moduly osad a `vendor/three` se načítají až při otevření. Jen místní soubory, do 17 MB na scénu. Kromě vypnutí zvuku se nic neukládá a nepoužívá se skutečná kamera.
- Vždy je vidět štítek „Pravděpodobná podoba“ / “Reconstruction”, místo a doba. Věta, že jde o odhad, je schovaná pod tlačítkem „i“ u štítku (`#look-info` v `js/camera.js`).
- **Ovládání osady (29. 12. 2026): krajina má přednost.** Vlevo nahoře štítek, vpravo nahoře křížek a pod ním sloupec nástrojů (lupa, snímek, zvuk). Denní doby jsou na telefonu na výšku dole, jinak nahoře. Text o osadě je na telefonu sbalený pod názvem (`fold`, třída `brief`), rozbalí ho šipka.
  Klepnutí do prázdna schová všechno kromě štítku a křížku (`bare`), další klepnutí to vrátí. Nápověda se ukáže jednou za otevření aplikace a nic se neukládá.
- Přiblížení má jen jeden stupeň (`NEAR` v `js/camera.js`).
- Bez lidí, obřadních předmětů, hrobů, chrámů, kiv a erbovních sloupů; malby na týpí a průčelích nekreslit. Při skrytí pozastavit, při zavření uvolnit prostředky a obnovit mapu.
- Ikony se ukážou **až po větším přiblížení** (`CAMPZ` v `js/map.js`, přání majitele 27. 12. 2026), na celé zeměkouli nejsou; 44 bodů pro prst, hustší skupiny se objeví postupně; v kvízu, příběhu a na časové ose skryté, vypínají se v nastavení mapy.
- **Obraz osady i vnitřku je celou dobu v plném rozlišení displeje** (přání majitele 28. 12. 2026): za běhu se rozlišení, vyhlazování hran ani tráva nikdy neubírají. Dřív je `tick()` po pár sekundách snižoval a obraz zůstal rozmazaný.
  Pomalejšímu přístroji `lighten()` jen řidčeji překreslí odraz a ubere vrstvy srsti. Displeje s trojnásobnou hustotou rozhodnou o rozlišení jednou, ještě pod mlhou (`cost`, nejméně 2). Cíl je 30 snímků za sekundu na iPhonu SE 2020;
  když to nestačí, zrychli výpočet, neubírej na ostrosti. Neměnné skvrny země jsou proto předpočítané (`spots` v `js/camp.js`) a čtou se jen povrchy, které jsou v daném místě vidět.
- **Plynulost na iPhonu** (přání majitele 29. 12. 2026: „ať je to maximálně plynulé“). Kvalita se nesnížila, jen se nic nepočítá zbytečně znovu:
  - **Země** (`js/ground.js`, jen telefon): barva, stíny a odražené světlo se jednou pod mlhou spočítají do obrázku celého okolí, za běhu se jen čte a přidají se stíny mraků a zvířat, stopy, světlo pod vodou a mihotání ohně. Při přiblížení se počítá v každém bodě přesně (`exact`). Nad hranou kopce musí být doplněná barva země, jinak je na obzoru černá čára.
  - **Uprostřed snímku se na telefonu nesmí kopírovat rozdělaný obraz** (grafika iPhonu by ho celý musela uložit a znovu načíst). Dno pod vodou se proto kreslí zvlášť (`under`, vrstva 6 = vše, co může být pod vodou, u zvířat `userData.wet`).
  - Odraz ve vodě se kreslí o 12 % širší (`MARGIN`) a při otáčení se jen přepočítá, kam patří. Vlnky a proud mají časový krok 1/30 s. Mezi dvěma vzorky se před nasvícením plynule mění samotná voda. Odraz se obnoví dřív, než záběr přesáhne jeho okraj. Krajina se vybírá zvlášť pro zrcadlo a pro přímý pohled. Časování ověří `node scripts/check_water.mjs`.
  - Tempo je pravidelné: buď každý snímek obrazovky, nebo přesně 30 za sekundu (`pace` v `js/camera.js`), rozhodne se pod mlhou podle `cost()`. Střídání krátkých a dlouhých snímků vypadá jako trhání.
  - Osada se pod mlhou nakreslí do všech stran (`warm`), aby se první otočení nezaseklo.
- **Otočení telefonu:** iPhone hlásí změnu dřív, než má okno nové rozměry. Velikost obrazu se proto porovnává s oknem v každém snímku (`fit` v `js/camera.js` a `js/inside.js`); spoléhat jen na událost `resize` obraz roztáhlo do placata.
- Kontrolovat čtyři směry, pohyb vody a větví, snížený pohyb, statickou náhradu a obě orientace telefonu.

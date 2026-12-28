# Fáze 8: vzhled

Stav k 28. 12. 2026. U každé obrazovky jsou tři nejslabší místa, která kontrola našla, a co se s nimi stalo. Snímky před a po se porovnávaly na 375 × 667, 667 × 375, 768 × 1024 a 1440 × 900 v obou jazycích.
Kde není uvedeno jinak, je oprava hotová.

## Obrazovky

| Obrazovka | 1. | 2. | 3. |
|---|---|---|---|
| Mapa | chyběl kompas, měřítko a stupně → přidány (fáze 7) | hory, řeky a moře měly stejné popisky → čtyři rozlišené styly | „Zdroje mapy“ ležely na mapě bez podkladu a na světlém papíru se ztrácely → tmavý štítek, stejný má i měřítko |
| Objevuj | úvodní fotka začínala až pod prázdným pruhem → sahá k hornímu okraji a tlačítka leží na ní | mezery mezi oddíly byly 26 až 52 bodů → všude stejné | na šířku a na Macu byl v Deníku i tady znát prázdný okraj u mapky → mapka větší a na střed |
| Národy a hledání | křížek v hledání byl modrý z prohlížeče → vlastní | oddělovače řádků měly různou délku → stejné | hledání „nav“ nabízelo i Nunavut a Cuernavaku → jména se hledají jen od začátku slova |
| Profil národa | čtyři tlačítka pod osadou se na Macu dotýkala okrajů a měla různou šířku → stejně široká, ikona nad textem | „Navštívit osadu“ se na telefonu lámalo do dvou řádků → užší obrázek | obrázek na kartě osady nevyplňoval výšku karty → vyplňuje |
| Oblast | barvivo bylo ploché kolečko → hromádka barviva | poznámka o fotce ležela těsně pod tlačítkem → mezera | nic dalšího |
| Příběhy a příběh | seznam zastávek nesouvisel s mapou → stejná čísla a stejná čára | trasa vypadala jako navigace → inkoust | malované stromy bez kmenů → viz níže |
| Událost | rok byl součástí nadpisu („1050 …“) → je v řádku nad ním | nic dalšího | |
| Kvíz | letopočet osobnosti byl nalepený na odpovědích → mezera | vysvětlení končilo bez tečky → tečka | kompas by napovídal světové strany → v kvízu se schová |
| Porovnání | obrázky obydlí nebyly zarovnané s textem → stejná dlaždice jako v seznamu národů | nic dalšího | |
| Deník | Havaj posouvala mapu ke straně → mapa je větší a uprostřed | obrys Aljašky se dotýkal okraje → okraj | nic dalšího |
| Plán cesty | zastávky na mapě měly číslo v textu → číslované značky | řádky „Další místa“ byly jinak odsazené → stejně | nic dalšího |
| Zvířata | obrázky různé výšky posouvaly jména → zarovnané nahoru | „PhyloPic“ byl v popisku dvakrát → jednou | nic dalšího |
| Použití bez internetu | poznámka těsně pod tlačítkem → mezera | nic dalšího | |
| Nastavení a právní stránky | pod nadpisem vedle tlačítka zpět nebyla mezera → sjednoceno | odstavec o vlajkách neodpovídal skutečnosti → opraven | nic dalšího |
| Tady nic není, prázdné hledání | jen věta → kompas | | |
| Osada | okno se objevilo skokem → příchod mlhou | zavření skokem → zmizí plynule | samotné scény kontroluje fáze 9 |

„Nic dalšího“ znamená, že kontrola žádné další slabé místo nenašla, ne že se na ně zapomnělo.

## Malované obrázky (všech 87)

**Nález (střední):** překreslení na malbu mazalo tenké věci. U části obrázků (například Gwich’in, Innuové, Nez Perce) visely koruny jehličnanů ve vzduchu bez kmenů, jinde zmizely tyče, latě, sušáky a došky.
**Příčina:** jeden velký štětec na celý obrázek.
**Oprava:** `scripts/build_art.py` teď maluje dvěma štětci, velkým plochy a tenkým to, co by velký smazal. Barvy jsou o něco méně tlumené a vrstvy jemnější. Překresleno všech 87 obrázků ze stejných předloh, takže tvar staveb se nezměnil.

## Ostrost

Mapa, fotky, malby, kompas, ikony (vektorové) a písmo se kontrolovaly na dvojnásobné hustotě displeje. Kompas má 312 bodů pro 104 bodů na obrazovce, náhledy maleb 560 a velké 1000, fotky krajin 1200.

## Sjednocení

- Velikosti písma a zaoblení jsou jen ty, které povoluje `CLAUDE.md`.
- Mezery mezi oddíly jsou v každé obrazovce stejné.
- Jednopísmenné předložky v češtině a „kolem roku 1800“ se nedělí, v angličtině drží pohromadě „present-day“ a „so-called“.
- V celé aplikaci nejsou přechodové tapety, záře ani ozdobné rámečky. Přechod je jen u obrázku nad textem, kde drží čitelnost.

## Zkoušky

Klepnutí na každé tlačítko všech obrazovek (telefon anglicky, Mac česky), kontrola přístupnosti nástrojem axe a projití aplikace jako nový člověk: bez chyb v konzoli.

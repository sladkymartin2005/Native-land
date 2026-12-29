# Fáze 10: rychlost a plynulost

Měřeno 28. 12. 2026 na stejném počítači ve dvou verzích: 68 (před velkou kontrolou) a 73. Prohlížeč Chromium, obrazovka 375 × 667 jako iPhone SE 2020.
Počítač nemá grafickou kartu, takže vykreslování osad počítá procesor: časy osad jsou proto mnohem delší než na skutečném telefonu a mají smysl jen jako porovnání.
**Skutečný iPhone tu změřit nejde**, snímky za sekundu na něm musí potvrdit majitel.

| Co | Verze 68 | Verze 73 | |
|---|---|---|---|
| Tlačítko Vstoupit je připravené (10 Mbit/s, prázdná paměť) | 2,3 s | 1,9 s | o 14 % dřív |
| Stažené do té chvíle | 1,88 MB | 1,76 MB | |
| Mapa úplně dokreslená (10 Mbit/s) | 6,5–7,3 s | 6,9–7,6 s | stejné v rámci odchylky |
| Osada: od klepnutí do prvního obrazu (Siouxové, telefon, 20 Mbit/s) | 12,3 s | 7,3 s | o 40 % rychleji |
| Osada Mayové, totéž | 11,7 s | 7,6 s | o 35 % rychleji |
| Osada Haidové, totéž | 11,1 s | 6,9 s | o 38 % rychleji |
| Stažené pro osadu na telefonu | 14–16,8 MB | 9,8–11,5 MB | o třetinu méně |
| Přepnutí záložky (celá práce prohlížeče) | 5–9 ms | 6–14 ms | vejde se do jednoho snímku (16 ms) |
| Práce hlavního vlákna na jeden snímek osady | 4–6 ms | 4 ms | na 30 snímků za sekundu je místo 33 ms |
| Práce hlavního vlákna na jeden snímek mapy při pohybu | 4,6–5,1 ms | 0,5–2,7 ms | na 60 snímků za sekundu je místo 16 ms |

## Nálezy

| Kde | Nález | Proč vadí | Závažnost | Oprava | Stav |
|---|---|---|---|---|---|
| Otevření osady z odkazu | mlha s orlem se na pomalejším internetu ukázala až po 5 až 6 s, protože program čekal ve frontě za velkými obrázky | člověk nevěděl, jestli klepnutí zabralo | vysoká | okno s mlhou se načte samo a hned, potom program, velké obrázky až za ním (`program` v `js/camera.js`, `visitCamp` v `js/main.js`): mlha je vidět asi po 1 s | hotovo |
| Osady na Macu | nový způsob přípravy obrázků zdržel velké textury o třetinu | delší čekání | střední | na počítači se obrázky připravují původním způsobem, na telefonu novým (`js/stock.js`) | hotovo |
| Pohyb mapy | měřítko si při každém snímku znovu zjišťovalo velikost okna | zbytečná práce, možné zadrhnutí | nízká | velikost se měří jen při změně okna (`js/compass.js`) | hotovo |
| Osady na iPhonu (29. 12. 2026) | obraz se trhal: země, její stíny a odražené světlo se počítaly znovu v každém bodě každého snímku a voda kopírovala rozdělaný obraz | trhaný pohyb při otáčení | vysoká | země se spočítá jednou pod mlhou (`js/ground.js`), voda si dno kreslí zvlášť, tempo snímků je pravidelné. Celý snímek ve zkušebním prohlížeči: Čumašové 2244 → 1152 ms, Šajeni 1861 → 950 ms, Haidové na šířku 2509 → 1329 ms (grafiku tam počítá procesor, platí jen poměr) | hotovo |
| Osady, otočení telefonu | obraz zůstal spočítaný na výšku a roztáhl se na šířku | vše placaté | vysoká | velikost se porovnává s oknem v každém snímku | hotovo |
| Osady | rozlišení, vyhlazování hran ani tráva se za běhu neubírají | | | ověřeno v kódu: pomalejší přístroj jen řidčeji překreslí odraz | v pořádku |

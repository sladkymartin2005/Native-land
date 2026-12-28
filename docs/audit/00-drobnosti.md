# 0. Drobné požadavky před velkou kontrolou (prosinec 2026)

| Nález | Kde | Proč vadí | Závažnost | Oprava | Stav |
|---|---|---|---|---|---|
| Bílá blikající světýlka v osadách | `js/camp.js` | Ruší dojem, vypadá jako chyba | střední | Neplatné barvy (NaN, přetečení) se zachytí u každého materiálu i při dokončení obrazu; osamocený přepálený bod se srovná se sousedy. Zkontrolováno 74 pohledů, 0 vadných bodů | opraveno |
| Po přepnutí denní doby občas zmizely stromy, květiny a ryby na sušáku | `js/camera.js`, `js/camp.js` | Rozbitá scéna | vysoká | Po dlouhém výpočtu byl čas snímku starší než poslední měření, čas scény šel do záporu a výpočet stínů mraků dal neplatné číslo. Čas už nesmí jít zpátky (stejně v pohledu dovnitř a na mapě) | opraveno |
| Význam jmen na mapě byl nečitelnou uměle skloněnou kurzivou | `js/map.js` | Nečitelné | střední | Rovné písmo BC Sans | opraveno |
| Obrázky krajin v Deníku byly malované a pokaždé jiné | `js/scene.js`, `data/land` | Nepůsobily skutečně ani jednotně | střední | 11 skutečných fotografií, jen volná díla a CC0, stejný daleký výhled a sjednocené barvy (`scripts/grade_lands.py`) | opraveno |
| Orel na konci příběhu jen kroužil | `js/eagle.js`, `js/story.js` | Příběh neměl závěr | nízká | Orel dosedne do posledního místa a zůstane sedět, při kroku zpět vzlétne | opraveno |
| Šipka Zpět překrývala lupu v Národech | `css/style.css` | Překryv, hůř se trefuje | střední | Pravidlo mířilo na neexistující prvek; seznam začíná pod šipkou | opraveno |
| Pomalé načítání osady | `js/stock.js`, `js/camp.js`, `scripts/build_light.py` | Dlouhé čekání | střední | Menší podklady pro telefon, stahování začne už při klepnutí, obrázky se rozbalují mimo hlavní vlákno. Měření níže | opraveno |

**Načítání osady Šajenů, telefon 375 × 667, spojení 25 Mbit/s a odezva 60 ms, výpočet bez grafické karty:**
před 14,7 a 14,0 s (15,6 MB), po 8,2 a 9,5 s (10,3 MB). Na skutečném telefonu je grafická část rychlejší, poměr stažených dat zůstává.

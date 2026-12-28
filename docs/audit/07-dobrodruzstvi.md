# Fáze 7: dobrodružství v detailech

Stav k 28. 12. 2026. Vzorem byly expediční mapy a polní deníky, ne hra s body. Žádný detail nepoužívá symboly, vzory ani předměty původních národů jako ozdobu.

| Co | Bylo | Proč to vadilo | Závažnost | Oprava | Stav |
|---|---|---|---|---|---|
| Kompas | plochá růžice nakreslená do oceánu | při přiblížení zmizela, nic neuměla a na telefonu nebyla vidět | střední | nový přístroj: mosazné pouzdro s vroubkovaným okrajem, sklo a střelka jsou vykreslené z prostorového modelu (`scripts/compass`), číselník má stupnici po 2° a orla. V češtině má S, V, J, Z, v angličtině N, E, S, W | hotovo |
| Pohyb střelky | nebyl | kompas působil mrtvě | nízká | střelka se chová jako tlumená pružina: při otáčení mapy se opozdí, přejede sever a dokmitne. Při „Omezit pohyb“ stojí hned správně | hotovo |
| Srovnání na sever | nešlo jedním klepnutím | otočená mapa mátla | střední | klepnutí na kompas srovná mapu, tažení ji otáčí, odchylka do 6° se dorovná sama. Funguje i z klávesnice | hotovo |
| Poledníky | jen čáry | nešlo poznat, kde na Zemi jsem | nízká | jemnější čáry a popsané stupně | hotovo |
| Měřítko a souřadnice | chybělo úplně | z mapy nešlo odhadnout vzdálenost | střední | dvoubarevné pravítko v mílích (anglicky) nebo kilometrech (česky), na počítači i souřadnice místa pod myší. Na celé zeměkouli se měřítko neukazuje, protože by na okrajích neplatilo | hotovo |
| Názvy hor, řek a moří | stejné písmo jako ostatní popisky | nešlo rozeznat řeku od pohoří | střední | moře a řeky kurzívou, řeka podél svého toku, pohoří verzálkami podél hřebenů (`scripts/build_ranges.py`), pláně menším písmem | hotovo |
| Trasa příběhu | barevná čára s tečkami | vypadala jako navigace | nízká | červený inkoust na mapě: ujetý úsek čárkovaně, zbytek tečkovaně, očíslované zastávky s názvem a datem. Stejná čísla má i seznam zastávek v panelu | hotovo |
| Orel v příběhu | | | | letí po trase a na konci si sedne (hotovo už dřív) | hotovo |
| Deník | čísla a seznam | | střední | zápisky s datem, vlastní poznámky, mapa objevů (fáze 6). Teď navíc větší mapa bez prázdného okraje | hotovo |
| Vstup do osady | okno se jen objevilo | chyběl pocit cesty | nízká | mapa se k místu snese, zavře se přes ni mlha a otevře se v osadě. Po odchodu se mapa vrátí, kde byla | hotovo |
| Prázdné stavy | jen věta | působily jako chyba | nízká | kompas, jehož střelka hledá sever, a tlačítko, kam dál | hotovo |
| Vzorek barviva u krajiny | barevné kolečko | nic neříkalo | nízká | hromádka mletého barviva v barvě krajiny (vypočítaná, `scripts/build_pigment.py`) | hotovo |
| Odezva na dotyk | | | | kompas se při stisku lehce zmenší, ostatní tlačítka mění odstín | hotovo |

## Co se záměrně nepřidalo

- Zvuk papíru, pera nebo kroků: byla by to ozdoba bez významu.
- Vítr, padající listí a jiné pohyby přes mapu: rušily by čtení.
- Ohořelé okraje, pečeti a provázky: přeplácané a na telefonu berou místo.

## Zkoušky

iPhone SE na výšku i na šířku a Mac 1440 × 900 v prohlížeči, česky i anglicky, všechny tři podklady mapy: kompas (tažení, dokmitnutí, sever), tři příběhy až do konce, příchod do osady a odchod, měřítko. Konzole bez chyb.
**Neověřeno na skutečném telefonu:** otáčení mapy dvěma prsty a plynulost příchodu do osady.

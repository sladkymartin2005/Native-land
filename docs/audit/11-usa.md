# Fáze 11: příprava na USA a poslední průchod

Stav k 28. 12. 2026.

## Angličtina

| Kde | Nález | Závažnost | Oprava | Stav |
|---|---|---|---|---|
| Všechny anglické texty | britské tvary (autumn, towards, railway) a zápis dat | střední | americký pravopis, míle a stopy s metrickou hodnotou v závorce, datum „December 28, 2026“ | hotovo ve verzi 72, znovu prohledáno, zůstala jen vlastní jména (Woodland Cultural Centre, Open Government Licence – Canada) |
| Příběhy | tři názvy měly malá písmena, ostatní velká | nízká | sjednoceno: „The Return of the Buffalo“, „The Black Hills Are Not for Sale“, „With Sacagawea to the Ocean“ | hotovo |

## Hledání

Vyzkoušeno 50 dotazů, které by napsal člověk v USA.

| Nález | Proč vadí | Závažnost | Oprava | Stav |
|---|---|---|---|---|
| „Trail of Tears“, „long walk“ nic nenašly | nejznámější téma aplikace | vysoká | hledání najde příběhy | hotovo |
| Pět měst Springfield nešlo rozlišit | Američan pozná město podle státu | střední | u 31 262 z 31 652 měst je stát nebo provincie podle GeoNames (`scripts/build_town_states.py`); zbytek zůstal bez státu, nic se neodhadovalo | hotovo |
| „Phoenix AZ“, „Portland, OR“, „Springfield Illinois“ nic nenašly | obvyklý způsob zápisu | střední | rozumí zkratce i názvu státu | hotovo |
| „tipi“, „teepee“, „igloo“, „wigwam“, zvířata | běžná slova | střední | najde typy obydlí a zvířata, u bizona i „buffalo“ | hotovo |
| Název státu ukázal jen původ jména | člověk hledá svůj domov | nízká | přidá největší města státu | hotovo |
| „Inuit / Inuit“, „Iroquois / Haudenosaunee / Haudenosaunee“ | opakování | nízká | vlastní jméno se neopakuje, když už v názvu je | hotovo |

## Popis, ikona, sdílení, vyhledávače

- Název okna, popis, náhled při sdílení (1200 × 630) i popis obrázku jsou americkou angličtinou a odpovídají tomu, co aplikace dělá.
- Ikona je čitelná i v 60 bodech.
- Kanonická adresa je vyplněná. Soubory `robots.txt` a mapa webu by na adrese projektu nefungovaly (musí být v kořeni domény) a nejsou nutné.
- Vzhled náhledu přímo ve Zprávách, na Facebooku a podobně **neověřeno**, odsud se tam nedá podívat.

## Připravené texty

Představení, text pro učitele, dopis národům a dopis muzeím jsou v [docs/usa](../usa/README.md). Nic nebylo nikomu posláno.

## Poslední průchod čtyřma očima

| Pohled | Co se našlo | Oprava |
|---|---|---|
| Nový člověk | z odkazu na osadu se několik sekund nic nedělo; Zpět do skončeného kvízu ukázalo prázdnou obrazovku; hledání (viz výše) | opraveno |
| Přísný právník | chybělo sdělení, že s texty, malovanými obrázky a programem pomáhala umělá inteligence; chybí kontakt na provozovatele | sdělení doplněno; kontakt musí určit majitel |
| Člen původního národa | tři předměty na fotkách mohou být obřadní nebo patřit klanu: model totemového sloupu (Tlingité) a dvě řezby kultury Dorset, u kterých se uvažuje o amuletech | fotky odstraněny, zůstává 156 fotografií |
| Učitel | hledání města podle státu; list pro výuku, text pro učitele a upozornění na těžká témata jsou připravené | opraveno |

## Co zůstává na rozhodnutí majitele

- Veřejný kontakt. Bez něj neplatí slib oprav a odstranění a nejde poslat dopisy.
- Popisek „Gulf of Mexico“: americké úřady od roku 2025 používají „Gulf of America“ (výkonný příkaz prezidenta 14172), většina světa a Mexiko dál „Gulf of Mexico“. Aplikace nechává mezinárodně obvyklý název.

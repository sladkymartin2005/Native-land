# Fáze 9: mapa a osady

Stav k 28. 12. 2026.

## Mapa

| Kde | Nález | Proč vadí | Závažnost | Oprava | Stav |
|---|---|---|---|---|---|
| Celá zeměkoule, severní pól | barvy se u pólu sbíhaly do vějíře paprsků | vypadalo to jako chyba | nízká | nejsevernější dlaždice přecházejí do jedné barvy moře (`pole` v `scripts/build_tiles.py`) | hotovo |
| Tichý oceán, 180. poledník | tenká světlá spára, kde se stýkají okraje mapy | rušivá čára přes oceán | nízká | spáru zakrývá čára v barvě moře (`seam` v `js/map.js`), nad ní je běžný poledník | hotovo |
| Vybraný národ, příběh | jména sousedů byla celá průhledná a kvůli světlému obrysu působila rozmazaně | nečitelné | střední | místo průhlednosti tenčí písmo se slabým obrysem (`inkNames`) | hotovo |
| Načítání mapy | podklad měl jinou barvu než dlaždice, takže bylo vidět skládání čtverců | probliknutí při posunu | nízká | podklad má barvu moře a pevniny z dlaždic | hotovo |
| Všechna přiblížení a 3D | zkontrolováno 2,6 až 9 a šest šikmých pohledů | | | hory jsou výrazné, popisky se nepřekrývají; zblízka se obraz zaostří, jakmile se stáhnou podrobné výšky | v pořádku |

## Osady

Všech 72 osad se vykreslilo ve čtyřech denních dobách, dohromady 288 snímků, a u 16 krajin i pohledy do všech čtyř stran. Žádná scéna neohlásila chybu.

| Kde | Nález | Proč vadí | Závažnost | Oprava | Stav |
|---|---|---|---|---|---|
| Osady u řek, ráno a západ | odlesk nízkého slunce na vodě měl hranaté okraje složené z kostiček | na první pohled umělé | střední | stín na vodě se počítá z devíti rozptýlených vzorků místo jednoho tvrdého | hotovo |
| Vzdálené stromy proti slunci (Powhatani, Gwich’inové, Siouxové a další) | jednotlivé stromy byly celé světle šedé, zblízka „bílé díry“ v lese | chyba v obraze | střední | opar před stromem bral barvu přímo ze sluneční záře. Teď má barvu oblohy stranou od slunce a proti slunci slábne | hotovo ve všech krajinách |
| Timukuové | za osadou na Floridě stály vysoké hory | na Floridě žádné nejsou a odporuje to dohodnutému pravidlu | střední | obzor je rovinatý les; později nahrazeno řádkem níž | hotovo |
| Všech 72 osad, hory na obzoru | hory stály i za osadami v rovině (například Illinois, Yucatán, prérie) a jinde byly převýšené a posunuté blíž | neodpovídalo to skutečnosti; majitel si přál hory jen tam, kde opravdu jsou | vysoká | v rovině je rovný obzor. Kde hory opravdu jsou vidět, vykreslilo se skutečné okolí osady do 160 km ve skutečné výšce (`scripts/horizon/own.py`). Osady u vody se posunuly ke skutečnému břehu | hotovo |
| Oheň, cvrčci, příboj | jednotlivá prasknutí v nahrávce ohně byla o 31 dB hlasitější než zbytek | mohla znít jako rána | střední | strop špiček s předstihem (`cap` v `scripts/build_sounds.py`): oheň z −1 na −11 dB, cvrčci z −6 na −13 dB, příboj z −7 na −10 dB | hotovo |
| Ostatní zvuky | 35 nahrávek změřeno: začátek nejvýš −59 dB, hluboké dunění pod 90 Hz do 0,02 %, konec ticho | | | jen skutečné nahrávky, tlačítko s uchem je vidět vždy | v pořádku |
| Rostliny a květiny | druhy zkontrolované proti krajině: fialové klasy jsou vrbka úzkolistá, ne evropský náprstník | | | | v pořádku |
| Vznášející se nebo zapíchnuté věci, bílá světýlka, blikání | na žádném z 288 snímků | | | | v pořádku |

## Co zůstává

- 44 osad nemá pohled dovnitř.
- 12 z 27 druhů zvířat nemá hlas (například kojot, medvědi, vidloroh a sob): buď se většinou neozývají, nebo k nim není dost dobrá volná nahrávka. Náhradní zvuk se nepoužívá.
- Skutečný iPhone se tu vyzkoušet nedá, zkoušelo se v napodobeném prohlížeči.

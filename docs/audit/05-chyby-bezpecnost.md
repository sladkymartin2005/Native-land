# Fáze 5: chyby a bezpečnost

Kontrola proběhla 28. 12. 2026 v Chromiu na velikostech 375×667, 667×375, 768×1024, 1024×768 a 1440×900. Skutečný iPhone ani Safari tu k dispozici nejsou.

## Co se zkoušelo

| Zkouška | Výsledek |
|---|---|
| Automatické proklikání všech obrazovek, asi 400 klepnutí, česky i anglicky | žádná chyba v konzoli, nikde „undefined“ ani „NaN“, nic nepřetéká do strany |
| 36 poškozených nebo podvržených adres za znakem # | nic se nespustí ani nespadne, ukáže se „Tady nic není“ |
| Plné a zakázané úložiště | aplikace běží, deník platí do zavření |
| Bez internetu po stažení | mapa, národy, příběhy, plán cesty, jména, kvíz i deník fungují, nestažená osada to vysvětlí |
| Pomalé připojení (1,6 Mbit/s, odezva 150 ms) | tlačítko Vstoupit za 8 s, mapa hotová za 16 s |
| Přechod na novou verzi se staženou aplikací | stažená verze 70 se sama vyměnila za 71 během 13 sekund, potom fungovala bez internetu |
| Známé zranitelnosti knihoven (npm advisory, MapLibre GL 6.23.1, three.js 0.160.0) | žádné hlášené |
| Hesla a klíče v kódu a v historii | žádné |

## Nálezy

| Kde | Co vadilo | Závažnost | Oprava | Stav |
|---|---|---|---|---|
| adresa za # (`js/main.js`) | adresa s chybným kódováním zastavila spuštění | střední | adresa se kontroluje, neznámá ukáže „Tady nic není“ | opraveno |
| adresa osady, oblasti a rodiny | slova jako „constructor“ prošla kontrolou | nízká | povolené jsou jen skutečné názvy z dat | opraveno |
| načítání z cizích serverů | pravidlo bylo jen v textu soukromí, prohlížeč ho nehlídal | střední | prohlížeč teď pustí jen vlastní soubory a výšky hor (Content Security Policy v `index.html`) | opraveno |
| první spuštění | jazyk byl vždy čeština, i na americkém telefonu | vysoká pro USA | podle jazyka zařízení: čeština a slovenština → česky, jinak anglicky. Kdo už aplikaci používá, tomu se nic nezmění | opraveno |
| plné úložiště | deník se nezapsal a hned zmizel | nízká | zápis platí aspoň do zavření aplikace | opraveno |
| pohled dovnitř na telefonu bez internetu | vnitřek chtěl velké obrázky ohně, telefon měl stažené jen menší, takže se neotevřel | vysoká | vnitřek bere stejné soubory, které telefon stáhl | opraveno |
| odkaz z osady na jinou stránku | při prvním otevření přes odkaz na osadu se další stránka neotevřela | nízká | adresa se zkontroluje znovu po načtení dat | opraveno |
| tablet na výšku | hora v záhlaví byla uříznutá, obrázek kvízu zabral celou obrazovku | střední | upravené výšky | opraveno |
| Haidové | otevřela se menší domovina na Aljašce místo Haida Gwaii | střední | první je hlavní domovina | opraveno |
| bez JavaScriptu | prázdná stránka | nízká | krátké vysvětlení v obou jazycích | opraveno |
| nepotřebný kód | 23 nepoužitých textů a 6 stylů | nízká | smazáno | opraveno |

## Neověřeno

- Skutečný iPhone SE 2020 a Safari na Macu: dotyk, plynulost, VoiceOver, tisk z telefonu.

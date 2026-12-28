# 2. Právní rizika (USA, EU, Česko)

Stav k 28. 12. 2026. **Není to právní rada.** Otázky pro právníka jsou na konci. Úplný seznam převzatých děl po jednom je v [02a-licence.md](02a-licence.md).

## Nálezy a opravy

| Místo | Co a proč vadí | Závažnost | Oprava | Stav |
|---|---|---|---|---|
| Osady, hory v Kanadě a Mexiku | Licence výškových dat Copernicus předepisuje přesné znění poznámky a větu o vyloučení odpovědnosti. V aplikaci bylo jen zkrácené znění | střední | Přesné znění na stránce Licence a autoři i v README | opraveno, podle [textu licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf) |
| Mapa, výšky | Sada Terrain Tiles se skládá z dat několika úřadů a [žádá jejich jmenovité uvedení](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) (Kanada, Mexiko, ArcticDEM…). V aplikaci byl jen odkaz | střední | Vypsáno jmenovitě | opraveno |
| O datech a zdrojích | Uváděla se sada Ecoregions 2017, kterou dnešní mapa už nepoužívá, a u Wikipedie stálo „popisy“, jako by z ní byly texty | nízká | Řádek pryč, popis opravený | opraveno |
| Galerie, Kaddoové | Fotografie z roku 1906 měla štítek „volné dílo“, zdroj uvádí „bez známých autorských omezení“ | nízká | Štítek podle zdroje | opraveno |
| Galerie, mississippská kultura | Ušní ozdoba ze Spira a hliněná nádoba téhož okruhu. Mohyly ve Spiru byly ve 30. letech vykradené a šlo o hroby, takže jde velmi pravděpodobně o pohřební výbavu | **vysoká** (úcta) | Odstraněno, zůstal hrací kámen chunkey | opraveno |
| Galerie, Černonožci | Model malovaného týpí. Malby týpí jsou u Černonožců osobní a obřadní vlastnictví | střední (úcta) | Odstraněno | opraveno |
| Místa, Baboquivari | Text prozrazoval, kde přesně na hoře sídlí Iʼitoi | střední (úcta) | Zůstalo jen to, že je hora posvátná | opraveno |
| Profil Načezů | Jedna věta téměř doslova jako v anglické Wikipedii | nízká | Přepsáno v obou jazycích | opraveno |
| Plán cesty | Upozornění mluvilo jen o otevírací době a vzdálenostech | střední | Přibylo: není to navigace, povolení a průvodce, pravidla národa (třeba focení), počasí a stav cest. Totéž je v poslaném plánu | opraveno |
| Použití bez internetu | Při pouhém otevření nastavení vznikla v zařízení prázdná schránka, i když si ji člověk nevyžádal | střední (soukromí) | Vzniká až na výslovné přání | opraveno |
| Lidé, žijící osoby | U dvou žijících lidí byl odhadnutý rok narození. Pro účel aplikace zbytečný osobní údaj | nízká | Odhady pryč | opraveno |

## 1. Autorská práva

- **Žádné dílo s licencí „jen nekomerčně“ nebo „bez úprav“.** CC BY a CC BY-SA mají v aplikaci autora, licenci s odkazem, zdroj a zmínku o úpravách. Upravené verze děl CC BY-SA jsou výslovně pod stejnou licencí.
- **Ověřeno u zdroje:** 94 souborů z Wikimedia Commons (licence, autor, žádný návrh na smazání), 23 děl Art Institute of Chicago v jeho [veřejných datech](https://www.artic.edu/open-access/open-access-images) (všechna označená jako volné dílo), 38 podkladů Poly Haven (CC0).
- **Ověřené jen obecné pravidlo muzea:** [Metropolitan Museum](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) (43), [Cleveland](https://www.clevelandart.org/open-access) (26), Minneapolis (10). Stránky jednotlivých děl se odtud nedaly otevřít.
- **Riziko, které zůstává:** 3D modely zvířat ze Sketchfabu (CC BY 4.0). U čtyř se podařilo najít stránku, u ostatních licenci znovu neověřeno. Licenci uvádí ten, kdo model nahrál; jestli na to měl právo, se spolehlivě ověřit nedá. Závažnost nízká: model se dá kdykoli vyměnit.
- **Údaje o územích:** vlastní tvary, průměrně šest bodů na území, ručně zjednodušené podle více běžných map (`data/tribes.json`). Data Native Land Digital v aplikaci nejsou.
- **Dnešní rezervace:** U.S. Census Bureau (volné dílo) a Natural Resources Canada (Open Government Licence – Canada, věta o původu je uvedená).
- **Texty licencí** jsou přiložené u MapLibre, Three.js, obou písem a hvězdného katalogu. Písma nemají vyhrazené názvy, takže smějí zůstat pod svým jménem i ve zmenšené podobě.
- **Malované obrázky, texty a kód** vznikly pro aplikaci s pomocí umělé inteligence a podle vlastních 3D osad. Repozitář zatím nemá vlastní licenci, takže platí „všechna práva vyhrazena“. Viz otázky pro právníka.

## 2. Opsané texty

Porovnané s články anglické Wikipedie, ke kterým aplikace odkazuje, po šesti slovech za sebou:

Příběhy a místa s článkem na Wikipedii (47 textů): průměrná shoda šestic slov 1,2 %. Události (59 textů): 1,9 %. Shodují se jen názvy, citáty z historických dokumentů a běžná spojení („five rounded pyramids called yácatas“). Žádný odstavec není opsaný.

## 3. Osoby

- Žádná fotografie dnešního soukromého člověka. Na dvou snímcích Čumašů (2006 a 2015) a jednom Purépečů (2005) jsou lidé jen jako siluety nebo zezadu z dálky a poznat je nejde; snímky zveřejnil americký úřad a autor pod volnou licencí.
- Žijící osobnosti v profilech jsou jen veřejně činní lidé a uvádí se u nich jen práce a ocenění. Žádná obvinění. Údaje se ověřují ve fázi 4.

## 4. Pečeti, vlajky a loga

Žádná pečeť ani logo. Vlajky jen tři (Irokézové, Šajeni, Arapahové), v osadách, s popiskem, že jde o dnešní vlajku, která tam tehdy nevlála. Doklady k jejich právnímu stavu jsou v `README.md`. V podmínkách a v prohlášení o respektu stojí, že aplikace není oficiální a nemluví za žádný národ.

## 5. Soukromí

**Změřeno v prohlížeči** (20 obrazovek, telefon i počítač): cookies 0, úložiště jen `localStorage` s předponou `nl2:`, žádná databáze, žádný cizí server kromě `s3.amazonaws.com` při velkém přiblížení mapy. Odkazy ven neposílají, odkud člověk přichází. Souhlasí to s textem soukromí.

| Pravidlo | Posouzení | Zdroj |
|---|---|---|
| GDPR (EU) | Provozovatel žádné osobní údaje nesbírá. IP adresu technicky zpracuje GitHub a u podrobných výšek Amazon. Text to říká. Chybí kontakt na správce | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| Cookies a úložiště (Česko) | Uložení nutné pro funkci souhlas nevyžaduje, § 89 odst. 3 zákona 127/2005 Sb. Úřad výslovně mluví o cookies, `localStorage` jmenovitě nezmiňuje | [ÚOOÚ](https://uoou.gov.cz/verejnost/qa-otazky-a-odpovedi/cookies) |
| CCPA (Kalifornie) | Netýká se: platí pro výdělečné firmy nad hranicí obratu 26 625 000 USD (od 1. 1. 2027 28 488 750 USD), se 100 000 spotřebitelů nebo s polovinou příjmů z prodeje dat | [CPPA](https://cppa.ca.gov/regulations/cpi_adjustment.html), [generální prokurátor](https://oag.ca.gov/privacy/ccpa) |
| COPPA (děti do 13 let, USA) | Žádné účty, formuláře, sledování ani reklama, takže se od dětí nic nesbírá. Zpřísněná pravidla platí od 22. 4. 2026 | [Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule) |
| Akt o umělé inteligenci (EU), čl. 50 | Od 2. 8. 2026 platí povinnosti průhlednosti. Zdroje se neshodují v odkladech a výjimce pro redakčně kontrolovaný text. **Neověřeno**, otázka pro právníka. Pro jistotu je pomoc umělé inteligence od verze 73 otevřeně uvedená v Podmínkách a na stránce licencí | [přehled](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force) |

## 6. Přístupnost (WCAG 2.2 AA)

| Co | Jak se měřilo | Výsledek |
|---|---|---|
| Automatická kontrola | axe-core, 20 obrazovek, telefon česky a počítač anglicky | dvě chyby opravené (pořadí nadpisů v příběhu, popis tlačítek denní doby); zbylé hlášení jsou řádky schované pod lištou, dají se odlistovat |
| Klávesnice | celý průchod tabulátorem | **opraveno:** hlavní nabídka je první v pořadí; po otevření obrazovky pokračuje klávesnice i čtečka od jejího nadpisu, po návratu od tlačítka, kterým se odešlo, po zavření od místa, odkud se otevřela. Rámeček je tmavý se žlutým okrajem, předtím na světlém pozadí málo viditelný |
| Kontrast | skutečné pozadí pod každým textem včetně fotek, 257 textů na třech velikostech obrazovky | vše nad 4,5 : 1 (velké písmo 3 : 1) |
| Šířka 320 bodů a zvětšení 200 % | snímky všech hlavních obrazovek | bez vodorovného posouvání; pro dvojnásobné zvětšení přidané zvláštní rozložení |
| Blikání | výpočet mihotání ohně za minutu | nejvýš 2 slabé změny za sekundu, hranice je 3 |
| Omezení pohybu | systémové nastavení | panely, trasy a kamera bez přeletů, kromě orla v úvodu (přání majitele, dá se přeskočit a vypnout) |
| VoiceOver | na skutečném iPhonu | **neověřeno**, nejde odtud vyzkoušet |

Mapa sama je pro nevidomé jen obraz. Vše, co je na ní, je i v seznamech Národy, Příběhy a v hledání.

## 7. Hroby, posvátná a neveřejná místa

Prošlo se všech 173 míst. Zůstala jen místa, která sama nebo jejich správce zve veřejnost, nebo jsou všeobecně známá a uvedená na oficiálních stránkách (například Bear Butte, Medicine Wheel, Wounded Knee). Poloha je zaokrouhlená na tisíciny stupně, tedy asi na sto metrů. Osady stojí na místech přibližných a jsou tak označené. Podrobnější posouzení textů je ve fázi 4.

## 8. Co by se změnilo, kdyby přibyla reklama, prodej, dary nebo účty

- **Reklama nebo měření návštěvnosti:** předem souhlas (EU), nové texty soukromí, smlouvy s dodavateli. V USA hlavně COPPA: aplikace je zajímavá i pro děti, takže cílená reklama by mohla znamenat ověřený souhlas rodičů.
- **Prodej nebo předplatné:** povinné údaje o prodejci, obchodní podmínky, odstoupení od smlouvy, daně, a evropská [pravidla přístupnosti](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32019L0882) pro elektronický obchod. Vyšší riziko sporu o název. Licence použitých děl prodej dovolují.
- **Dary:** ve hře je daň z příjmu, případná veřejná sbírka (Česko) a registrace sbírek v některých státech USA. Nesmí vzniknout dojem, že peníze jdou národům, pokud nejdou.
- **Účty:** skutečné zpracování osobních údajů, tedy bezpečnost, výmaz, ohlašování úniků, věkové hranice a server navíc.
- **Prodej věcí s motivy národů:** v USA [Indian Arts and Crafts Act](https://www.doi.gov/iacb/act) zakazuje vydávat zboží za indiánské, když není. Nedoporučuje se vůbec.

## Otázky pro právníka

1. Je název Landfarer volný pro bezplatnou vzdělávací mapu v USA, Kanadě, EU a Česku? Vadí LANDAFAR ENTERTAINMENT (třída 41)? Má smysl vlastní známka?
2. Musí mít bezplatná stránka soukromé osoby v Česku zveřejněné jméno a adresu? Stačí e-mail?
3. Je omezení odpovědnosti v podmínkách platné v Česku a v USA, hlavně u plánu cesty?
4. Vztahuje se na texty a malované obrázky vzniklé s pomocí umělé inteligence evropská povinnost označení? Chrání je v USA autorské právo?
5. Jakou licenci zvolit pro kód, texty a obrázky, aby se nepletla s díly CC BY-SA v aplikaci?
6. Stačí současný postup při porušení autorských práv, nebo je pro ochranu podle DMCA potřeba registrovaný zástupce u [U.S. Copyright Office](https://www.copyright.gov/dmca-directory/)?
7. Je u fotografií z přelomu 19. a 20. století potřeba řešit ještě něco kromě autorského práva (práva potomků, kulturní protokoly národů)?

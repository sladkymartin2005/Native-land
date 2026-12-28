# 1. Nový název

> **Aktualizace 28. 12. 2026**
> Majitel následně zvolil název **Homelands**. Níže je původní posouzení názvu Landfarer. U podobných názvů viz řádek „Many Homelands“.

**Nález:** dosavadní název Native Land se skoro shoduje s názvem kanadské neziskové organizace Native Land Digital (native-land.ca), která provozuje mapu území původních národů a aplikace „Native Land“
v [App Store](https://apps.apple.com/us/app/native-land/id1194356597) a [Google Play](https://play.google.com/store/apps/details?id=ca.nativeland.NativeLand). Stejný obor, stejná veřejnost, skoro stejný název: vysoká pravděpodobnost záměny.
**Závažnost:** vysoká. **Oprava:** přejmenování na **Landfarer**. **Stav:** hotovo.

## Deset návrhů

| Název | Pro | Proti a co se našlo |
|---|---|---|
| **Landfarer** | Jedno krátké slovo, člověk, který cestuje po zemi (jako seafarer, wayfarer). Snadno se čte i vyslovuje, neříká nic o minulosti a nemluví za žádný národ | Vzácné, ale skutečné slovo ([Wiktionary přes kaikki.org](https://kaikki.org/dictionary/All%20languages%20combined/meaning/l/la/land-farer.html)). Aplikace, firma ani známka s tímto zněním se nenašla. Nejbližší: LANDAFAR ENTERTAINMENT (USA, reg. 4970028, třída 41, film a video) |
| Many Homelands | Přesně říká, co aplikace ukazuje, množné číslo a přítomnost | V oboru už jsou [Homelands: Augmented Reality](https://apps.apple.com/us/app/homelands-augmented-reality/id6445826482) (kultura Abenakiů) a [Homelands Fitness](https://apps.apple.com/us/app/homelands-fitness/id6751024658) (území původních národů). Pod ikonou by se zkrátil |
| Landways | Krátké, cesta i způsob života | Několik firem: Landways Management Ltd (Velká Británie), Landways International (cestovní kancelář, Albánie) |
| Homelands Atlas | Srozumitelné | Stejná blízkost jako u Many Homelands, čistě popisné |
| Eagle Atlas | Sedí ke znaku aplikace | Nic neříká o národech; orel je pro mnoho národů posvátný, jako značka by mohl působit lacině |
| Homeland Trails | Cesta a domov | Blízko známce HOMELAND JOURNEY národa Čikasavů |
| Landwing | Země a křídlo orla | Známky hraček LANDWINGS |
| Storied Land | Krásné anglické spojení | Hodně známek STORIED, mimo jiné aplikace na rodinnou historii |
| Hearthlands | Země ohnišť | Hearthland Foundation (nadace Stevena Spielberga a Kate Capshawové) |
| Ridge & River | Slova z mapy | Neříká, o čem aplikace je; znak & se špatně hledá |

## Co se ověřilo a co ne (28. 12. 2026)

- **Vyhledávačem ověřeno:** žádný výskyt „Landfarer“ jako aplikace v App Store a Google Play, hry na Steamu, firmy na LinkedIn, ani známky na Justia, Trademarkia a uspto.report.
- **Neověřeno přímo v rejstřících,** z pracovního prostředí jsou nedostupné: [USPTO](https://tmsearch.uspto.gov/), [CIPO (Kanada)](https://ised-isde.canada.ca/cipo/trademark-search/srch), [EUIPO a TMview (EU a Česko)](https://www.tmdn.org/tmview/). Vyhledávač nemusí znát všechny záznamy.
- **Neověřeno:** volné adresy landfarer.com, .org a .app. Ověří je kterýkoli registrátor domén.
- **Pro právníka:** je LANDAFAR ENTERTAINMENT (třída 41) pro bezplatnou vzdělávací mapu překážkou? Známka byla zapsaná 31. 5. 2016, takže v roce 2026 měla proběhnout obnova; její stav není ověřený.

## Kde všude se název změnil

Nápis za skálou v úvodu, záhlaví Objevuj, název okna, název pod ikonou (`manifest.webmanifest`, `index.html`), náhled při sdílení (`media/share.jpg`, `scripts/build_share.cjs`), sdílení profilu, název uloženého snímku osady,
právní stránky, `README.md` a `CLAUDE.md`. Název je v kódu na jednom místě: `app` v `js/strings.js` (HTML a manifest se píšou zvlášť).

**Nezměnilo se schválně:** adresa webu, název repozitáře a předpona uložených dat `nl2:`. Aplikace na ploše tak dál funguje a deník zůstane. Kdo ji má na ploše už teď, uvidí pod ikonou starý název, dokud ji nepřidá znovu.

## Jak později bezpečně změnit adresu

Deník a oblíbené jsou uložené v prohlížeči pod dnešní adresou. Nová adresa je pro prohlížeč jiný web, takže se tam nepřenesou samy.

1. Koupit doménu a u registrátora nastavit záznamy podle [návodu GitHubu](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site).
2. Přidat do aplikace přenos deníku: stará adresa předá uložená data nové (tlačítko „Přenést deník“), nebo je člověk uloží do souboru a na nové adrese načte. Tohle udělat **před** změnou a nechat staré verzi aspoň dva týdny na rozšíření.
3. V nastavení repozitáře (Settings → Pages → Custom domain) doplnit doménu a zapnout Enforce HTTPS. Staré odkazy pak GitHub přesměruje.
4. Upravit adresy v `index.html` (canonical, og:url, og:image), `js/legal.js`, `README.md` a `CLAUDE.md`.
5. Na iPhonu i Macu aplikaci odebrat z plochy a přidat znovu z nové adresy.

Název repozitáře neměnit: starší adresa by přestala fungovat, protože GitHub Pages staré jméno nepřesměruje.

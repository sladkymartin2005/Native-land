/* Právní a informační stránky: soukromí, úložiště, podmínky, licence, přístupnost, práva a opravy, respekt.
   Texty musí odpovídat tomu, co aplikace opravdu dělá. Když přibude ukládaný údaj nebo cizí server, uprav KEYS a texty a změň VALID. */
import { L, t, esc, glue } from 'nl/core';
import { icon, eagleMark } from 'nl/art';
import { addView } from 'nl/panel';
import { kept } from 'nl/offline';

/* Kontakt na provozovatele. Dokud je prázdný, stránky říkají, že se doplní. Vyplnit jen se souhlasem majitele. */
const CONTACT = { name: '', email: '' };
const VALID = ['Platné od 30. prosince 2026', 'Effective December 30, 2026'];

/* všechno, co aplikace ukládá v prohlížeči: klíč, [co], [k čemu] */
const KEYS = [
  [['lang'], ['Jazyk', 'Language'], ['Aby se aplikace příště otevřela ve stejném jazyce.', 'So the app opens in the same language next time.']],
  [['intro', 'sound'], ['Úvod s orlem a jeho zvuk', 'Eagle intro and its sound'], ['Pamatuje si, jestli je máš zapnuté.', 'Remembers whether you have them on.']],
  [['nature'], ['Zvuky v osadách', 'Settlement sounds'], ['Pamatuje si, jestli je máš zapnuté.', 'Remembers whether you have them on.']],
  [['layers', 'paper', 'colorBy', 'ownNames'], ['Vzhled mapy', 'Map appearance'], ['Podklad, velikost názvů, zapnuté vrstvy, barvení území a vlastní jména národů.', 'Base map, label size, active layers, how lands are colored, and nations’ own names.']],
  [['size'], ['Velikost písma', 'Text size'], ['Aby text zůstal tak velký, jak sis ho nastavil.', 'So text stays the size you chose.']],
  [['seen', 'read', 'spots', 'log'], ['Deník', 'Journal'], ['Které národy, příběhy, místa a osady máš za sebou a který den to bylo.', 'Which nations, stories, places and settlements you have opened, and on which day.']],
  [['notes'], ['Poznámky', 'Notes'], ['Text, který si k národu nebo místu napíšeš. Čteš ho jen ty.', 'Text you write about a nation or a place. Only you can read it.']],
  [['trip'], ['Plán cesty', 'Trip plan'], ['Naposledy vybraná oblast a zastávky.', 'The area and stops you chose last.']],
  [['favs'], ['Oblíbené', 'Favorites'], ['Národy, které si označíš srdcem.', 'Nations you mark with a heart.']],
  [['best', 'daily'], ['Kvíz a otázka dne', 'Quiz and daily question'], ['Nejlepší výsledek, dnešní odpověď a počet dnů v řadě.', 'Best score, today’s answer and your run of days.']],
];
/* údaje, které mohly zůstat po starších verzích aplikace */
const OLD = ['lang', 'music', 'speed', 'track', 'layersOpen', 'sideOpen', 'tourSeen'];
const mine = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith('nl2:') || OLD.includes(k)); } catch (e) { return []; } };
export function wipe() {
  try { mine().forEach((k) => localStorage.removeItem(k)); } catch (e) { /* úložiště není dostupné */ }
  try { sessionStorage.removeItem('nl-update'); } catch (e) { /* nic */ }
  return mine().length === 0;
}

const a = (u, s) => `<a href="${u}" target="_blank" rel="noopener">${s}</a>`;
const to = (id) => (id === 'about' ? 'data-go="about"' : `data-go="legal" data-arg="${id}"`);
const go = (id, s) => `<button type="button" class="inl" ${to(id)}>${s}</button>`;
const contact = () => (CONTACT.email
  ? `<p>${CONTACT.name ? `${esc(CONTACT.name)}, ` : ''}<a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a></p>`
  : `<p class="care">${esc(L(['Kontakt na provozovatele tu zatím není, teprve se doplní.', 'The operator’s contact is not here yet. It will be added.']))}</p>`);
const LINKS = {
  gh: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', pages: 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages',
  aws: 'https://aws.amazon.com/privacy/', tiles: 'https://registry.opendata.aws/terrain-tiles/', dpf: 'https://www.dataprivacyframework.gov', uoou: 'https://uoou.gov.cz',
};

const DOC = {
  privacy: { name: ['Ochrana osobních údajů', 'Privacy policy'], short: ['Kdo a co o tobě vidí', 'Who sees what about you'], html: [() => `
    <p class="lead">Aplikace nemá účty, reklamy, formuláře ani měření návštěvnosti. Deník, poznámky, oblíbené a nastavení zůstávají v tvém zařízení a provozovatel je nevidí.</p>
    <h3>Provozovatel</h3>${contact()}
    <h3>Jaké údaje se zpracovávají</h3>
    <ul><li><strong>Adresa IP a technické údaje o požadavku</strong>, například čas, stažený soubor a typ prohlížeče. Prohlížeč je posílá při načtení každého webu. Vidí je servery, ze kterých se aplikace stahuje. Provozovatel k jejich záznamům nemá přístup.</li>
    <li><strong>Deník, poznámky, oblíbené, výsledky a nastavení.</strong> Jsou uložené jen v tvém prohlížeči a nikam se neposílají. Přehled je na stránce ${go('storage', 'Cookies a úložiště')}.</li></ul>
    <p>Polohu aplikace použije, jen když klepneš na „Kde právě jsem“ a telefon nebo prohlížeč to povolíš. Zaokrouhlí ji asi na kilometr, v zařízení podle ní najde domoviny a hned ji zapomene: neukládá ji, nikam ji neposílá a provozovatel se ji nedozví. Mapa se přitom posune do tvého kraje a stáhne si pro něj z GitHubu obrázky, takže jeho servery poznají nanejvýš širší oblast. Stejně to funguje, když klepneš do mapy sám. Osady nepoužívají fotoaparát ani mikrofon a snímek osady se na přání uloží jen k tobě. Žádné rozhodnutí se o tobě nedělá automaticky a nikdo ti nesestavuje profil.</p>
    <h3>Proč a na jakém základě</h3>
    <p>Bez adresy IP by server neměl kam aplikaci poslat. Právním základem je oprávněný zájem na tom, aby aplikace šla otevřít a byla v bezpečí (článek 6 odst. 1 písm. f) GDPR). Údaje nikomu poskytovat nemusíš, bez spojení se serverem se ale aplikace nenačte.</p>
    <h3>Kdo údaje dostává</h3>
    <ul><li><strong>GitHub</strong> (GitHub, Inc., USA, a GitHub B.V., Nizozemsko). Na jeho službě GitHub Pages aplikace běží. GitHub ${a(LINKS.pages, 'uvádí')}, že adresu IP návštěvníků zaznamenává a uchovává kvůli bezpečnosti. Dokud je aplikace otevřená, ptá se ho každých 15 sekund, jestli nevyšla nová verze.</li>
    <li><strong>Amazon Web Services</strong> (USA). Ze serveru s3.amazonaws.com se při velkém přiblížení mapy a při letu orla stahují podrobné výšky hor. Jde o ${a(LINKS.tiles, 'veřejnou sadu Terrain Tiles')}, kterou spravuje projekt Mapzen. Server vidí adresu IP a podle stažených dílků i to, kterou část mapy si prohlížíš nebo nad kterou letíš. Základní mapa i hory ve 3D mají výšky přímo v aplikaci. Když v nastavení mapy vypneš „Podrobný reliéf zblízka“ a nemáš zapnutou 3D krajinu ani let orla, nic se z tohoto serveru nestahuje.</li></ul>
    <p>Obrázky, písma, mapová knihovna, zvuk a ostatní data jsou přímo v aplikaci. Z jiných serverů se nic nenačítá. Odkazy na Wikipedii, muzea nebo stránky národů se otevřou, až když na ně klepneš, a platí na nich pravidla těch webů. Aplikace jim neposílá, odkud přicházíš. Plán cesty se spočítá v tvém zařízení. Tlačítko Navigace otevře Mapy od Applu a předá jim jen polohu vybraného místa.</p>
    <h3>Předávání mimo Evropskou unii</h3>
    <p>GitHub i Amazon Web Services zpracovávají údaje také v USA. Obě firmy uvádějí, že jsou zapojené do ${a(LINKS.dpf, 'rámce ochrany údajů mezi EU a USA')} (Data Privacy Framework). Podrobnosti jsou v ${a(LINKS.gh, 'zásadách GitHubu')} a ${a(LINKS.aws, 'zásadách AWS')}.</p>
    <h3>Jak dlouho</h3>
    <p>Údaje v zařízení i stažené mapy a osady tam zůstanou, dokud je nesmažeš. Jak dlouho uchovávají své záznamy GitHub a AWS, určují jejich vlastní pravidla. Přesnou dobu neuvádějí.</p>
    <h3>Tvoje práva</h3>
    <p>Máš právo na přístup k údajům, na jejich opravu, výmaz a omezení zpracování a právo vznést námitku proti zpracování. Provozovatel sám žádné údaje o tobě nemá. Co je v zařízení, smažeš na stránce ${go('storage', 'Cookies a úložiště')}. Se záznamy serverů se můžeš obrátit i přímo na GitHub a AWS.</p>
    <p>Když máš za to, že se s tvými údaji zachází špatně, můžeš podat stížnost u ${a(LINKS.uoou, 'Úřadu pro ochranu osobních údajů')}, Pplk. Sochora 27, 170 00 Praha 7.</p>
    <h3>Děti</h3>
    <p>Aplikace je určená všem, není zaměřená na děti do 13 let. Od nikoho, ani od dětí, nechce jméno, věk, e-mail ani fotografii. Poznámky v Deníku a poloha zůstávají v zařízení a provozovatel je nedostane. Neobsahuje reklamy, chat ani nákupy.</p>
    <h3>Návštěvníci z Kalifornie</h3>
    <p>Provozovatel osobní údaje neprodává, nesdílí je pro reklamu a sám je nesbírá. Protože aplikace nikoho nesleduje, chová se stejně, ať máš v prohlížeči zapnutou volbu „Do Not Track“ nebo „Global Privacy Control“, nebo ne.</p>
    <h3>Změny</h3><p>Když se změní, co aplikace s údaji dělá, změní se i tato stránka a datum nahoře.</p>`, () => `
    <p class="lead">The app has no accounts, ads, forms or visitor statistics. Your journal, notes, favorites and settings stay on your device and the operator cannot see them.</p>
    <h3>Operator</h3>${contact()}
    <h3>What data is processed</h3>
    <ul><li><strong>IP address and technical details of the request</strong>, such as the time, the file downloaded and the type of browser. A browser sends these whenever it loads any website. The servers the app is downloaded from can see them. The operator has no access to their logs.</li>
    <li><strong>Journal, notes, favorites, results and settings.</strong> They are stored only in your browser and are not sent anywhere. See ${go('storage', 'Cookies and storage')} for the list.</li></ul>
    <p>The app uses your location only if you tap “Where I am now” and allow it on your phone or in your browser. It rounds the position to about half a mile, finds the homelands on your device and forgets it right away. It is not stored or sent anywhere, and the operator never learns it. The map does move to your area and downloads pictures for it from GitHub, so GitHub’s servers can tell the wider region at most. The same happens when you tap the map yourself. The settlements use neither your camera nor your microphone, and a snapshot you take is saved only to your device. No automated decisions are made about you and no one builds a profile of you.</p>
    <h3>Why, and on what legal basis</h3>
    <p>Without an IP address a server would not know where to send the app. The legal basis is the legitimate interest in making the app available and keeping it secure (Article 6(1)(f) GDPR). You are not obliged to provide any data, but the app cannot load without contacting the server.</p>
    <h3>Who receives the data</h3>
    <ul><li><strong>GitHub</strong> (GitHub, Inc., USA, and GitHub B.V., Netherlands). The app runs on its GitHub Pages service. GitHub ${a(LINKS.pages, 'states')} that it logs and stores visitors’ IP addresses for security purposes. While the app is open, it asks GitHub every 15 seconds whether there is a new version.</li>
    <li><strong>Amazon Web Services</strong> (USA). When you zoom in closely or start the eagle flight, detailed mountain heights are downloaded from s3.amazonaws.com. This is the ${a(LINKS.tiles, 'public Terrain Tiles dataset')} managed by the Mapzen project. The server sees your IP address and, from the tiles requested, which part of the map you are viewing or flying over. The basic map and the 3D mountains use heights included in the app. If you turn off “Detailed relief up close” in the map settings and use neither 3D terrain nor the eagle flight, nothing is downloaded from this server.</li></ul>
    <p>Images, fonts, the map library, sound and all other data are part of the app. Nothing is loaded from any other server. Links to Wikipedia, museums or the nations’ own websites open only when you tap them, and those sites’ rules apply there. The app does not tell them where you came from. A trip plan is worked out on your device. The Directions button opens Apple Maps and passes on only the location of the chosen place.</p>
    <h3>Transfers outside the European Union</h3>
    <p>GitHub and Amazon Web Services also process data in the USA. Both companies state that they take part in the ${a(LINKS.dpf, 'EU–U.S. Data Privacy Framework')}. Details are in the ${a(LINKS.gh, 'GitHub Privacy Statement')} and the ${a(LINKS.aws, 'AWS Privacy Notice')}.</p>
    <h3>How long</h3>
    <p>Data on your device, including downloaded maps and settlements, stays there until you delete it. How long GitHub and AWS keep their logs is set by their own rules. They do not give an exact period.</p>
    <h3>Your rights</h3>
    <p>You have the right to access your data, to have it corrected or erased, to restrict its processing, and to object to it. The operator holds no data about you. What is on your device you can delete under ${go('storage', 'Cookies and storage')}. For server logs you can also contact GitHub and AWS directly.</p>
    <p>If you believe your data is being handled wrongly, you can file a complaint with the Czech ${a(LINKS.uoou, 'Office for Personal Data Protection')}, Pplk. Sochora 27, 170 00 Prague 7, Czech Republic, or with the authority in your own country.</p>
    <h3>Children</h3>
    <p>The app is for a general audience and is not directed to children under 13. It asks no one, children included, for a name, age, email address or photo. Journal notes and location stay on the device and never reach the operator. It has no ads, chat or purchases.</p>
    <h3>Visitors from California</h3>
    <p>The operator does not sell personal information, does not share it for advertising and does not collect it. Because the app tracks no one, it behaves the same whether or not your browser sends a “Do Not Track” or “Global Privacy Control” signal.</p>
    <h3>Changes</h3><p>If what the app does with data changes, this page and the date at the top will change too.</p>`] },

  storage: { name: ['Cookies a úložiště', 'Cookies and storage'], short: ['Co je uložené v prohlížeči a jak to smazat', 'What your browser stores and how to delete it'], html: [() => `
    <p class="lead">Aplikace nepoužívá žádné cookies. Do prohlížeče si ukládá jen údaje z tohoto seznamu, aby fungoval deník a tvoje nastavení.</p>
    <p>Nic z toho neslouží ke sledování a nikam se to neposílá. Proto se aplikace na souhlas neptá. Dokud nic neotevřeš ani nenastavíš, neukládá se nic.</p>
    <h3>Co se ukládá</h3>${table()}
    <h3>Stažená aplikace a osady</h3><p>Když v Nastavení zvolíš „Bez internetu“ a klepneš na Stáhnout, uloží se do zařízení soubory mapy, profilů, příběhů a vybraných osad (úložiště <code>nl-offline</code>) a malý program <code>sw.js</code>, který je při výpadku připojení podává aplikaci. Jsou to stejné soubory jako na webu, nic o tobě v nich není. Bez tvého klepnutí se nestahují. Smažeš je tamtéž nebo tlačítkem níže.</p>
    <p>Při automatické aktualizaci si aplikace na okamžik zapíše značku <code>nl-update</code>, aby se po obnovení nepřehrál znovu úvod. Hned ji zase smaže.</p>
    <h3>Smazat uložená data</h3>${eraser()}
    <p>Aplikace přidaná na plochu iPhonu nebo do Docku může mít vlastní úložiště, oddělené od Safari. Data je pak potřeba smazat na obou místech.</p>
    <p>Prohlížeč si navíc sám nechává stažené soubory, aby se aplikace příště otevřela rychleji. Ty smažeš v nastavení prohlížeče. Některé prohlížeče naopak uložená data smažou samy, když web dlouho neotevřeš.</p>`, () => `
    <p class="lead">The app uses no cookies. It stores only the items in this list in your browser, so that the journal and your settings work.</p>
    <p>None of it is used for tracking and none of it is sent anywhere, which is why the app does not ask for consent. Until you open or set something, nothing is stored.</p>
    <h3>What is stored</h3>${table()}
    <h3>Downloaded app and settlements</h3><p>If you choose “Offline use” in Settings and tap Download, the files of the map, profiles, stories and chosen settlements are saved to your device (storage called <code>nl-offline</code>), along with a small program, <code>sw.js</code>, which serves them when there is no connection. They are the same files as on the web and contain nothing about you. They are never downloaded without your tap. You can delete them there or with the button below.</p>
    <p>During an automatic update the app briefly writes a marker called <code>nl-update</code> so that the intro does not play again after reloading. It deletes the marker right away.</p>
    <h3>Delete stored data</h3>${eraser()}
    <p>An app added to the iPhone Home Screen or the Mac Dock may have its own storage, separate from Safari. In that case delete the data in both places.</p>
    <p>Your browser also keeps downloaded files so the app opens faster next time. You can clear those in the browser’s settings. Some browsers delete stored data on their own if you do not open a site for a long time.</p>`] },

  terms: { name: ['Podmínky používání', 'Terms of use'], short: ['K čemu aplikace slouží a k čemu ne', 'What the app is for, and what it is not'], html: [() => `
    <p class="lead">Homelands je nekomerční vzdělávací projekt. Je zdarma, bez reklam a bez registrace. Používáním aplikace souhlasíš s těmito podmínkami.</p>
    <h3>Hranice jsou přibližné</h3>
    <p>Historická území na mapě jsou zjednodušená a u mnoha z nich se prameny liší. Nejsou právním ani politickým vymezením a nehodí se k dokazování nároků na půdu, příslušnosti k národu ani k jiným úředním účelům. Totéž platí pro dnešní rezervace a státní hranice, které jsou na mapě také zjednodušené.</p>
    <h3>Aplikace nemluví za žádný národ</h3>
    <p>Není spojená s žádným z uvedených národů, muzeí ani úřadů a nikdo z nich ji neschvaloval. Nesouvisí ani s organizací Native Land Digital (native-land.ca). Co říká národ sám o sobě, najdeš na jeho vlastních stránkách. U většiny národů na ně vede odkaz z profilu.</p>
    <h3>Osady jsou pravděpodobná podoba</h3>
    <p>Osady, pohledy dovnitř obydlí, obrázky u národů a u příběhů Povstání Pueblanů a Pád Tenochtitlánu, které jsou záběry těchto osad, jsou počítačové obrazy. Vycházejí z uvedených pramenů, ale rozmístění domů, rostlin, zvířat a věcí je odhad. Nejsou to fotografie skutečných míst, i když jsou v nich použité skutečné povrchy, obloha a tvary hor. Voda a část mraků jsou vypočítané. Neukazují obřady ani posvátné předměty.</p>
    <p>U ostatních příběhů je skutečná fotografie dnešní krajiny nebo zvířat, o kterých příběh vypráví. Neukazuje samotnou historickou událost. Co a kde na ní je, je napsané na začátku příběhu.</p>
    <h3>Přesnost obsahu</h3>
    <p>Údaje vycházejí z uvedených zdrojů a odhady jsou označené. Texty, 3D osady i program vznikly s pomocí umělé inteligence. V obsahu proto může být chyba a údaje mohou zastarat. Když na některém údaji záleží, ověř si ho u zdroje nebo přímo u národa.</p>
    <h3>Místa v krajině</h3>
    <p>Mapa ani plán cesty neslouží k navigaci, trasy a vzdálenosti jsou přibližné. Některá místa jsou posvátná, na soukromé půdě nebo uzavřená. Před cestou si zjisti, jestli a za jakých pravidel se tam smí, a respektuj přání místních lidí. Počasí, stav cest a svoje bezpečí si ověř sám.</p>
    <h3>Odpovědnost</h3>
    <p>Aplikace se poskytuje tak, jak je. Provozovatel nezaručuje, že bude vždy dostupná a bez chyb, a v rozsahu, který dovoluje zákon, neodpovídá za škodu vzniklou spoléháním na její obsah nebo tím, že nefunguje. Neodpovídá ani za obsah cizích webů, na které vedou odkazy. Toto omezení neplatí pro škodu způsobenou úmyslně nebo z hrubé nedbalosti, pro újmu na zdraví a jiných přirozených právech člověka ani pro další práva, která ti dává zákon a která nejde předem omezit.</p>
    <h3>Použití obsahu</h3>
    <p>Mapové podklady, fotografie, zvuk a písma mají různé licence. Než něco převezmeš, podívej se na stránku ${go('licences', 'Autorská práva a licence')}.</p>
    <h3>Změny a rozhodné právo</h3>
    <p>Podmínky se můžou změnit. Platí vždy znění na této stránce s datem nahoře. Řídí se právem České republiky. Pokud jsi spotřebitel z jiné země, zůstává ti i ochrana, kterou ti dává tamní zákon.</p>
    <h3>Provozovatel</h3>${contact()}`, () => `
    <p class="lead">Homelands is a non-commercial educational project. It is free, with no ads and no registration. By using the app you agree to these terms.</p>
    <h3>Boundaries are approximate</h3>
    <p>The historical lands on the map are simplified, and for many of them sources disagree. They are not a legal or political delimitation and are not suitable as evidence for land claims, tribal membership or any other official purpose. The same goes for present-day reservations and national borders, which are simplified on the map too.</p>
    <h3>The app does not speak for any nation</h3>
    <p>It is not affiliated with any of the nations, museums or agencies it mentions, and none of them has endorsed it. Nor is it connected with Native Land Digital (native-land.ca). For a nation’s own words, visit its own website. Most profiles link to it.</p>
    <h3>Settlements show a likely appearance</h3>
    <p>The settlements, the views inside dwellings, and the pictures of the nations and of the stories The Pueblo Revolt and The Fall of Tenochtitlan, which are shots of these settlements, are computer images. They follow the listed sources, but the placing of homes, plants, animals and objects is an estimate. They are not photographs of real places, although real surfaces, skies and mountain shapes were used to build them. The water and some of the clouds are computed. They show no ceremonies or sacred objects.</p>
    <p>The other stories have a real photograph of today’s land or of the animals the story is about. It does not show the historical event itself. What it shows, and where, is written at the start of the story.</p>
    <h3>Accuracy</h3>
    <p>The information comes from the listed sources and estimates are marked. The texts, the 3D settlements and the program were made with the help of artificial intelligence. The content may therefore contain mistakes, and it can go out of date. When a fact matters, check it with the source or with the nation itself.</p>
    <h3>Places on the land</h3>
    <p>Neither the map nor the trip planner is for navigation; routes and distances are approximate. Some places are sacred, on private land or closed. Before you travel, find out whether and under what rules you may visit, and respect the wishes of the people who live there. Check the weather, road conditions and your own safety yourself.</p>
    <h3>Liability</h3>
    <p>The app is provided as is. The operator does not guarantee that it will always be available or free of errors and, to the extent the law allows, is not liable for damage caused by relying on its content or by the app not working. Nor is the operator responsible for the content of other websites the app links to. This limit does not apply to damage caused intentionally or through gross negligence, to harm to a person’s health or other natural rights, or to any other right the law gives you that cannot be limited in advance.</p>
    <h3>Using the content</h3>
    <p>Map data, photographs, sound and fonts come under different licenses. Before you reuse anything, see ${go('licences', 'Copyright and licenses')}.</p>
    <h3>Changes and governing law</h3>
    <p>These terms may change. The version on this page, with the date at the top, always applies. They are governed by the law of the Czech Republic. If you are a consumer in another country, you also keep the protection your own law gives you.</p>
    <h3>Operator</h3>${contact()}`] },

  licences: { name: ['Autorská práva a licence', 'Copyright and licenses'], short: ['Čí jsou mapy, fotografie, zvuk a písma', 'Who made the maps, photographs, sound and fonts'], html: [() => `
    <p class="lead">Aplikace používá jen díla, která jsou volná nebo mají licenci dovolující další použití. U každé fotografie je v aplikaci napsaný autor a licence.</p>${credits()}
    <h3>Upravená díla</h3><p>Fotografie orla a lodi i nahrávky zvuků jsou upravené. Upravené verze mají stejnou licenci jako jejich předlohy, takže je smíš dál používat za stejných podmínek.</p>
    <h3>Vlajky a pečeti národů</h3><p>V osadách Irokézů, Šajenů a Arapahů vlaje dnešní vlajka národa. Vybrané jsou jen vlajky, které jsou podle dostupných zdrojů volné dílo a nemají úřední pečeť, a ušité jsou znovu pro tuto aplikaci. V době, kterou osady ukazují, tam nevlály. Neznamená to, že národ aplikaci schválil nebo s ní je spojený. Když si národ zobrazení nepřeje, vlajka se odstraní.</p><p>Ostatní vlajky a všechny pečeti v aplikaci nejsou: patří národům a bez jejich souhlasu nebo jasné licence je nepoužíváme. V profilu je na vlajku jen odkaz.</p>
    <h3>Co vzniklo pro tuto aplikaci</h3><p>Texty, kresby obydlí, ikony rozhraní, zjednodušené tvary území a program aplikace. Obrázky národů a obrázky příběhů Povstání Pueblanů a Pád Tenochtitlánu jsou záběry vlastních 3D osad, ve kterých jsou díla uvedená výše. Při tvorbě textů, obrázků i programu pomáhala umělá inteligence. Licence k dalšímu použití zatím udělená není.</p>
    <h3>Patří něco z toho tobě?</h3><p>Když najdeš dílo, které tu být nemá, nebo chybu v uvedení autora, postupuj podle stránky ${go('rights', 'Opravy, odstranění a autorská práva')}.</p>
    <p>${go('about', 'Úplný seznam zdrojů a všech fotografií')}</p>`, () => `
    <p class="lead">The app uses only works that are in the public domain or under a license that allows reuse. The author and license are shown with every photograph in the app.</p>${credits()}
    <h3>Modified works</h3><p>The photographs of the eagle and the ship and the sound recordings have been modified. The modified versions carry the same license as the originals, so you may reuse them under the same terms.</p>
    <h3>Flags and seals of the nations</h3><p>Today’s national flag flies in the Iroquois, Cheyenne and Arapaho settlements. Only flags that, according to the available sources, are in the public domain and carry no official seal were chosen, and they were sewn anew for this app. They did not fly there at the time the settlements show. Their use does not mean that the nation has endorsed the app or is connected with it. If a nation does not want its flag shown, it will be removed.</p><p>Other flags and all seals are not in the app: they belong to the nations, and we do not use them without consent or a clear license. A profile only links to the flag.</p>
    <h3>Made for this app</h3><p>The texts, drawings of dwellings, interface icons, simplified land shapes and the program itself. The pictures of the nations and of two stories, The Pueblo Revolt and The Fall of Tenochtitlan, are shots of our own 3D settlements, which contain the works listed above. Artificial intelligence helped to make the texts, the pictures and the program. No license for reusing them has been granted yet.</p>
    <h3>Is something here yours?</h3><p>If you find a work that should not be here, or a mistake in a credit, see ${go('rights', 'Corrections, removal and copyright')}.</p>
    <p>${go('about', 'Full list of sources and all photographs')}</p>`] },

  access: { name: ['Prohlášení o přístupnosti', 'Accessibility statement'], short: ['Pro koho je aplikace použitelná a co zatím nejde', 'Who can use the app, and what does not work yet'], html: [() => `
    <p class="lead">Aplikaci má být možné používat bez myši, se zvětšeným písmem i se čtečkou obrazovky. Cílem jsou pravidla WCAG 2.2, úroveň AA.</p>
    <h3>Co funguje</h3>
    <ul><li>Všechny národy, příběhy, místa a nastavení jdou otevřít klávesnicí. Zvolené tlačítko má viditelný rámeček.</li>
    <li>Každý národ najdeš také v seznamu a ve vyhledávání, mapa k tomu není potřeba.</li>
    <li>Tlačítka mají názvy pro čtečky obrazovky a obrázky popis.</li>
    <li>Když máš v zařízení zapnuté „Omezit pohyb“, přelety mapy a přechody se zkrátí nebo vynechají. Přelet orla v úvodu jde přeskočit klepnutím a vypnout v Nastavení.</li>
    <li>Zvuky jdou vypnout a žádná informace není jen ve zvuku. Nic v aplikaci rychle nebliká.</li></ul>
    <h3>Co zatím nejde</h3>
    <ul><li>Mapa a osady jsou obraz. Čtečka obrazovky přečte jejich název a popis, ale ne každou podrobnost. Stejné údaje jsou slovy v profilu národa.</li>
    <li>Tvary území jdou z klávesnice procházet jen posouváním mapy a přes seznam národů.</li>
    <li>Kontrolu udělal provozovatel sám pomocí automatických nástrojů a ručních zkoušek. Nezávislá organizace aplikaci neposuzovala.</li></ul>
    <h3>Něco ti nejde použít?</h3><p>Napiš, co se ti nedaří, na jakém zařízení a s jakou pomůckou.</p>${contact()}`, () => `
    <p class="lead">You should be able to use the app without a mouse, with larger text and with a screen reader. The goal is WCAG 2.2, level AA.</p>
    <h3>What works</h3>
    <ul><li>Every nation, story, place and setting can be opened with a keyboard. The selected button has a visible outline.</li>
    <li>Every nation is also in the list and in search, so you do not need the map to find it.</li>
    <li>Buttons have names for screen readers and pictures have descriptions.</li>
    <li>If “Reduce Motion” is on in your device, map flights and transitions are shortened or skipped. You can tap to skip the eagle’s flight in the intro and turn it off in Settings.</li>
    <li>Sounds can be turned off, and no information is given by sound alone. Nothing in the app flashes rapidly.</li></ul>
    <h3>What does not work yet</h3>
    <ul><li>The map and the settlements are images. A screen reader reads their name and description, but not every detail. The same facts are given in words in the nation’s profile.</li>
    <li>From the keyboard, the shapes of the lands can be explored only by moving the map and through the list of nations.</li>
    <li>The operator checked the app with automated tools and by hand. No independent organization has reviewed it.</li></ul>
    <h3>Is something not working for you?</h3><p>Please say what does not work, on what device and with which assistive technology.</p>${contact()}`] },

  rights: { name: ['Opravy, odstranění a autorská práva', 'Corrections, removal and copyright'], short: ['Jak požádat o změnu a co se stane potom', 'How to ask for a change, and what happens next'], html: [() => `
    <p class="lead">O opravu nebo odstranění může požádat národ, jeho úřad nebo kulturní středisko, autor díla i kdokoli jiný.</p>
    <h3>Kam psát</h3>${contact()}
    <h3>Žádost národa</h3>
    <p>Pokud mluvíš za národ, kterého se obsah týká, stačí napsat, co na stránce nemá být nebo jak to má být správně. Důvod uvádět nemusíš. Týká se to i jména národa, hranic na mapě, vlajky, posvátného místa, fotografie nebo podoby osady. Provozovatel se bude snažit spornou věc co nejdřív skrýt a podrobnosti řešit až potom.</p>
    <h3>Chyba v obsahu</h3>
    <p>Napiš, u kterého národa, místa nebo příběhu je, co je špatně, a pokud můžeš, přidej zdroj. Když se chyba potvrdí, opraví se. Když se prameny rozcházejí, bude to u údaje napsané.</p>
    <h3>Porušení autorských práv</h3>
    <p>Pokud je tu tvoje dílo bez svolení nebo se špatně uvedeným autorem, pošli prosím:</p>
    <ul><li>o jaké dílo jde, nejlépe s odkazem na originál,</li><li>kde v aplikaci je, třeba název obrazovky nebo snímek,</li><li>jestli jsi autor, nebo za něj jednáš,</li><li>jak ti odpovědět,</li><li>prohlášení, že uvedené údaje jsou pravdivé.</li></ul>
    <p>Provozovatel se bude snažit dílo po dobu ověřování skrýt. Když je žádost oprávněná, odstraní se natrvalo, nebo se opraví autor a licence, podle toho, co si přeješ.</p>
    <h3>Co se bude dít s tvou zprávou</h3>
    <p>Tvoje jméno a adresa se použijí jen k vyřízení žádosti a nikde se nezveřejní.</p>`, () => `
    <p class="lead">A nation, its government or cultural center, the author of a work or anyone else can ask for a correction or removal.</p>
    <h3>Where to write</h3>${contact()}
    <h3>Requests from a nation</h3>
    <p>If you speak for a nation the content is about, just say what should not be there or how it should read. You do not need to give a reason. This covers the nation’s name, the boundaries on the map, a flag, a sacred place, a photograph or the look of a settlement. The operator will try to hide the item in question as soon as possible and work out the details after that.</p>
    <h3>Mistakes in the content</h3>
    <p>Please say which nation, place or story it concerns, what is wrong and, if you can, add a source. If the mistake is confirmed, it will be corrected. If sources disagree, the app will say so.</p>
    <h3>Copyright infringement</h3>
    <p>If your work is here without permission or credited wrongly, please send:</p>
    <ul><li>which work it is, ideally with a link to the original,</li><li>where it is in the app, such as the name of the screen or a screenshot,</li><li>whether you are the author or act on the author’s behalf,</li><li>how to reply to you,</li><li>a statement that the information you give is true.</li></ul>
    <p>The operator will try to hide the work while this is checked. If the request is justified, it will be removed for good, or the credit and license corrected, whichever you prefer.</p>
    <h3>What happens to your message</h3>
    <p>Your name and address will be used only to handle the request and will not be published.</p>`] },

  respect: { name: ['Prohlášení o respektu', 'Statement of respect'], short: ['Proč aplikace vznikla a jak nahlásit chybu', 'Why the app exists and how to report a mistake'], html: [() => `
    <p class="lead">Tahle aplikace vznikla z úcty k původním národům Severní Ameriky, k jejich dějinám, jazykům a zemi.</p>
    <h3>Národy žijí dnes</h3><p>Nejsou jen kapitolou v dějepisu. Mají své vlády, školy, jazyky a umělce. Proto má každý profil část o dnešku a u většiny národů i odkaz na jejich vlastní stránky nebo kulturní centrum.</p>
    <h3>Křivdy mají jméno</h3><p>Vysídlení, násilí a porušené smlouvy tu nepopisujeme zjemněle. Stejný prostor mají i odpor, návraty a to, co národy dokázaly.</p>
    <h3>Jména</h3><p>Česká jména národů jsou zavedená, ale některá vznikla jako cizí přezdívky. U každého národa je proto i jeho vlastní jméno a v nastavení mapy jde zapnout pro celou mapu.</p>
    <h3>Co záměrně neukazujeme</h3><p>Obřadní předměty, masky, kačiny, pískové malby a lidské ostatky. Také pečeti a vlajky, ke kterým nemáme jasné právo, protože patří národům. Posvátná místa na mapě jsou jen ta, která jsou veřejně známá.</p>
    <h3>Chyba nebo nevhodný obsah</h3><p>Nejvíc platí slovo lidí, kterých se obsah týká. Jak požádat o opravu nebo odstranění, je na stránce ${go('rights', 'Opravy, odstranění a autorská práva')}.</p>`, () => `
    <p class="lead">This app was made out of respect for the Indigenous nations of North America, their history, languages and land.</p>
    <h3>The nations are here today</h3><p>They are not just a chapter in a history book. They have governments, schools, languages and artists. That is why every profile has a section on the present and, for most nations, a link to their own website or cultural center.</p>
    <h3>Injustice has a name</h3><p>Removal, violence and broken treaties are not softened here. Resistance, returns and what the nations achieved have the same space.</p>
    <h3>Names</h3><p>The common names of nations are established, but some began as nicknames given by outsiders. Every nation’s own name is shown too, and you can turn own names on for the whole map in the map settings.</p>
    <h3>What we choose not to show</h3><p>Ceremonial objects, masks, katsina figures, sand paintings and human remains. Seals, and flags we have no clear right to use, are left out as well, because they belong to the nations. The sacred places on the map are only those that are publicly known.</p>
    <h3>A mistake or unsuitable content</h3><p>The word of the people the content is about counts most. How to ask for a correction or removal is on the page ${go('rights', 'Corrections, removal and copyright')}.</p>`] },
};
export const DOCS = Object.keys(DOC);

const table = () => `<dl class="keys">${KEYS.map(([k, n, why]) => `<div><dt>${esc(L(n))}</dt><dd>${esc(L(why))}<code>${k.map((x) => 'nl2:' + x).join(', ')}</code></dd></div>`).join('')}</dl>`;
const eraser = () => { const n = mine().length, d = kept(); return `<div class="eraser"><p>${esc((n ? t('wipeN', n) : d ? '' : t('wipeNone')) + (d ? ' ' + t('wipeOff') : ''))}</p><button type="button" class="btn danger" data-act="wipe"${n || d ? '' : ' disabled'}><span>${esc(t('wipeBtn'))}</span></button></div>`; };

const CC = { by2: ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'], by3: ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'], by4: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'], sa4: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'], sa3: ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'], cc0: ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'], bsd: ['BSD-3-Clause', 'https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt'], ofl: ['SIL OFL 1.1', 'https://openfontlicense.org'], ogl: ['Open Government Licence – Canada', 'https://open.canada.ca/en/open-government-licence-canada'] };
const PD = ['volné dílo', 'public domain'];
/* [co], autor, licence, zdroj, [poznámka] */
const CREDITS = [
  [['Osady', 'Settlement reconstructions'], [
    [['3D zobrazení', '3D rendering'], 'Three.js Authors r160', ['MIT', 'MIT'], 'https://github.com/mrdoob/three.js/tree/r160'],
    [['Obloha a sluneční světlo (skutečné fotografie z jiných míst světa)', 'Sky and sunlight (real photographs from other parts of the world)'], 'Greg Zaal, Dimitrios Savva, Jarod Guest, Andreas Mischok, Sergej Majboroda, Poly Haven', 'cc0', 'https://polyhaven.com/hdris', ['retušováno', 'retouched']],
    [['Ranní a večerní obloha (skutečné fotografie: The Sky Is On Fire, Kiara 1 Dawn, Umhlanga Sunrise)', 'Morning and evening skies (real photographs: The Sky Is On Fire, Kiara 1 Dawn, Umhlanga Sunrise)'], 'Greg Zaal, Poly Haven', 'cc0', 'https://polyhaven.com/hdris/skies', ['retušováno', 'retouched']],
    [['Mléčná dráha: Deep Star Maps 2020', 'Milky Way: Deep Star Maps 2020'], ['NASA/Goddard Space Flight Center Scientific Visualization Studio; mapa z družice Gaia: ESA/Gaia/DPAC', 'NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia satellite map: ESA/Gaia/DPAC'], PD, 'https://svs.gsfc.nasa.gov/4851', ['tlumeno, upraveno', 'toned down, adapted']],
    [['Měsíc: CGI Moon Kit', 'Moon: CGI Moon Kit'], ['NASA/Goddard Space Flight Center Scientific Visualization Studio; mapa povrchu a výšek ze sondy LRO', 'NASA/Goddard Space Flight Center Scientific Visualization Studio; surface and elevation maps from LRO'], PD, 'https://svs.gsfc.nasa.gov/4720', ['nasvíceno ze strany', 'lit from the side']],
    [['Polohy, jasnosti a barvy hvězd', 'Star positions, brightness and colors'], ['katalog Hipparcos, ESA, v úpravě d3-celestial, Olaf Frohn', 'Hipparcos catalog, ESA, as prepared for d3-celestial, Olaf Frohn'], ['BSD-3-Clause', 'BSD-3-Clause'], 'https://github.com/ofrohn/d3-celestial'],
    [['Hory na obzoru: tvary v USA', 'Mountains on the horizon: shapes in the USA'], 'U.S. Geological Survey, 3D Elevation Program', PD, 'https://www.usgs.gov/3d-elevation-program', ['skutečné tvary a výšky; drobné skály, stromy a světlo doplněné', 'real shapes and heights; small rocks, trees and light added']],
    [['Hory na obzoru: tvary v Kanadě a Mexiku', 'Mountains on the horizon: shapes in Canada and Mexico'], 'produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved', ['bezplatná licence Copernicus', 'free Copernicus license'], 'https://registry.opendata.aws/copernicus-dem/', ['skutečné tvary a výšky; drobné skály, stromy a světlo doplněné. Organizace pověřené programem Copernicus nenesou žádnou odpovědnost za jakékoli použití dat Copernicus WorldDEM-30', 'real shapes and heights; small rocks, trees and light added. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30']],
    [['Hory na obzoru: barvy z družice', 'Mountains on the horizon: colors from satellite images'], ['Obsahuje upravená data Copernicus Sentinel 2020–2023', 'Contains modified Copernicus Sentinel data 2020–2023'], ['volná data, podmínky v odkazu', 'open data, terms in the link'], 'https://registry.opendata.aws/sentinel-2-l2a-cogs/', ['upraveno', 'adapted']],
    [['Skeny stromů, keřů a kamenů', 'Scans of trees, shrubs and rocks'], 'Rob Tuytel, Rico Cilliers, James Ray Cock, Jenelle van Heerden, Kless Gyzen, Poly Haven', 'cc0', 'https://polyhaven.com/models', ['upraveno', 'adapted']],
    [['Povrchy země, dřeva, kamene a usně (fotografie a skeny)', 'Ground, wood, stone and leather surfaces (photographs and scans)'], 'Rob Tuytel, Dario Barresi, Dimitrios Savva, Amal Kumar, Charlotte Baglioni, Rico Cilliers, Poly Haven', 'cc0', 'https://polyhaven.com/textures', ['upraveno', 'adapted']],
    [['Model jelena (jelenci, wapiti, karibu a vidloroh)', 'Deer model (deer, elk, caribou and pronghorn)'], 'Elroy (DayWith), Sketchfab', 'by4', 'https://sketchfab.com/3d-models/e1ea4cd3a1a444e6914a858cd09aad75', ['upraveno', 'adapted']],
    [['Model medvěda', 'Bear model'], 'teruaoi, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/25b224e549c644e58bc6cf93ac1a894a', ['upraveno', 'adapted']],
    [['Model vlka (vlk a kojot)', 'Wolf model (wolf and coyote)'], 'Slavonics Bendeguz, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/a330f31c57134b8fb59c93a033b6268f', ['upraveno', 'adapted']],
    [['Model krávy (přetvořený na bizona)', 'Cow model (reshaped into the bison)'], '@fkpresenza, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/4fe5e63b33074b9892285f452820307a', ['upraveno', 'adapted']],
    [['Model orla (všichni letící ptáci)', 'Eagle model (all birds in flight)'], 'Filip, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/9f25e7c83840435396225970ba47b75e', ['upraveno', 'adapted']],
    [['Model aligátora', 'Alligator model'], 'Jeremy E. Grayson, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/9da4203cf820465eb9499df27b84c027', ['upraveno', 'adapted']],
    [['Model krocana', 'Turkey model'], 'aellis43, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/f1c8f97e85c84d288a1b663ce2b9bdcb', ['upraveno', 'adapted']],
    [['Sken ptáka: berneška velká', 'Canada goose scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/50f4ace96846465f85f2e9a9f5c84453', ['upraveno', 'adapted']],
    [['Sken ptáka: polák americký', 'Redhead duck scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/14f196c232d14b4d819c9377463169ff', ['upraveno', 'adapted']],
    [['Sken ptáka: racek', 'Herring gull scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/cb1b6006dbb64f5ba321abf27e0f97f9', ['upraveno', 'adapted']],
    [['Sken ptáka: tetřívek', 'Sage-grouse scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/de11e621287842619196e18ea0a155f8', ['upraveno', 'adapted']],
    [['Sken ptáka: labuť', 'Tundra swan scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/648649dd1f6045b09e00153a06cf8826', ['upraveno', 'adapted']],
    [['Sken ptáka: vrána', 'American crow scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/56e3d41fcab24b6699abf536419b7c47', ['upraveno', 'adapted']],
    [['Sken ptáka: sovice sněžní', 'Snowy owl scan'], 'Carnegie Museum of Natural History, Sketchfab', 'by4', 'https://sketchfab.com/3d-models/e63aacf6b63a41f6bf9b302aad460835', ['upraveno', 'adapted']],
    [['Obydlí zvenku i zevnitř, květiny, část rostlin, tráva, voda, vítr, oheň a kouř (vypočítané hoření), parohy, rohy, srst a pohyb zvířat', 'Dwellings outside and inside, flowers, some of the plants, grass, water, wind, fire and smoke (computed combustion), and the animals’ antlers, horns, fur and movement'], 'Homelands', ['vlastní tvorba', 'original work'], 'https://github.com/sladkymartin2005/Native-land'],
    [['Dnešní vlajka Irokézské konfederace (Hiawathův pás)', 'Today’s flag of the Haudenosaunee (Iroquois) Confederacy (Hiawatha Belt)'], ['starý vzor pásu, vlajka 20. století', 'an old belt pattern, 20th-century flag'], PD, 'https://www.crwflags.com/fotw/flags/xa-iroqu.html', ['znovu ušito kódem', 'sewn anew in code']],
    [['Dnešní vlajka Severních Šajenů (Jitřenka, 1964)', 'Today’s Northern Cheyenne flag (Morning Star, 1964)'], 'Northern Cheyenne Tribe', PD, 'https://www.crwflags.com/fotw/flags/xa-noche.html', ['znovu ušito kódem', 'sewn anew in code']],
    [['Dnešní vlajka Arapahů (1956)', 'Today’s Arapaho flag (1956)'], 'Northern Arapaho Tribe', PD, 'https://www.crwflags.com/fotw/flags/xa-arpho.html', ['znovu ušito kódem', 'sewn anew in code']],
    [['Tábor a týpí Lakotů', 'Lakota camp and tipis'], 'Aktá Lakota Museum', ['podklad', 'reference'], 'https://aktalakota.stjo.org/lakota-tipi/'],
    [['Pohled dovnitř: týpí', 'View inside: tipi'], 'The Canadian Encyclopedia; Encyclopedia of the Great Plains', ['podklad', 'reference'], 'https://www.thecanadianencyclopedia.ca/article/tipi'],
    [['Pohled dovnitř: dlouhý dům', 'View inside: longhouse'], 'New York State Museum', ['podklad', 'reference'], 'https://exhibitions.nysm.nysed.gov/iroquoisvillage/constructiontwo.html'],
    [['Pohled dovnitř: iglú', 'View inside: igloo'], 'The Canadian Encyclopedia', ['podklad', 'reference'], 'https://thecanadianencyclopedia.ca/en/article/igloo'],
    [['Pohled dovnitř: hogan', 'View inside: hogan'], 'National Park Service', ['podklad', 'reference'], 'https://www.nps.gov/parkhistory/online_books/berkeley/luomala/luomala13.htm'],
    [['Pohled dovnitř: hliněný dům', 'View inside: earth lodge'], 'National Park Service; Encyclopedia of the Great Plains', ['podklad', 'reference'], 'https://www.nps.gov/knri/learn/historyculture/earthlodge.htm'],
    [['Pohled dovnitř: vigvam', 'View inside: wigwam'], 'University of Minnesota, Ojibwe People’s Dictionary; NativeTech', ['podklad', 'reference'], 'https://ojibwe.lib.umn.edu/collection/carrie-a-lyford-explaining-the-different-types-of-dwellings'],
    [['Pohled dovnitř: prkenný dům', 'View inside: plank house'], 'The Oregon Encyclopedia; Portland State University', ['podklad', 'reference'], 'https://oregonencyclopedia.org/articles/chinookan_plank_houses'],
    [['Pohled dovnitř: pueblo', 'View inside: pueblo'], 'Smithsonian Institution; National Park Service', ['podklad', 'reference'], 'https://folklife-media.si.edu/docs/festival/program-book-articles/FESTBK1981_08.pdf'],
    [['Popisky v osadách: domy z rákosu', 'Labels in settlements: tule houses'], 'National Park Service, Nez Perce National Historical Park', ['podklad', 'reference'], 'https://www.nps.gov/nepe/learn/nature/freshwaterplants.htm'],
    [['Popisky v osadách: prkenné domy', 'Labels in settlements: plank houses'], 'The Canadian Encyclopedia', ['podklad', 'reference'], 'https://www.thecanadianencyclopedia.ca/en/article/plank-house'],
    [['Popisky v osadách: dlabané čluny', 'Labels in settlements: dugout canoes'], 'The Canadian Encyclopedia', ['podklad', 'reference'], 'https://www.thecanadianencyclopedia.ca/en/article/dugout-canoe'],
    [['Popisky v osadách: tomol', 'Labels in settlements: tomol'], 'Santa Barbara Maritime Museum', ['podklad', 'reference'], 'https://sbmm.org/chumash-tomol-plank-canoe/'],
    [['Popisky v osadách: yihakan', 'Labels in settlements: yihakan'], 'Encyclopedia Virginia', ['podklad', 'reference'], 'https://encyclopediavirginia.org/entries/houses-in-early-virginia-indian-society/'],
    [['Popisky v osadách: ptáci', 'Labels in settlements: birds'], 'Cornell Lab of Ornithology, All About Birds', ['podklad', 'reference'], 'https://www.allaboutbirds.org'],
    [['Polární záře v noci', 'Northern lights at night'], 'The Canadian Encyclopedia', ['podklad', 'reference'], 'https://www.thecanadianencyclopedia.ca/en/article/northern-lights'],
    [['Porost v údolí Little Bighornu', 'Vegetation of the Little Bighorn Valley'], 'National Park Service', ['podklad', 'reference'], 'https://irma.nps.gov/DataStore/FileSource/Get/2190511?filename=1+libirpt.pdf'],
  ]],
  [['Mapa', 'Map'], [
    [['Pevnina, jezera, řeky, hranice', 'Land, lakes, rivers, borders'], 'Natural Earth', PD, 'https://www.naturalearthdata.com'],
    [['Podrobné řeky, jezera a pobřeží zblízka', 'Detailed rivers, lakes and coasts up close'], ['TDX-Hydro © National Geospatial-Intelligence Agency; GEOGLOWS v2', 'TDX-Hydro © National Geospatial-Intelligence Agency; GEOGLOWS v2'], 'sa4', 'https://geoglows.org', ['průtoky a jména řek: GEOGLOWS v2 (CC BY 4.0) a Natural Earth; výběr, zjednodušeno; výsledná data řek mají stejnou licenci jako originál', 'river flow and names: GEOGLOWS v2 (CC BY 4.0) and Natural Earth; selected and simplified; the resulting river data carries the same license as the original']],
    [['Lesy, louky, voda, sníh a skály zblízka a při letu orla', 'Forests, grassland, water, snow and rock up close and in the eagle flight'], ['© ESA WorldCover project 2021 / obsahuje upravená data Copernicus Sentinel (2021) zpracovaná konsorciem ESA WorldCover', '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium'], 'by4', 'https://esa-worldcover.org', ['zmenšeno, města a pole vynechané', 'downscaled, towns and fields left out']],
    [['Barvy krajiny při letu orla', 'Land colors in the eagle flight'], ['obsahuje upravená data Copernicus Sentinel (2020) zpracovaná službou Sentinel Hub', 'Contains modified Copernicus Sentinel data (2020) processed by Sentinel Hub'], 'by4', 'https://registry.opendata.aws/sentinel-s2-l2a-mosaic-120/', ['družice Sentinel-2, krok 120 m; města, pole a sníh nahrazené barvou okolní krajiny; severně od 72. rovnoběžky odhad podle druhu povrchu', 'Sentinel-2 satellites, 120 m resolution; towns, fields and snow replaced with the color of the surrounding land; north of 72° N estimated from land cover']],
    [['Stromy, skály, louky a sníh při letu orla (skeny skutečných stromů a letecké skeny povrchů)', 'Trees, rock, meadows and snow in the eagle flight (scans of real trees and aerial surface scans)'], 'Rob Tuytel, Amal Kumar, Rico Cilliers, James Ray Cock, Jenelle van Heerden, Poly Haven', 'cc0', 'https://polyhaven.com', ['předem vykresleno pod stejným sluncem, barvu místa určuje družice', 'pre-rendered under the same sun; the local color comes from the satellite']],
    [['Barvy lesů, prérií a pouští na mapě', 'Colors of forests, prairies and deserts on the map'], 'Blue Marble Next Generation, NASA Earth Observatory (Reto Stöckli)', PD, 'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/', ['družicový snímek z července 2004, barvy upravené podle výšky', 'satellite image from July 2004, colors adjusted by elevation']],
    [['Města a obce', 'Cities and towns'], 'GeoNames', 'by4', 'https://www.geonames.org', ['výběr', 'selection']],
    [['Výšky a hloubky pro reliéf a vrstevnice', 'Elevation for the relief and contour lines'], 'Tilezen Joerd, Mapzen Terrain Tiles', ['volná data', 'open data'], 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md', ['3DEP, GMTED2010 a SRTM: U.S. Geological Survey; ETOPO1: NOAA; Mexiko: INEGI, Continental relief, 2016; Kanada: obsahuje informace licencované pod Open Government Licence – Canada; Grónsko a Arktida: ArcticDEM, snímky DigitalGlobe, granty NSF 1043681, 1559691 a 1542736', '3DEP, GMTED2010 and SRTM: U.S. Geological Survey; ETOPO1: NOAA; Mexico: INEGI, Continental relief, 2016; Canada: contains information licensed under the Open Government Licence – Canada; Greenland and the Arctic: ArcticDEM, DigitalGlobe imagery, NSF awards 1043681, 1559691 and 1542736']],
    [['Rezervace v USA', 'Reservations in the USA'], 'U.S. Census Bureau', PD, 'https://www.census.gov/geographies/mapping-files.html', ['zjednodušeno', 'simplified']],
    [['Rezervy a území z dohod v Kanadě', 'Reserves and treaty lands in Canada'], 'Natural Resources Canada', 'ogl', 'https://open.canada.ca/data/en/dataset/522b07b9-78e2-4819-b736-ad9208eb1067', ['obsahuje informace licencované pod Open Government Licence – Canada', 'contains information licensed under the Open Government Licence – Canada']],
    [['Mapová knihovna', 'Map library'], 'MapLibre GL JS', 'bsd', 'https://maplibre.org'],
  ]],
  [['Obrázky', 'Images'], [
    [['Fotka hor v úvodu', 'Mountains in the intro'], 'Patrick Bösiger', 'cc0', 'https://commons.wikimedia.org/wiki/File:Smith_Rock_State_Park_view.jpg', ['oříznuto, obloha vyhlazená a na telefonu doplněná', 'cropped, sky smoothed and extended on phones']],
    [['Letící orel', 'Flying eagle'], 'Casey Helton', 'sa4', 'https://commons.wikimedia.org/wiki/File:Bald_eagle_-_Cannon_Beach,_Oregon,_5-2026_3.jpg', ['upraveno na pohled shora', 'reworked into a view from above']],
    [['Sedící orel na konci příběhu', 'Perched eagle at the end of a story'], 'USFWS Pacific Southwest Region', PD, 'https://commons.wikimedia.org/wiki/File:Bald_eagle_in_tree_(49558277623).jpg', ['vyříznuto', 'cut out']],
    [['Znak orla, ikona aplikace a orel na kompasu', 'Eagle mark, app icon and the eagle on the compass'], 'Andy Wilson, PhyloPic', 'cc0', 'https://www.phylopic.org', ['silueta přebarvená a doplněná', 'silhouette recolored and extended']],
    [['Siluety zvířat', 'Animal silhouettes'], 'PhyloPic', ['volná díla a CC0, autor u každého zvířete', 'public domain and CC0, author shown with each animal'], 'https://www.phylopic.org'],
    [['Plachetnice v příběhu o Kolumbovi', 'Ship in the Columbus story'], 'Xrzt', 'sa4', 'https://commons.wikimedia.org/wiki/File:Santa_Maria_replica_ship.jpg', ['upraveno', 'modified']],
    [['Fotografie u příběhů', 'Story photographs'], ['pozorovatelé z iNaturalist, jména jsou u každé fotky', 'iNaturalist observers, named with each photo'], ['jen CC0', 'CC0 only'], 'https://www.inaturalist.org', ['oříznuto, barvy sjednocené', 'cropped, colors matched']],
    [['Fotografie 11 krajin', 'Photographs of the 11 landscapes'], ['National Park Service, U.S. Fish and Wildlife Service, USDA Forest Service, Bureau of Land Management, Národní archiv USA a jednotliví autoři', 'National Park Service, U.S. Fish and Wildlife Service, USDA Forest Service, Bureau of Land Management, U.S. National Archives and individual authors'], ['jen volná díla a CC0, autor u každé fotky', 'public domain and CC0 only, author shown with each photo'], 'https://commons.wikimedia.org', ['oříznuto, barvy sjednocené', 'cropped, colors matched']],
    [['Díla v galeriích národů', 'Works in the nations’ galleries'], ['Metropolitan Museum of Art, Cleveland Museum of Art, Art Institute of Chicago, Minneapolis Institute of Art, Wikimedia Commons', 'Metropolitan Museum of Art, Cleveland Museum of Art, Art Institute of Chicago, Minneapolis Institute of Art, Wikimedia Commons'], ['volná díla, CC0, CC BY a CC BY-SA, autor u každého snímku', 'public domain, CC0, CC BY and CC BY-SA, author shown with each image'], null, ['zmenšeno', 'reduced in size']],
  ]],
  [['Zvuky osad', 'Sounds of the settlements'], [
    [['Vítr v borovém lese', 'Wind in a pine forest'], 'W.carter, Wikimedia Commons', 'sa4', 'https://commons.wikimedia.org/wiki/File:Wind_in_Swedish_pine_forest_at_25_mps.ogg', ['upraveno', 'modified']],
    [['Táborák', 'Campfire'], 'Glaneur de sons, Wikimedia Commons', 'by3', 'https://commons.wikimedia.org/wiki/File:Campfire_sound_ambience.ogg', ['upraveno', 'modified']],
    [['Orel skalní', 'Golden eagle'], 'Lawrence Shove, The British Library Board', 'sa4', 'https://commons.wikimedia.org/wiki/File:Golden_Eagle_(Aquila_chrysaetos)_(W1CDR0001387_BD6).ogg', ['upraveno', 'modified']],
    [['Výr virginský', 'Great horned owl'], 'Jonathon Jongsma, xeno-canto XC428421', 'sa4', 'https://commons.wikimedia.org/wiki/File:Bubo_virginianus_-_Great_Horned_Owl_XC428421.mp3', ['upraveno', 'modified']],
    [['Vlhovec západní', 'Western meadowlark'], 'Jonathon Jongsma, xeno-canto XC254455', 'sa4', 'https://commons.wikimedia.org/wiki/File:Sturnella_neglecta_-_Western_Meadowlark_XC254455.mp3', ['upraveno', 'modified']],
    [['Strnadec bělohrdlý', 'White-throated sparrow'], 'Jonathon Jongsma, xeno-canto XC139570', 'sa3', 'https://commons.wikimedia.org/wiki/File:Zonotrichia_albicollis_-_White-throated_Sparrow_XC139570.ogg', ['upraveno', 'modified']],
    [['Hrdlička karolinská', 'Mourning dove'], 'Jonathon Jongsma, xeno-canto XC128006', 'sa3', 'https://commons.wikimedia.org/wiki/File:Zenaida_macroura_-_Mourning_Dove_XC128006.ogg', ['upraveno', 'modified']],
    [['Holub Leptotila verreauxi', 'White-tipped dove'], 'Edgardo O. Díaz, xeno-canto XC315211', 'sa4', 'https://commons.wikimedia.org/wiki/File:Leptotila_verreauxi_-_White-tipped_Dove_XC315211.mp3', ['upraveno', 'modified']],
    [['Kardinál červený', 'Northern cardinal'], 'Jonathon Jongsma, xeno-canto XC71726', 'sa3', 'https://commons.wikimedia.org/wiki/File:Cardinalis_cardinalis_cardinalis_-_Northern_Cardinal_-_XC71726.ogg', ['upraveno', 'modified']],
    [['Sýkora černohlavá', 'Black-capped chickadee'], 'ngoomie, Wikimedia Commons', 'cc0', 'https://commons.wikimedia.org/wiki/File:Black-capped_Chickadee_201947598.wav', ['upraveno', 'modified']],
    [['Krkavec, bernešky, orel bělohlavý, jeřábi, potáplice, drozd stěhovavý, vlhovec červenokřídlý, straka a kulík', 'Raven, geese, bald eagle, cranes, loon, robin, red-winged blackbird, magpie and killdeer'], ['National Park Service a MSU Acoustic Atlas, zvuky z Yellowstonu: Jennifer Jerrett, David Restivo, Shan Burson, Peter Comley', 'National Park Service and MSU Acoustic Atlas, Yellowstone sound library: Jennifer Jerrett, David Restivo, Shan Burson, Peter Comley'], PD, 'https://commons.wikimedia.org/wiki/File:Yellowstone_sound_library_-_Common_Raven_-_001.mp3', ['upraveno', 'modified']],
    [['Bizon a drozd poustevník', 'Bison and hermit thrush'], 'National Park Service', PD, 'https://commons.wikimedia.org/wiki/File:Bison.ogg', ['upraveno', 'modified']],
    [['Vlk, wapiti, potáplice a labutě', 'Wolf, elk, loons and swans'], 'U.S. Fish and Wildlife Service', PD, 'https://commons.wikimedia.org/wiki/File:Wolf_howls.ogg', ['upraveno', 'modified']],
    [['Potok a vlny na jezeře', 'Stream and lake waves'], 'Dsw4, Wikimedia Commons', PD, 'https://commons.wikimedia.org/wiki/File:Forest_lawn_creek.ogg', ['upraveno', 'modified']],
    [['Mořský příboj', 'Sea surf'], 'earthcalling, PDSounds', PD, 'https://commons.wikimedia.org/wiki/File:On_a_pebble_beach.ogg', ['upraveno', 'modified']],
    [['Cvrčci v noci', 'Crickets at night'], 'hc, PDSounds', PD, 'https://commons.wikimedia.org/wiki/File:Country_night_noise.ogg', ['upraveno', 'modified']],
    [['Vrána, racek a krocan', 'Crow, gull and turkey'], 'G McGrane; avphillips; bod', PD, 'https://commons.wikimedia.org/wiki/File:American_Crow.ogg', ['upraveno', 'modified']],
  ]],
  [['Zvuk úvodu a písma', 'Intro sound and fonts'], [
    [['Hlas káně rudoocasé v úvodu a v osadách', 'Red-tailed hawk’s call in the intro and the settlements'], 'Jonathon Jongsma, xeno-canto XC71575', 'sa3', 'https://xeno-canto.org/71575', ['upraveno', 'modified']],
    [['Písmo nadpisů Grenze', 'Heading typeface Grenze'], 'Omnibus-Type', 'ofl', 'https://github.com/Omnibus-Type/Grenze'],
    [['Písmo textu BC Sans', 'Text typeface BC Sans'], 'Province of British Columbia', 'ofl', 'https://www2.gov.bc.ca/gov/content/governments/services-for-government/policies-procedures/bc-visual-identity/bc-sans'],
  ]],
];
const lic = (l) => (typeof l === 'string' ? a(CC[l][1], esc(CC[l][0])) : esc(L(l)));
const credits = () => CREDITS.map(([h, rows]) => `<h3>${esc(L(h))}</h3><ul class="cr">${rows.map(([n, who, l, url, note]) => `<li><b>${esc(L(n))}</b>${url ? a(url, esc(Array.isArray(who) ? L(who) : who)) : esc(Array.isArray(who) ? L(who) : who)}<span>${lic(l)}${note ? `, ${esc(L(note))}` : ''}</span></li>`).join('')}</ul>`).join('');

/* nenápadný řádek dole a seznam v nastavení */
export const legalLine = () => `<footer class="lf">${eagleMark()}<p>${[['privacy', 'lfPrivacy'], ['terms', 'lfTerms'], ['about', 'lfSources']].map(([id, k]) => `<button type="button" ${to(id)}>${esc(t(k))}</button>`).join('<i>·</i>')}</p></footer>`;
export const legalList = (skip) => `<div class="ll">${DOCS.filter((k) => k !== skip).map((k) => `<button type="button" data-go="legal" data-arg="${k}"><span><b>${esc(L(DOC[k].name))}</b><small>${esc(L(DOC[k].short))}</small></span>${icon('next')}</button>`).join('')}</div>`;

addView('legal', (id) => {
  const d = DOC[id] || DOC.privacy;
  return { title: L(d.name), hero: true, html: `<header class="xh lh"><h2 class="big">${esc(L(d.name))}</h2><p>${esc(L(VALID))}</p></header>
    <article class="body prose lt">${glue(L(d.html)())}</article><div class="body"><section class="sec"><h3>${esc(t('moreDocs'))}</h3>${legalList(DOC[id] ? id : 'privacy')}</section></div>${legalLine()}` };
});

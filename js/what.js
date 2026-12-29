/* „Co je to?“ v osadě: na co člověk klepnul a pár vět o tom.
   census() si při stavbě osady zapamatuje, kde která věc stojí a jaký má tvar, pick() najde, co leží pod prstem, about() k tomu vrátí jméno a text.
   Texty: domy podle profilů národů, zbytek podle zdrojů v „O datech a zdrojích“. Jen všední věci, nic obřadního. */
import { D, S, getJson } from 'nl/core';

const { sin, cos, min, max, hypot, floor, acos, atan, PI } = Math;

/* ---------- co kde stojí ---------- */
const N = 10, TINY = new Set(['pot', 'basket', 'wood', 'fire', 'rack', 'boat', 'flag', 'log']);
export function census(kit, tents) {
  const list = [], bags = () => [...Object.values(kit.bags), tents];
  return { list,
    /* rovný úsek hradby nebo zídky mezi dvěma body */
    line(k, [ax, az], [bx, bz], y, w, h, o) { const l = hypot(bx - ax, bz - az) / 2, t = Math.atan2(bx - ax, bz - az); list.push({ k, x: (ax + bx) / 2, z: (az + bz) / 2, c: cos(t), s: sin(t), y0: y - .3, y1: y + h, h: h + .3, r: l + w, L: Array.from({ length: N }, () => [-w / 2, w / 2, -l, l]), ...o }); },
    /* make() věc postaví; z přidaných bodů se spočítá její obrys po vrstvách */
    add(k, t, make, o = {}) {
      const from = new Map(bags().map((b) => [b, b.p.length])); make(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const each = (f) => { for (const b of bags()) for (let i = from.get(b) ?? 0; i < b.p.length; i += 3) f(b.p[i], b.p[i + 1], b.p[i + 2]); };
      each((x, y, z) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }); if (x1 < x0) return;
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, c = cos(t), s = sin(t), h = max(.05, y1 - y0), L = Array.from({ length: N }, () => [1e9, -1e9, 1e9, -1e9, 0]); let r = 0;
      each((X, y, Z) => { const dx = X - x, dz = Z - z, a = dx * c - dz * s, b = dx * s + dz * c, l = L[min(N - 1, floor((y - y0) / h * N))]; if (a < l[0]) l[0] = a; if (a > l[1]) l[1] = a; if (b < l[2]) l[2] = b; if (b > l[3]) l[3] = b; l[4]++; const q = hypot(dx, dz); if (q > r) r = q; });
      const full = L.map((l, i) => { const o = [...l]; for (let j = 1; o[4] < 8 && j < N; j++) for (const e of [L[i - j], L[i + j]]) if (e?.[4]) { o[0] = min(o[0], e[0]); o[1] = max(o[1], e[1]); o[2] = min(o[2], e[2]); o[3] = max(o[3], e[3]); o[4] += e[4]; } return o; });          // vrstva skoro bez bodů (tyče sušáku) převezme obrys sousedních
      list.push({ k, x, z, c, s, y0, y1, h, r, L: full, ...o });
    } };
}
const inside = (o, x, y, z, m) => { if (y < o.y0 - m || y > o.y1 + m) return false; const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > (o.r + m) ** 2) return false; const a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c, l = o.L[max(0, min(N - 1, floor((y - o.y0) / o.h * N)))]; return a > l[0] - m && a < l[1] + m && b > l[2] - m && b < l[3] + m; };

/* ---------- co je pod prstem: e = oko, d = směr, tol = šířka prstu v radiánech ---------- */
export function pick({ list, height, bank, life, kind }, e, d, tol) {
  const walk = (far, loose, end) => {                                      // jde po paprsku, dokud do něčeho nenarazí
    for (let r = .8; r < far; r += r < 40 ? .12 : .5) {
      const x = e.x + d.x * r, y = e.y + d.y * r, z = e.z + d.z * r, hits = list.filter((o) => !o.last && inside(o, x, y, z, TINY.has(o.k) ? tol * r : loose ? tol * r * (o.home ? .35 : 1) : 0));
      if (hits.length) { let o = hits[0]; for (const h of hits) if (h.r < o.r) o = h; if (o.k === 'shade' || o.open) for (let q = 0; q < 5; q += .15) { const i = list.find((h) => h !== o && !h.last && inside(h, x + d.x * q, y + d.y * q, z + d.z * q, .08)); if (i) { o = i; break; } } return { o, r, p: [x, y, z] }; }
      if (bank && y < .02 && bank(x, z) < -.1) return { water: true, r, p: [x, .05, z] }; if (y < height(x, z)) return end ? null : { r, p: [x, y, z] };
    } return null;
  };
  const near = walk(150, false), sees = (x, y, z) => { const l = hypot(x - e.x, y - e.y, z - e.z); for (let r = 1; r < l - 1.5; r += .5) { const X = e.x + (x - e.x) * r / l, Y = e.y + (y - e.y) * r / l, Z = e.z + (z - e.z) * r / l; if (Y < height(X, Z) || list.some((o) => !o.last && inside(o, X, Y, Z, 0))) return false; } return true; };
  let best = null, score = 1; const beast = (sp, at, s, ref) => { const [x, y, z] = at(), l = hypot(x - e.x, y - e.y, z - e.z), a = acos(min(1, ((x - e.x) * d.x + (y - e.y) * d.y + (z - e.z) * d.z) / l)) / (atan(s * .75 / l) + tol); if (a < score && sees(x, y + s * .3, z)) { score = a; best = { k: 'wild', sp, r: l, follow: () => { const q = at(); return ref() ? [q[0], q[1] + s * .75, q[2]] : null; } }; } };
  for (const g of life?.herds ?? []) for (const m of g.list) beast(g.sp, () => [m.x, height(m.x, m.z) + m.s * .55, m.z], m.s, () => true);
  for (const f of life?.flocks ?? []) for (const b of f.list) beast(f.sp, () => [b.pos.x, b.pos.y + b.s * .2, b.pos.z], b.s, () => !b.away || hypot(b.pos.x, b.pos.z) < 160);
  if (best && !(near?.o && near.r < best.r - 1.5)) return best;
  const hit = near?.o ? near : walk(150, true, true) ?? near; if (hit?.o) return { ...hit.o, at: hit.o.k === 'boat' ? [hit.o.x, hit.o.y0 + hit.o.h * .5, hit.o.z] : TINY.has(hit.o.k) ? [hit.o.x, hit.o.y1, hit.o.z] : hit.p };
  if (near?.water) return { k: 'water', kind, at: near.p };
  if (!near) { const o = list.find((o) => o.last); if (o) for (let r = 2; r < 90; r += .3) if (inside(o, e.x + d.x * r, e.y + d.y * r, e.z + d.z * r, 0)) return { ...o, at: [e.x + d.x * r, e.y + d.y * r, e.z + d.z * r] }; }
  return null;
}

/* ---------- jména a texty: [jméno česky, anglicky, text česky, anglicky] ---------- */
const HOME = {
  tipi: ['Týpí', 'Tipi', 'Kryt z bizoních kůží šily ženy a celé týpí dokázaly postavit za necelou hodinu. Dvě chlopně nahoře se natáčely podle větru, aby kouř odcházel ven.', 'Women sewed the cover from bison hides and could raise a whole tipi in under an hour. Two flaps at the top were turned to suit the wind so the smoke would draw out.'],
  hidetipi: ['Týpí', 'Tipi', 'Kužel z tyčí potažený kůžemi. S koňmi se snadno převážel, proto se hodil na cesty.', 'A cone of poles covered with hides. It was easy to haul with horses, so it suited travel.'],
  bark: ['Vigvam z březové kůry', 'Birch-bark wigwam', 'Kužel z tyčí pokrytý pásy březové kůry. Při stěhování se kůra srolovala a vzala do kánoe, tyče zůstaly na místě nebo se nařezaly nové.', 'A cone of poles covered with sheets of birch bark. When people moved, the bark was rolled up and taken in the canoe. The poles were left standing or new ones were cut.'],
  mound: ['Mohyla', 'Mound', 'Plochou mohylu lidé navršili z hlíny, kterou nosili v koších. Nahoře stávaly významné stavby.', 'People built the flat-topped mound from earth carried in baskets. Important buildings stood on top.'],
  alcove: ['Skalní převis', 'Rock alcove', 'Pískovcový převis chránil dům před deštěm a sněhem. V zimě pod něj dosáhlo nízké slunce, v létě dával stín.', 'The sandstone overhang sheltered the houses from rain and snow. Low winter sun reached under it, and in summer it gave shade.'],

  iroquois: ['Dlouhý dům', 'Longhouse', 'Kostru z kmínků kryla jilmová kůra. Bydlelo tu několik příbuzných rodin, obvykle spojených přes matku, a některé domy měřily přes šedesát metrů.', 'A frame of saplings covered with elm bark. Several related families lived here, usually linked through the mother, and some houses were more than 200 feet long.'],
  huron: ['Dlouhý dům', 'Longhouse', 'Kostru kryla cedrová kůra. Po deseti až patnácti letech se půda vyčerpala a celá vesnice se přestěhovala jinam.', 'The frame was covered with cedar bark. After ten to fifteen years the soil was worn out and the whole village moved to fresh land.'],
  powhatan: ['Yihakan', 'Yihakan', 'Kostra z ohnutých kmínků svázaných provazem, na ní rohože nebo kůra. V létě se rohože po stranách vyhrnuly, aby dovnitř mohl vzduch.', 'A frame of bent saplings tied with cord, covered with mats or bark. In summer the mats along the sides were rolled up to let the air in.'],
  osage: ['Dlouhý dům', 'Longhouse', 'Zaoblenou střechu z rohoží a kůry nesla kostra z ohnutých kmínků. Některé domy měřily až třicet metrů.', 'A frame of bent saplings carried the rounded roof of mats and bark. Some houses were up to a hundred feet long.'],
  wigwam: ['Vigvam', 'Wigwam', 'Kostra z ohnutých kmínků, na ní pásy kůry nebo rohože. Dům se dal postavit rychle a kryt se při stěhování sroloval a vzal s sebou.', 'A frame of bent saplings covered with sheets of bark or mats. It went up quickly, and the covering was rolled up and taken along when people moved.'],
  wampanoag: ['Wetu', 'Wetu', 'Kostra z cedrových kmínků. V létě ji kryly rohože, které propouštějí vzduch, v zimě kůra.', 'A frame of cedar poles. In summer it was covered with mats that let the air through, in winter with bark.'],
  daubhouse: ['Letní dům', 'Summer house', 'Stěny jsou z kůlů propletených rákosem nebo pruty a omazaných hlínou. Dovnitř mohl vzduch, takže se tu dalo bydlet i v horku.', 'The walls are posts woven with cane or branches and plastered with clay. Air could pass through, so it stayed livable in the heat.'],
  winterhouse: ['Zimní dům', 'Winter house', 'Kulatý dům se silnými hliněnými stěnami a malým vchodem. Stačil v něm malý oheň, aby bylo celou noc teplo.', 'A round house with thick clay walls and a low doorway. A small fire was enough to keep it warm all night.'],
  muscogee: ['Dům z proutí a hlíny', 'Wattle-and-daub house', 'Rodina mívala až čtyři domy kolem čtvercového dvora: na spaní, na vaření i na zásoby. Stěny jsou z kůlů propletených pruty a omazaných hlínou.', 'A family had up to four houses around a square yard, for sleeping, cooking and storage. The walls are posts woven with branches and plastered with clay.'],
  chickee: ['Chickee', 'Chickee', 'Dům bez stěn, kterým volně prochází vítr. Podlaha je zvednutá nad mokrou zemí a střechu kryjí palmové listy.', 'A house without walls, open to the breeze. The floor is raised above the wet ground and the roof is thatched with palm leaves.'],
  natchez: ['Čtvercový dům', 'Square house', 'Vysokou klenutou střechu tvoří tráva, hliněné stěny byly uvnitř ověšené rohožemi.', 'The tall arched roof is grass, and the clay walls were hung with mats inside.'],
  mississippian: ['Dům s doškovou střechou', 'Thatched house', 'Kůly stály v zemi těsně vedle sebe a stěny se omazaly hlínou. Strmá střecha z trávy odváděla déšť.', 'Posts stood close together in the ground and the walls were plastered with clay. The steep grass roof shed the rain.'],
  timucua: ['Kulatý dům', 'Round house', 'Malý dům s kostrou z kůlů a střechou z palmových listů. Domy stály kolem velkého radního domu.', 'A small house with a frame of poles and a roof of palm leaves. The houses stood around a great council house.'],
  chumash: ['Ap', 'Ap', 'Kostra z vrbových prutů s krytem z rákosu. Největší domy měřily přes patnáct metrů.', 'A frame of willow poles covered with reeds. The largest houses reached fifty feet across.'],
  pomo: ['Dům z rákosu', 'Tule house', 'U jezera se stavělo z rákosu tule: svazky se přivázaly na kostru z ohnutých prutů.', 'By the lake people built with tule reeds, tying the bundles to a frame of bent poles.'],
  slab: ['Dům z kůry', 'Bark house', 'Kužel z desek sekvojové kůry. Na pobřeží mezi sekvojemi se takhle stavělo běžně.', 'A cone of redwood bark slabs, the usual kind of house on the coast among the redwoods.'],
  caddo: ['Travnatý dům', 'Grass house', 'Dlouhé tyče se nahoře svázaly a pokryly vrstvami trávy. V jednom domě mohlo bydlet přes dvacet lidí.', 'Long poles were tied together at the top and covered with layers of grass. More than twenty people could live in one house.'],
  earthlodge: ['Hliněný dům', 'Earth lodge', 'Pod hlínou a drnem je silná dřevěná kostra na mohutných sloupech. Hlína držela v zimě teplo a v létě chlad.', 'Under the earth and sod is a strong timber frame on massive posts. The earth kept the house warm in winter and cool in summer.'],
  cree: ['Kuželový stan', 'Conical lodge', 'Tyče opřené o sebe a pokryté kůrou. Lesní Kríové stavěli takové obydlí na cestách mezi lovišti.', 'Poles leaned together and covered with bark. Woodland Cree set up lodges like this as they moved between hunting grounds.'],
  dene: ['Stan z kůží karibu', 'Caribou-hide tent', 'Kůže karibu na kostře z tyčí. Stan se převážel na saních tažených psy, protože se žilo podle tahu stád.', 'Caribou hides on a frame of poles. The tent was hauled by dog sled, because life followed the moving herds.'],
  innu: ['Stan', 'Tent', 'Kostru kryje březová kůra a kůže. Na podlahu se kladly čerstvé jedlové větve.', 'The frame is covered with birch bark and hides. The floor was spread with fresh fir boughs.'],
  gwichin: ['Zimní dům z kůží', 'Winter hide lodge', 'Kostra z ohnutých tyčí, na ní kůže karibu. Sníh nahrnutý kolem dokola držel uvnitř teplo.', 'A frame of bent poles covered with caribou hides. Snow banked around the edge kept the warmth in.'],
  beothuk: ['Mamateek', 'Mamateek', 'Dům z tyčí a březové kůry, na zimu zapuštěný do země a obložený mechem. Každý v něm měl na spaní svůj vyhloubený důlek.', 'A house of poles and birch bark, sunk into the ground for winter and lined with moss. Each person had a hollowed sleeping place.'],
  hogan: ['Hogan', 'Hogan', 'Dům z klád a hlíny s dveřmi na východ, k rannímu slunci. Navahové hogany stavějí dodnes.', 'A house of logs and earth with its door to the east, toward the morning sun. Navajo people still build hogans today.'],
  forked: ['Starší hogan', 'Older hogan', 'Nejstarší druh hoganu: tři rozvidlené kmeny zaklesnuté do sebe, obložené dřevem a hlínou.', 'The oldest kind of hogan: three forked logs locked together, covered with wood and earth.'],
  apache: ['Wickiup', 'Wickiup', 'Kostra z ohnutých větví pokrytá trávou. Dal se postavit za několik hodin a při odchodu se nechal na místě.', 'A frame of bent branches covered with grass. It could be built in a few hours and was left behind when people moved on.'],
  shoshone: ['Přístřešek z pelyňku a trávy', 'Brush shelter', 'V létě stačil jednoduchý přístřešek z větví a trávy. Stavěl se tam, kde zrovna dozrávala semena nebo kde byla zvěř.', 'In summer a simple shelter of brush and grass was enough. It was put up wherever seeds were ripening or game was near.'],
  ute: ['Wickiup z kmínků', 'Pole wickiup', 'Kužel z tenkých kmenů opřených o sebe. Zbytky takových staveb stojí v Coloradu dodnes.', 'A cone of thin trunks leaned together. Remains of such shelters still stand in Colorado.'],
  paiute: ['Dům z rákosu', 'Tule house', 'Svazky rákosu na kostře z prutů. Postavil se rychle a po sezóně se opustil.', 'Bundles of tule reeds on a frame of poles. It was put up quickly and left after the season.'],
  pueblo: ['Kamenný dům', 'Stone house', 'Domy stojí těsně u sebe a střecha jednoho slouží jako terasa druhému. Dovnitř se chodívalo po žebříku otvorem ve střeše.', 'The houses stand close together, the roof of one serving as a terrace for the next. People used to enter by ladder through the roof.'],
  adobe: ['Dům z nepálené hlíny', 'Adobe house', 'Stěny z hlíny se každý rok znovu omazávají. Silná hlína drží v létě chlad a v zimě teplo.', 'The earthen walls are freshly plastered with mud each year. Thick adobe stays cool in summer and warm in winter.'],
  tohono: ['Ki', 'Ki', 'Kulatý dům s kostrou z mezquitu, na ní větve, tráva a hlína. Vařilo se venku pod přístřeškem.', 'A round house with a mesquite frame covered with brush, grass and earth. Cooking was done outside under a shade.'],
  yaqui: ['Dům z rákosu a hlíny', 'Cane and mud house', 'Stěny z rákosu omazaného hlínou a plochá střecha. Většina dne se trávila venku pod stinným přístřeškem.', 'Walls of cane plastered with mud and a flat roof. Most of the day was spent outside under the shaded porch.'],
  maya: ['Dům s palmovou střechou', 'Palm-thatched house', 'Oválný dům s bílými stěnami. Na Yucatánu se takhle staví dodnes, skoro stejně jako před tisícem let.', 'An oval house with white walls. People in Yucatán still build this way, much as they did a thousand years ago.'],
  mixtec: ['Dům na terase', 'House on a terrace', 'Dům s doškovou střechou stojí na upravené terase. Stejné terasy pod ním a nad ním nesly pole.', 'The thatched house stands on a leveled terrace. Terraces like it above and below held the fields.'],
  otomi: ['Kamenný dům', 'Stone house', 'Nízké stěny z kamene, dřeva se tu nedostávalo. Střecha se kryla třeba listy agáve.', 'Low walls of stone, since wood was scarce here. The roof could be covered with agave leaves.'],
  totonac: ['Dům z bambusu', 'Bamboo house', 'Stěny z bambusu a prken propouštějí vzduch, strmá střecha z palmových listů odvádí prudké deště.', 'Walls of bamboo and boards let the air through, and the steep palm roof sheds the heavy rains.'],
  huichol: ['Dům z kamene a hlíny', 'Stone and adobe house', 'Usedlost tvoří několik malých domů kolem dvora. Kuchyně bývá zvlášť.', 'A homestead is several small houses around a yard. The kitchen usually stands apart.'],
  raramuri: ['Srub', 'Log cabin', 'Letní dům na chladné náhorní plošině. Na zimu se mnoho rodin stěhovalo do teplých údolí.', 'A summer home on the cool plateau. For winter many families moved down to the warm valleys.'],
  purepecha: ['Troje', 'Troje', 'Dřevěný dům na kamenných podstavcích. Dal se rozebrat a znovu složit jinde.', 'A timber house on stone footings. It could be taken apart and put up again somewhere else.'],
  seri: ['Přístřešek z větví', 'Brush shelter', 'Ohnuté větve ocotilla zapíchnuté do písku a přikryté roštím, někdy i želvími krunýři.', 'Bent ocotillo branches set in the sand and covered with brush, sometimes also with turtle shells.'],
  nezperce: ['Dům z rákosových rohoží', 'Tule-mat lodge', 'Rákos v dešti nabobtná a rohože nepropustí vodu, za sucha se stáhne a dům se větrá. V zimě tu hořelo i dvacet ohňů v řadě.', 'Tule swells in the rain so the mats shed water, and shrinks in dry weather to let air through. In winter a lodge could hold twenty fires in a row.'],
  totemhouse: ['Klanový dům', 'Clan house', 'Prkna se štípala z cedru nebo smrku klíny, bez pily. V jednom velkém domě mohlo bydlet až padesát lidí.', 'Planks were split from cedar or spruce with wedges, without a saw. One large house could hold as many as fifty people.'],
  coastsalish: ['Prkenný dům', 'Plank house', 'Střešní a stěnová prkna se dala sundat. V létě je rodiny odvezly na kánoích k letním tábořištím a trámy zůstaly stát.', 'Roof and wall planks could be taken off. In summer families carried them by canoe to their camps and left the timber frame standing.'],
  chinook: ['Prkenný dům', 'Plank house', 'Dům z cedrových prken je zčásti zapuštěný do země. Podél stěn byly palandy.', 'The house of cedar planks is partly sunk into the ground. Rows of bunks ran along the walls.'],
  inuit: ['Iglú', 'Igloo', 'Bloky se řezaly z tvrdého sněhu a kladly do spirály, která se nahoře uzavřela. Sníh je plný vzduchu, proto dobře drží teplo.', 'Blocks were cut from hard snow and laid in a spiral that closed at the top. Snow is full of air, so it holds warmth well.'],
  aleut: ['Ulax̂', 'Ulax̂', 'Dům skoro celý pod zemí a porostlý trávou, aby odolal stálému větru. Vcházelo se po žebříku otvorem ve střeše.', 'A house almost entirely underground and covered with grass to stand up to the constant wind. People entered by ladder through the roof.'],
  yupik: ['Dům z drnů', 'Sod house', 'Kostra z naplaveného dřeva, na ní drny. V menších domech zvaných ena bydlely ženy s dětmi, muži spolu ve velkém qasgiq.', 'A frame of driftwood covered with sod. Women and children lived in smaller houses called ena, the men together in the large qasgiq.'],
  dorset: ['Zimní dům', 'Winter house', 'Podlaha je zapuštěná do země, nízké stěny jsou z drnů a kamenů. Jak přesně vypadala střecha, se neví.', 'The floor is sunk into the ground and the low walls are sod and stone. Exactly how the roof looked is not known.'],
  aztec: ['Dům na umělém ostrově', 'House on an artificial island', 'Obyčejný dům stál u políčka navršeného v mělkém jezeře. Mezi ostrůvky se jezdilo plochými čluny.', 'An ordinary house stood by a field built up in the shallow lake. People moved between the islands in flat boats.'],
  zapotec: ['Dům z nepálených cihel', 'Adobe house', 'Domy stály kolem dvora, kde se vařilo, tkalo a pěstovaly květiny.', 'The houses stood around a yard used for cooking, weaving and growing flowers.'],
  toltec: ['Dům s plochou střechou', 'Flat-roofed house', 'Příbuzné rodiny bydlely v domech z kamene a nepálené hlíny kolem společného dvora.', 'Related families lived in houses of stone and adobe around a shared yard.'],
  anasazi: ['Kamenné domy', 'Stone houses', 'Pískovcové kvádry se otloukaly do tvaru tvrdším kamenem a spojovaly hlínou. Stěny stojí dodnes.', 'Sandstone blocks were shaped with harder stones and set in mud mortar. The walls still stand today.'],
  hohokam: ['Dům v mělké jámě', 'Pit house', 'Podlaha leží pod úrovní země a stěny jsou z větví a hlíny. Několik domů se obracelo do společného dvora.', 'The floor lies below ground level and the walls are branches and earth. Several houses faced a shared yard.'],
};
const THING = {
  meat: ['Sušák na maso', 'Meat rack', 'Maso nakrájené na tenké plátky usušil vítr, slunce a kouř. Vydrželo celé měsíce a na cestách bylo lehké.', 'Meat cut into thin strips was dried by wind, sun and smoke. It kept for months and was light to carry.'],
  fish: ['Sušák na ryby', 'Fish rack', 'Ryby se rozřízly, rozložily a sušily ve větru a kouři. Z úlovku jedné sezóny se žilo i v zimě.', 'Fish were split, spread open and dried in wind and smoke. One season’s catch fed people into the winter.'],
  corn: ['Sušák na kukuřici', 'Corn rack', 'Klasy se svázaly za listy a pověsily, aby proschly a neplesnivěly.', 'Ears were tied together by the husks and hung up to dry so they would not mold.'],
  pot: ['Hliněná nádoba', 'Clay pot', 'Stavěla se z válečků hlíny a uhlazovala rukou. Hrnčířský kruh se v Americe před příchodem Evropanů nepoužíval.', 'Built from coils of clay and smoothed by hand. The potter’s wheel was not used in the Americas before Europeans came.'],
  basket: ['Košík', 'Basket', 'Pletl se z toho, co kde rostlo: z rákosu, trávy, kořenů, kůry nebo prutů. Sloužil ke sběru, nošení i ukládání zásob.', 'Woven from whatever grew nearby: reeds, grass, roots, bark or splints. It was used for gathering, carrying and storing food.'],
  cookbasket: ['Košík', 'Basket', 'Některé košíky byly tak husté, že se v nich vařila kaše ze žaludů. Do vody s moukou se vkládaly rozpálené kameny.', 'Some baskets were woven so tightly that acorn mush was cooked in them, by dropping hot stones into the water and meal.'],
  wood: ['Dřevo na oheň', 'Firewood', 'Zásoba na topení, vaření a sušení. Kde dřevo chybělo, topilo se jinak, na pláních třeba sušeným bizoním trusem.', 'A supply for heating, cooking and drying. Where wood was scarce people burned other fuel, such as dried bison dung on the plains.'],
  fire: ['Oheň', 'Fire', 'Vařilo se na něm, sušilo a večer se u něj sedávalo. Rozdělával se třením dřeva o dřevo nebo křesáním kamenů.', 'It was used for cooking and drying, and people sat by it in the evening. It was started by rubbing wood on wood or by striking stones.'],
  bark: ['Kánoe z březové kůry', 'Birch-bark canoe', 'Kůra je napnutá na dřevěných žebrech a švy utěsňuje smola. Kánoe je tak lehká, že se dá mezi řekami přenést na ramenou.', 'Bark is stretched over wooden ribs and the seams are sealed with resin. The canoe is light enough to carry on the shoulders between rivers.'],
  dugout: ['Dlabaný člun', 'Dugout canoe', 'Celý z jednoho kmene. Dřevo se kousek po kousku vypalovalo a uhel se vyškrabával.', 'Made from a single trunk. The wood was burned away bit by bit and the char scraped out.'],
  sea: ['Mořská kánoe', 'Seagoing canoe', 'Vydlabaná z jednoho kmene, obvykle cedru. Naplnila se vodou, do ní se házely rozpálené kameny, a změklé boky se roztáhly do šířky.', 'Carved from one trunk, usually cedar. It was filled with water, heated with red-hot stones, and the softened sides were spread wider.'],
  skin: ['Kajak', 'Kayak', 'Lehká kostra ze dřeva nebo kosti potažená kůží mořských savců. Slovo kajak pochází z inuitských jazyků.', 'A light frame of wood or bone covered with the skins of sea mammals. The word kayak comes from the Inuit languages.'],
  plank: ['Tomol', 'Tomol', 'Člun z prken sešitých šňůrou. Spáry utěsňovala směs smoly a přírodního asfaltu. Čumašové s ním jezdili na ostrovy.', 'A boat of planks sewn together with cord. The seams were sealed with a mix of pine pitch and natural tar. The Chumash used it to reach the islands.'],
  shade: ['Přístřešek', 'Shade', 'Střecha z větví dává stín a bez stěn tudy prochází vítr. Ve dne se tu pracovalo a vařilo.', 'A roof of branches gives shade, and without walls the breeze passes through. People worked and cooked here during the day.'],
  crib: ['Sýpka', 'Corn crib', 'Stojí na nohách, aby se ke kukuřici nedostala vlhkost ani hlodavci.', 'It stands on legs to keep damp and rodents away from the corn.'],
  palisade: ['Hradba z kůlů', 'Palisade', 'Kmeny zapuštěné do země chránily vesnici před útokem. Větší vesnice mívaly i několik řad.', 'Trunks set in the ground protected the village from attack. Larger villages could have several rows.'],
  wall: ['Kamenná zídka', 'Stone wall', 'Kameny jsou skládané na sebe bez malty. Zídka drží půdu nebo ohrazuje dvůr.', 'The stones are laid without mortar. The wall holds back soil or marks off a yard.'],
  terrace: ['Terasa coo yuu', 'Coo yuu terrace', 'Zídky na svahu zadržují půdu i dešťovou vodu. Mixtékové je začali stavět před tisíci lety.', 'Walls across the slope hold back both soil and rainwater. The Mixtec began building them thousands of years ago.'],
  sod: ['Stěna z drnů a kamenů', 'Wall of sod and stone', 'Nízké stěny chránily před větrem. Dorsetské stavby se dnes poznají podle zbytků takových zdí.', 'Low walls gave shelter from the wind. Dorset buildings are recognized today by the remains of walls like these.'],
  river: ['Řeka', 'River', 'Voda na pití, ryby a cesta pro čluny. Proto většina osad ležela u vody.', 'Drinking water, fish and a road for boats. That is why most settlements lay near water.'],
  lake: ['Jezero', 'Lake', 'Dávalo vodu, ryby a na mělčinách rostliny, které se sbíraly na jídlo i na stavbu.', 'It gave water, fish and, in the shallows, plants gathered for food and building.'],
  sea_: ['Moře', 'Sea', 'Z moře byly ryby, měkkýši i mořští savci a podél břehů se jezdilo za obchodem.', 'The sea gave fish, shellfish and sea mammals, and people traveled along the coast to trade.'],
  aurora: ['Polární záře', 'Northern lights', 'Tady na severu bývá vidět za jasných nocí často. Vzniká, když částice ze Slunce narážejí do vzduchu vysoko nad zemí.', 'Here in the north they are often seen on clear nights. They appear when particles from the Sun strike the air high above the ground.'],
};
/* zvířata, která nemají vlastní příběh na mapě (ostatní si půjčí text odtud, data/fauna.json) */
const SAME = { bison: 'bison', caribou: 'caribou', brownbear: 'grizzly', elk: 'elk', wolf: 'wolf', pronghorn: 'pronghorn', alligator: 'alligator', turkey: 'turkey', baldeagle: 'eagle', coyote: 'coyote', whitetail: 'deer' };
const WILD = {
  muledeer: ['Pozná se podle velkých uší a černé špičky ocasu. Když prchá, odráží se všemi čtyřmi nohama najednou.', 'Known by its large ears and black-tipped tail. When it flees, it bounds off all four feet at once.'],
  blackbear: ['Nejrozšířenější medvěd Severní Ameriky. Dobře šplhá po stromech a živí se hlavně rostlinami, plody a hmyzem.', 'The most widespread bear in North America. It climbs trees well and eats mostly plants, berries, nuts and insects.'],
  goldeneagle: ['Loví hlavně zajíce a sysly v otevřené krajině. Rozpětí křídel má kolem dvou metrů.', 'It hunts mainly hares and ground squirrels in open country. Its wingspan is about seven feet.'],
  redtail: ['Jeden z nejběžnějších velkých dravců Severní Ameriky. Její pronikavé volání ve filmech často patří orlům.', 'One of the most common large hawks in North America. In films its piercing cry is often given to eagles.'],
  turkeyvulture: ['Krouží skoro bez mávnutí křídel. Mršiny hledá čichem, což umí jen málo ptáků.', 'It circles with hardly a wingbeat. It finds carrion by smell, which few birds can do.'],
  raven: ['Jeden z největších pěvců na světě. V páru létá i přemety a napodobuje jiné zvuky.', 'One of the largest songbirds in the world. Pairs tumble in the air, and ravens can imitate other sounds.'],
  crow: ['Žije v rodinách, kde starší mláďata pomáhají krmit mladší sourozence.', 'It lives in families in which older young help feed their younger siblings.'],
  gull: ['Mušle otevírá tak, že je vynese do výšky a pustí na kameny.', 'It opens shellfish by carrying them up and dropping them on rocks.'],
  goose: ['Na cestách letí ve tvaru písmene V. Každý pták tak šetří sílu díky vzduchu od toho před ním.', 'On migration geese fly in a V. Each bird saves strength in the air moved by the one ahead.'],
  cranes: ['Na jaře se u řeky Platte v Nebrasce sejdou statisíce jeřábů a odpočívají tam před cestou na sever.', 'In spring hundreds of thousands of cranes gather along the Platte River in Nebraska to rest before flying north.'],
  swan: ['Hnízdí v arktické tundře a na zimu letí tisíce kilometrů k oběma pobřežím.', 'It nests on the Arctic tundra and flies thousands of miles to winter on both coasts.'],
  duck: ['Potápí se za vodními rostlinami. Samice často snášejí vejce i do hnízd jiných kachen.', 'It dives for water plants. Females often lay eggs in the nests of other ducks as well.'],
  sagegrouse: ['V zimě žije skoro jen z listů pelyňku. Na jaře se samci scházejí na stálých místech a nafukují žluté vaky na prsou.', 'In winter it lives almost entirely on sagebrush leaves. In spring males gather at the same grounds and puff out yellow air sacs on their chests.'],
  snowyowl: ['Loví i ve dne, protože v arktickém létě slunce nezapadá. Živí se hlavně lumíky.', 'It hunts by day too, because the Arctic summer sun does not set. It feeds mainly on lemmings.'],
}; WILD.gulls = WILD.gull; WILD.geese = WILD.goose;

/* osada otevřená rovnou z odkazu: údaje o národech a zvířatech se jinak načtou až po jejím zavření */
const own = {}; export const prime = () => Promise.all([D.byId.size || getJson('data/facets.json').then((f) => { own.facets = f; }), D.fauna || getJson('data/fauna.json').then((f) => { own.fauna = f.list; })]).catch(() => {});
/* která varianta domu to je */
function house(id, [k, , , , , , o = {}]) {
  if (k === 'tipi') return ['nezperce', 'ute', 'shoshone'].includes(id) ? 'hidetipi' : 'tipi'; if (k === 'mound' || k === 'alcove') return k; if (k === 'cone' && ['mikmaq', 'abenaki', 'ojibwe'].includes(id)) return 'bark'; if (id === 'pomo' && k === 'cone') return 'slab'; if (id === 'navajo') return o.forked ? 'forked' : 'hogan';
  if (id === 'pueblo') return 'adobe'; if (['cherokee', 'choctaw', 'chickasaw'].includes(id) && o.ridge === .02) return 'winterhouse'; if (HOME[id]) return id; const h = (D.byId.get(id) ?? own.facets?.[id])?.house; return HOME[h] ? h : null;
}
export function thing(id, [k, , , ...a]) { if (k === 'rack') return a[1] ?? 'meat'; if (k === 'boat') return a[1] ?? 'bark'; if (k === 'basket') return id === 'pomo' ? 'cookbasket' : 'basket'; if (k === 'wall') return id === 'mixtec' ? 'terrace' : id === 'dorset' ? 'sod' : 'wall'; return k; }
export function about(id, hit, name) {
  const cs = S.lang !== 'en', two = (a) => a && [a[+!cs], a[2 + !cs]]; if (hit.k === 'wild') { const s = name(hit.sp), f = (D.fauna ?? own.fauna)?.find((x) => x.id === SAME[hit.sp]), x = f ? f.x : WILD[hit.sp]; return x && [s[0].toUpperCase() + s.slice(1), x[+!cs]]; }
  if (hit.k === 'water') return two(THING[hit.kind === 'sea' ? 'sea_' : hit.kind]); return two(hit.home ? HOME[house(id, hit.home)] : THING[hit.what ?? hit.k]);
}
export const homeKind = house;

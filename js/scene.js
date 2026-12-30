/* Krajiny jsou skutečné fotografie (data/land.json, náhledy a pruhy vyrábí scripts/build_lands.py).
   Obrázky národů jsou záběry jejich 3D osad: velký media/nation, malý media/thumb, obojí ze snímků media/camera (scripts/build_thumbs.py).
   Příběhy mají skutečnou fotografii kraje nebo zvířat, o kterých vyprávějí; jen dva o městech a vesnicích záběr osady (media/story, scripts/build_stories.py, autoři v data/land.json).
   Každý obrázek má dvě velikosti: 560 bodů do seznamů a 1000 bodů do záhlaví. Velký se kreslí přes malý, který už bývá v paměti, takže záhlaví neproblikne. */
import { V, D } from 'nl/core';

const url = (n, small) => (n.startsWith('r-') ? small ? `data/land/s/${n.slice(2)}.webp` : 'data/' + D.land.regions[n.slice(2)].f : n.startsWith('s-') ? `media/story/${small ? 's/' : ''}${n.slice(2)}.webp` : `media/${small ? 'thumb' : 'nation'}/${n}.webp`) + '?v=' + V;
const img = (n, wide, at) => `<img class="scene" src="${url(n, !wide)}" width="${wide ? 1000 : 560}" height="${wide ? 625 : 350}" alt="" decoding="async"${wide ? ` fetchpriority="high" style="background-image:url(${url(n, true)})${at ? ';--at:' + at : ''}"` : ` loading="lazy"${at ? ` style="--at:${at}"` : ''}`}>`;

/* wide = záhlaví nebo velká karta */
export const nationPic = (n, wide) => img(n.id, wide);
export const landPic = (r, wide) => img('r-' + r, wide);
export const storyPic = (s, wide) => img('s-' + s.id, wide, D.land.stories[s.id]?.at);                         // at = která výška fotky zůstane vidět v nízkém záhlaví na telefonu
export const bandPic = (r) => `<img class="scene" src="data/land/b/${r}.webp?v=${V}" width="1000" height="170" alt="" decoding="async" loading="lazy">`;
/* obrázek do záhlaví se začne stahovat už při dotyku, dřív než se profil otevře */
const asked = new Set();
export function early(name, id) { const n = name === 'nation' ? id : name === 'region' ? 'r-' + id : name === 'story' ? 's-' + id : null; if (!n || asked.has(n)) return; asked.add(n); new Image().src = url(n); }

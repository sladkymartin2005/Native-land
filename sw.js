/* Aplikace bez internetu. Tento soubor jen čte: co je stažené, ukládá js/offline.js do úložiště „nl-offline“, a to výhradně na přání člověka.
   Soubory leží pod svým otiskem (~/<otisk>/<cesta>), seznam platné verze je v ~state. Nová verze se vymění najednou, až je celá stažená,
   takže se nikdy nesmíchá stará a nová. Adresa stránky a version.json se vždy zkusí nejdřív ze sítě. */
const BASE = new URL(self.registration.scope), BOX = 'nl-offline', STATE = BASE.href + '~state';
let state;
const read = async () => { const r = await (await caches.open(BOX)).match(STATE); return r ? r.json() : null; };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'state') state = undefined; });

const saved = async (st, path) => { const h = st?.files?.[path]; return h ? (await caches.open(BOX)).match(BASE.href + '~/' + h + '/' + path) : null; };
const within = (p, ms) => new Promise((yes, no) => { const t = setTimeout(() => no(Error('pomalé připojení')), ms); p.then((v) => { clearTimeout(t); yes(v); }, (e) => { clearTimeout(t); no(e); }); });
/* zvuk si prohlížeč bere po kouscích */
async function part(req, r) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || ''); if (!m) return r;
  const b = await r.blob(), a = +m[1], z = m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || '', 'Content-Range': `bytes ${a}-${z}/${b.size}`, 'Content-Length': String(z - a + 1), 'Accept-Ranges': 'bytes' } });
}
async function serve(req, url, path) {
  if (state === undefined) state = await read().catch(() => null);
  if (!state) return fetch(req);
  const first = path === 'index.html' || path === 'version.json';
  if (!first) {
    const h = url.searchParams.get('h'), v = url.searchParams.get('v'), right = h ? state.files?.[path]?.startsWith(h) : !v || v === (path.startsWith('data/tiles/') && path !== 'data/tiles/index.json' ? state.tiles : state.v), hit = right && await saved(state, path);
    if (hit) return part(req, hit);
  }
  try { const r = await (first ? within(fetch(req), 4000) : fetch(req)); if (r.ok || !first) return r; throw Error(String(r.status)); }
  catch (e) { const old = await saved(state, path); if (old) return part(req, old); throw e; }
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  const path = decodeURIComponent(url.pathname.slice(BASE.pathname.length)) || 'index.html'; if (path === 'sw.js' || path === 'data/offline.json') return;
  e.respondWith(serve(e.request, url, path));
});

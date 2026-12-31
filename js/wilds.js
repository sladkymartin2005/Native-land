/* Porost v otevřené krajině dál od osad: trsy trávy, keře a květiny kolem letícího orla. Druhy, hustotu a odstín louky má místo podle nejbližší osady (data/scenes.json),
   takže louka u osady plynule pokračuje dál. Kde něco roste a jakou to má barvu, určuje družicový snímek: ne ve vodě, na skále, na sněhu ani na strmém svahu.
   Rozmisťuje to grafická karta stejnými výpočty jako u osad (js/sprout.js, js/grove.js), jen výšky a barvy čte z dlaždic krajiny. */
import { compose } from 'nl/layout';
import { meadowHue } from 'nl/hamlet';
import { garden, photos } from 'nl/sprout';
import { LAKE } from 'nl/village';
import { createGrove } from 'nl/grove';

const { max, min, ceil, floor, round, hypot, PI } = Math, LAWN = 32, TALL = 3.7;
/* zimní osady: dál od nich, kde už sníh neleží, roste letní tundra; druhé číslo = o kolik jsou tam keříky nižší */
const THAW = { gwichin: ['dene', 1], inuit: ['yupik', .6], dorset: ['yupik', .6] };

/* dlaždice místo osady: site = její severozápadní roh vůči kameře a velikost, cell_ = kde leží ve čtverci, podle kterého na sebe nepravidelnosti navazují */
const PLACE = () => `${LAKE}uniform vec4 site,cell_,home_,town,gQ;uniform vec3 sky_,hue_,gD,gL;uniform float net_;uniform highp sampler2D tH,tN,tA,tM;
vec2 uv_(vec2 g){return vec2(g.x,-g.y)/site.w;}
vec2 turn2(vec2 g){return cell_.xy+vec2(g.x,-g.y);}
/* výška přesně na síti, ze které je krajina nakreslená, jinak by trsy v kopcích visely nebo zapadly */
vec4 lie(vec2 g){vec2 u=uv_(g),q=clamp(u,0.,1.)*net_;ivec2 i=min(ivec2(q),int(net_)-1);vec2 f=q-vec2(i);float a=texelFetch(tH,i+ivec2(1,0),0).r,b=texelFetch(tH,i+ivec2(0,1),0).r,h=f.x+f.y<1.?texelFetch(tH,i,0).r*(1.-f.x-f.y)+a*f.x+b*f.y:texelFetch(tH,i+1,0).r*(f.x+f.y-1.)+a*(1.-f.y)+b*(1.-f.x);vec2 n=textureLod(tN,u,0.).rg*2.-1.;return vec4(h,-n/(1.02-abs(n)),0.);}
/* voda podle mapy, u osady s vlastní vodou podle ní (stejně jako barva země v js/land.js) */
vec4 coast(vec2 g){float b=textureLod(tA,uv_(g),0.).a<.5?0.:140.;vec4 c;if(ours(site.xy+g,c))b=b<.4&&c.r>=.4&&lie(g).r-lake_.z-c.a<.7?0.:c.r;return vec4(b,0.,0.,0.);}
vec2 over(vec3 p){return sky_.xy+uv_(p.xy-site.xy)*sky_.z;}
`;
/* nejnižší průhlednost dlaždice v okolí 3 bodů: pod 0,5 je tam ve snímku voda nebo její okraj, takže odtud nejde brát barvu ani světlo */
const EDGE = `float brim(vec2 u){vec2 e=vec2(.007,0.),f=vec2(.005);return min(min(min(textureLod(tA,u+e,0.).a,textureLod(tA,u-e,0.).a),min(textureLod(tA,u+e.yx,0.).a,textureLod(tA,u-e.yx,0.).a)),min(min(textureLod(tA,u+f,0.).a,textureLod(tA,u-f,0.).a),min(textureLod(tA,u+vec2(f.x,-f.y),0.).a,textureLod(tA,u+vec2(-f.x,f.y),0.).a)));}
`;
/* trsy mají stejné světlo jako svah pod nimi, keře jen podle toho, jestli jsou ve stínu */
const SHADE = (slope) => `float shadow(vec3 p){vec2 u=uv_(p.xy-site.xy);float a=textureLod(tA,u,0.).a;vec4 c;if(ours(p.xy,c)&&min(a,brim(u))<.49)return 1.;float l=(a-.5)*2.;return ${slope ? 'clamp(l/sunD.z,0.,1.4)' : 'smoothstep(.01,.16,l)'};}
`;
/* kolik tu smí růst: skála, sníh a hustý les ubírají, u osady začíná její vlastní louka */
const RIM = (from, to) => `uvec2 salt_(){return uvec2(cell_.zw);}
float rim_(vec2 g,vec2 X,float h){vec4 k=textureLod(tM,uv_(g),0.);float c=(1.-smoothstep(.12,.62,k.g))*(1.-smoothstep(.06,.30,k.a))*(1.-.55*k.r);
 if(town.z<0.){vec2 w=site.xy+g-town.xy;c*=1.-smoothstep(.10,.45,-town.z*(1.-smoothstep(13000.,30000.,length(w)+(textureLod(grain,w/41000.,0.).r-.5)*26000.)));}          // sníh kolem zimní osady, stejně jako v js/land.js
 return home_.z>0.?c*smoothstep(${from}.,${to}.,distance(site.xy+g,home_.xy)):c;}
`;
const SWARD = `float ns(vec2 q,float l){return textureLod(grain,q,l).r;}
float sat(float v){return clamp(v,0.,1.);}
float ns2(vec2 q,float a,float b){return ns(q/a,0.)*.5+ns(vec2(.8*q.x+.6*q.y,.8*q.y-.6*q.x)/b+.37,0.)*.5;}
/* barva země pod trsem, stejná jako v js/land.js */
vec3 soil_;
vec2 sward(vec2 X,float b){vec2 u=(X-cell_.xy)/site.w;vec4 k=textureLod(tA,u,1.),l_;vec3 c=k.rgb*k.rgb;if(ours(site.xy+vec2(u.x,-u.y)*site.w,l_)&&min(k.a,brim(u))<.49)c=mix(gD,gL,.6)*1.1;if(town.z>0.){float e=town.z*(1.-smoothstep(1300.,9000.,distance(site.xy+vec2(u.x,-u.y)*site.w,town.xy)));c=mix(c,mix(dot(c,vec3(.3,.6,.1)),town.w,.5)*hue_,e*.85);}
  soil_=c;float pat=sat((ns2(X,61.,457.)-.38)*3.6);return vec2(step(1.,b)*(1.-pow(1.-min(1.,.30+.6*gQ.y+pat),1.6))*min(1.,1.15*gQ.z),sat(.4*gQ.w+smoothstep(.85,1.30,c.g/max(.002,c.r))));}
vec3 mead(vec2 X,float gr){vec3 h=mix(gD,gL,gr);const vec3 Y=vec3(.3,.6,.1);return mix(soil_,h*dot(soil_,Y)/dot(h,Y),.38)*(.80+.46*mix(ns2(X,83.,611.),ns2(X+7.,19.,143.),.45))*.86*(1.-.30*textureLod(tM,(X-cell_.xy)/site.w,0.).r);}
`;

export async function createWilds(gl, { small, lean, air, fill, signal, camp }) {
  const beds = garden(gl, { small, lean, air, fill, seat: PLACE() + EDGE, sward: SWARD, shade: SHADE(1), rim: RIM(1100, 1440) }), grove = createGrove(gl, { small, lean, air, fill, place: PLACE() + EDGE, shade: SHADE(0), rim: RIM(1200, 1500) });
  const wide = small ? lean ? 170 : 260 : lean ? 260 : 430, reach = small ? lean ? 170 : 300 : lean ? 380 : 620, { LOW } = grove, { scenes, book, sites } = camp.atlas;
  const lawns = (await Promise.all((small ? ['lawn_a'] : ['lawn_a', 'lawn_b']).map((k) => photos(gl, k, false, signal)))).map((look) => ({ look, lawn: true, edge: [.13, .24], crown: 0 }));
  let now = null, next = null, fade = 0, look = 0, count = 0;
  /* co roste v okolí nejbližší osady: květiny a keře z předpisu krajiny, stromy dodá družicový snímek (js/woods.js) */
  function flora(id) {
    const [as, size] = THAW[id] ?? [id, 1], d = compose(scenes, as, 'day'), y = d.grass ?? {}, { dry, lush, leafage } = meadowHue(d), low = []; for (const k of d.plants) {
      const h = book[k.p]?.[3] ?? 0, bloom = /^(lupine|paint|balsam|aster|poppy|rod|fire|yarrow|tith|pick)/.test(k.p), [b0, b1] = k.b ?? [2, 999]; if (!k.r || k.r[1] <= 60 || b1 < 95 || /^(corn|dead)/.test(k.p) || h * (k.s?.[1] ?? 1) > TALL) continue;
      const tint = /^rooi/.test(k.p) && k.tint ? k.tint.map((v, j) => v * [.86, 1, .80][j]) : k.tint; low.push({ p: k.p, n: (bloom ? 1.5 : 1.3) * k.n / (PI * (k.r[1] ** 2 - k.r[0] ** 2)), b: [min(b0, 9), b1], s: (k.s ?? [1, 1]).map((v) => v * size * (bloom ? 1.2 : 1)), clump: k.clump ? 1 : 0, h, tint, dye: null, stem: bloom ? leafage : null, bloom, real: 0 });
    }
    return { low, h: (y.h ?? 1) * size, gD: dry.map((v) => v * .27), gL: lush.map((v) => v * .30), gQ: [0, y.even ?? .55, d.ground.a === 'snow' ? 0 : y.n ?? 1, y.green ?? 0] };
  }
  async function load(id) {
    const f = flora(id), stop = new AbortController(), me = next = { id, f, stop, o: { woods: [], low: f.low }, trash: [], ready: 0 }; signal.addEventListener('abort', () => stop.abort());
    try { if (f.low.length) await grove.sow(me, new Map(), stop.signal); } catch (e) { if (!stop.signal.aborted) console.warn(e); } if (stop.signal.aborted) return free(me); me.ready = 1;
  }
  const free = (me) => { if (!me) return; me.stop.abort(); for (const f of me.trash.splice(0)) f(); };
  return {
    get count() { return count; },
    update(v, dt) {
      if ((look -= dt) <= 0) { look = .5; let best = 1e9, id = null; for (const s of sites) { const d = hypot(s.u - v.u, s.v - v.v); if (d < best) { best = d; id = s.id; } } if (id !== (next ?? now)?.id) { if (next) free(next); if (now?.id === id) next = null; else load(id); } }
      /* jiný kraj: porost se zmenší do země a vyroste nový */
      if (next?.ready) { fade = now ? max(0, fade - dt * 1.4) : 0; if (fade <= 0) { free(now); now = next; next = null; } } else if (now) fade = min(1, fade + dt * .9);
    },
    /* near = dlaždice kolem kamery, net(t) = obrázek s výškami její sítě */
    draw({ plan, cam, day, put, cell, clouds, TOP, focal, net, common }) {
      count = 0; if (!now || fade <= 0 || cam.agl > 1.5 * reach) return; const near = plan.filter(([t]) => t.z === TOP && t.far < reach); if (!near.length) return; common(); const { f } = now, grow = fade * fade * (3 - 2 * fade), town = camp.site;
      const base = (u) => { day(u); camp.tone(u); camp.lake(u); gl.uniform4f(u.home_, town[0], town[1], town[3] > 0 ? 1 : 0, 0); gl.uniform1i(u.tA, 0); gl.uniform1i(u.tM, 4); gl.uniform1i(u.tH, 8); gl.uniform1i(u.tN, 24); gl.uniform1i(u.G, 13); if (u.gD) { gl.uniform3fv(u.gD, f.gD); gl.uniform3fv(u.gL, f.gL); } if (u.gQ) gl.uniform4fv(u.gQ, f.gQ); };
      const seat = (u, [t, , x, y, size]) => { const c = cell(t), E = size / c[2], h = net(t); put(0, t.tx); put(4, t.mx); put(8, h); put(24, t.nx); gl.uniform4f(u.site, x, y, -cam.z, size); gl.uniform4f(u.cell_, c[0] * E, c[1] * E, (t.x % 61) * 131, (t.y % 53) * 173); gl.uniform1f(u.net_, t.net.N); if (u.sky_) gl.uniform3fv(u.sky_, clouds(t)); };
      /* lány dlaždice, které jsou blízko a v záběru, od nejbližších */
      const lots = ([t, q, x, y, size], LOT, far) => { const n = round(size / LOT), s = size / n, all = [], f = far + s; for (let j = max(0, floor((y - f) / s)); j < min(n, (y + f) / s); j++) for (let i = max(0, floor((-f - x) / s)); i < min(n, (f - x) / s); i++) { if (!(q >> ((i >= n / 2) + 2 * (j >= n / 2)) & 1)) continue; const X = x + (i + .5) * s, Y = y - (j + .5) * s; if (hypot(X, Y) > far + s) continue; const Z = t.h[min(255, ((j + .5) / n * 256) | 0) * 256 + min(255, ((i + .5) / n * 256) | 0)] - cam.z, d = max(0, hypot(X, Y, Z) - s * .72); if (d > far || cam.planes.some((p) => p[0] * X + p[1] * Y + p[2] * Z + p[3] < -s * .8 - 14)) continue; all.push([d, i * s, -(j + 1) * s, s]); } return all.sort((a, b) => a[0] - b[0]); };
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (f.gQ[2] > .02 && cam.agl < wide) {
        const { W, field, wear, N } = beds, { p, u } = W; gl.useProgram(p); base(u); gl.uniform1i(u.T, 9); gl.uniform1i(u.L, 10); gl.uniform1f(u.focal, focal); gl.uniform1f(u.tiny, small ? 3 : 2.6); gl.uniform3f(u.aim, 0, 0, 0); gl.uniform1f(u.tuft, f.h * grow); gl.bindVertexArray(field);
        for (const e of near) { if (e[0].far > wide) continue; const all = lots(e, LAWN, wide); if (!all.length) continue; seat(u, e); lawns.forEach((g, w) => { wear(u, g); for (const [d, x, y, s] of all) { if (lawns.length > 1 && (round(x / s) + round(y / s) & 1) !== w) continue; const k = (small ? .5 : 1) / (1 + (d / (small ? 120 : 190)) ** 2) * (lean ? .6 : 1), m = ceil(N * k); gl.uniform4f(u.lot, x, y, s, k ** -.3); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, m); count += m; } }); }
      }
      if (now.low) {
        const low = near.map((e) => [e, lots(e, LOW, reach)]), dim = small ? 160 : 380, sow = (u, far) => { for (const [e, all] of low) { if (!all.length || all[0][0] > far) continue; seat(u, e); for (const [d, x, y, s] of all) { if (d > far) break; const k = max(.08, 1 / (1 + (d / (small ? 75 : 130)) ** 2)), m = ceil(now.low.per * k); gl.uniform3f(u.lot, x, y, s); gl.uniform1f(u.grow_, min(1.7, (1 / k) ** .24) * grow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, m); count += m; } } };
        if (!lean) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); grove.falls(1); const u = grove.ready(grove.F, now.low, base, null, focal, reach); gl.uniform1f(u.far, dim); sow(u, dim); grove.falls(0); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
        sow(grove.ready(grove.P, now.low, base, null, focal, reach), reach);
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
    },
    dispose() { free(now); free(next); for (const { look: l } of lawns) { gl.deleteTexture(l.T); gl.deleteTexture(l.L); } beds.dispose(); grove.dispose(); }
  };
}

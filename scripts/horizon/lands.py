"""Blízké okolí jednotlivých krajin (40 m až 2,6 km), společné pro víc osad, je to odhad. Vzdálené hory má každá osada svoje a skutečné, viz own.py.
   far = [(vyhlídka, kam se dívá první záběr ve stupních, převýšení)] určuje, z jakého skutečného terénu a barev se blízký pás skládá; flat = rovina;
   trees = skupiny stromů: p druhy s nádechem, r od–do metrů, gap rozestup, s velikost, dens = (základ, práh skupin, síla skupin, podle družice, dál skupiny), line = hranice lesa."""
W = [1, 1, 1]; D = [.82, .92, .8]; SAGE = [1.95, 2.3, 3.2]; RED = [2.5, .74, .45]; ORG = [2.7, 1.18, .4]; GOLD = [2.5, 1.62, .35]; LIME = [1.75, 1.6, .55]; YEL = [4.2, 4.2, 1.7]   # podzimní listí a žlutě kvetoucí keře
def T(p, r, gap, s, dens, **o): return dict(p=[(k, W) if isinstance(k, str) else k for k in p], r=r, gap=gap, s=s, dens=dens, **o)
LANDS = {
    'plains': dict(far=[('bighorn', 240, 2.5), ('front', 262, 2.0)], top=16, snow=2350, clear=34000, roll=24, mist=.05, misth=60, sat=1.05, gain=1.45, hills=60, tone=[1.02, .98, .9],
        trees=[T(['cotton', 'oak', ('cotton', [1.7, 1.35, .6])], (170, 2600), 10, (.55, .95), (0, .70, 4, .3, 0)), T(['pine_b', 'pine_b', 'cotton'], (300, 7000), 11, (.6, 1.), (0, .66, 3.5, .9, .15)), T([('lucida_a', D), ('rooi_a', SAGE), ('rooi_a', YEL)], (160, 700), 6, (1.2, 2.6), (.1, .45, 2, 0, 0))]),
    'steppe': dict(far=[('front', 262, 2.1), ('bighorn', 240, 2.2)], top=17, snow=1500, clear=26000, roll=24, sat=1.05, gain=1.4, hills=80, tone=[1.02, .98, .9],
        trees=[T(['pine_b', 'fir_c', 'fir_b'], (260, 7000), 9, (.55, .95), (0, .60, 3.5, 1, .2)), T([('cotton', GOLD), ('aspen', GOLD), 'cotton'], (170, 2600), 9, (.5, .85), (.03, .66, 4, .2, 0)), T([('rooi_a', SAGE), ('rooi_b', YEL), ('lucida_a', D)], (160, 700), 5, (.7, 1.5), (.1, .5, 2.5, 0, 0))]),
    'pines': dict(autumn=.24, far=[('sneffels', 165, 1.3), ('teton', 275, 1.1)], top=19, snow=1050, clear=24000, roll=26, hills=90, mist=.12, misth=70, sat=1.0, gain=1.3, tone=[1.02, .98, .9],
        trees=[T(['pine_a', 'pine_b', 'fir_c', 'fir_b'], (160, 7000), 7.5, (.65, 1.1), (.35, .30, 1.8, 1, .3), line=1050), T([('aspen', LIME), ('aspen', LIME), 'aspen'], (170, 2600), 7, (.6, 1.), (.06, .52, 3.5, .15, 0))]),
    'basin': dict(far=[('teton', 275, 1.2), ('sneffels', 165, 1.2)], top=21, snow=1150, clear=27000, roll=20, hills=70, sat=1.0, gain=1.35, tone=[1.02, .98, .9],
        trees=[T([('aspen', LIME)], (240, 2600), 8, (.55, .9), (0, .60, 3.5, .1, 0)), T(['pine_b', 'fir_c'], (320, 7000), 9, (.6, 1.), (0, .66, 3.5, 1, .15), line=1000), T([('rooi_a', SAGE), ('rooi_b', YEL), ('lucida_a', D)], (160, 900), 5, (.7, 1.5), (.15, .45, 2.5, 0, 0))]),
    'woods': dict(autumn=.46, cliff=.40, far=[('presidential', 105, 2.4), ('katahdin', 340, 1.7)], top=17, clear=25000, roll=30, mist=.30, misth=70, sat=1.15, gain=1.6, tone=[.95, 1.05, .9], hazesat=1.1, haze=[.72, .82, .95], hills=110,
        trees=[T(['oak', 'maple', ('oak', ORG), ('maple', RED), ('maple', ORG), 'oak', ('maple', GOLD), 'maple', 'fir_b', 'fir_b'], (160, 2600), 8, (.75, 1.2), (.85, .2, .6, 1, 1)), T(['maple', 'fir_b', ('maple', ORG), 'fir_c', 'oak', ('maple', GOLD)], (2600, 7000), 9, (.8, 1.2), (.3, .3, 1, 1.2, .8))]),
    'boreal': dict(cliff=.36, far=[('katahdin', 340, 1.7), ('presidential', 105, 2.2)], top=17, clear=15000, roll=26, mist=.34, misth=60, sat=1.1, gain=1.5, hazesat=1.1, haze=[.72, .82, .95], hills=80,
        trees=[T(['fir_a', 'fir_c', 'fir_b', 'pine_b'], (160, 7000), 6.5, (.6, 1.1), (.8, .2, .7, 1.2, .8)), T([('aspen', GOLD), ('aspen', GOLD), 'aspen'], (165, 1600), 7, (.6, 1.), (.08, .50, 3.5, 0, 0))]),
    'south': dict(autumn=.36, cliff=.42, far=[('smoky', 150, 2.5), ('presidential', 105, 1.9)], top=16, clear=23000, roll=28, mist=.34, misth=90, sat=1.15, gain=1.6, tone=[.95, 1.05, .85], hazesat=1.15, haze=[.9, .97, 1.05], hills=120,
        trees=[T(['oak', 'maple', 'oak', 'pine_a', 'oak', ('maple', ORG), 'maple', ('oak', [1.7, 1.35, .5])], (160, 2600), 8, (.75, 1.2), (.75, .22, .8, 1, 1)), T(['maple', 'oak', 'pine_a'], (2600, 7000), 9, (.8, 1.2), (.4, .3, 1, 1.2, .8))]),
    'oaks': dict(far=[('ojai', 20, 1.35), ('ojai', 200, 1.5)], top=17, clear=19000, roll=30, mist=.1, sat=1.1, gain=1.45, hills=110,
        trees=[T([('isl3_a', W), ('isl3_a', D)], (160, 2600), 11, (2.2, 3.6), (0, .56, 3, .4, .2)), T(['oak', ('oak', D)], (170, 7000), 11, (.6, .95), (0, .62, 3, 1, .3)), T(['lucida_a', 'sh2_c'], (160, 700), 5, (1.4, 2.8), (.12, .45, 2, 0, 0))]),
    'swamp': dict(far=[], nofar=1, spot='smoky', flat=1, clear=9000, roll=2, blend=(90000, 99999), mist=.5, misth=30, neartop=16, split=2600, hills=0,
        trees=[T(['isl1_a', 'isl1_a', 'sabal_a'], (160, 2600), 8, (1.5, 2.7), (.35, .34, 2.6, 0, 0)), T([('oak', D)], (180, 2600), 12, (.7, 1.15), (.2, .4, 2, 0, 0)), T(['sabal_a'], (160, 1200), 9, (.9, 1.5), (.25, .4, 1.5, 0, 0))]),
    'desert': dict(tone=[1.28, .97, .74], far=[('tohono', 90, 1)], clear=62000, roll=16, sat=1.6, gain=.66, stone=[.19, .132, .092], mottle=.7, rough=.8, hills=30, strata=.45,
        trees=[T(['saguaro_a', 'saguaro_b', 'saguaro_a'], (160, 2600), 13, (.8, 1.25), (.30, .35, 1.2, 0, .5)), T(['burch_b', ('burch_a', D), 'ocotillo_a'], (160, 1600), 9, (.8, 1.4), (.25, .3, 1.2, 0, .4)), T([('rooi_a', SAGE), 'opuntia_a'], (160, 600), 5, (1.2, 2.4), (.3, .3, 1, 0, 0))]),
    'canyon': dict(far=[('monument', 345, 1.35), ('vermilion', 350, 1.2)], top=19, clear=38000, roll=10, sat=1.3, gain=1.2, tone=[1.24, .92, .76], stone=[.50, .205, .105], cliff=.16, hills=14, strata=.72, gully=.045, hard=2.2,
        trees=[T([('burch_a', D), ('burch_b', D)], (160, 2600), 11, (.7, 1.3), (.12, .5, 2, 0, .4)), T([('rooi_a', SAGE), ('rooi_b', YEL), ('rooi_b', SAGE)], (160, 700), 5, (.7, 1.5), (.2, .4, 2, 0, 0))]),
    'rain': dict(far=[('chilkat', 230, 1.7), ('chilkat', 60, 1.5)], top=24, snow=1500, clear=30000, roll=34, mist=.40, misth=110, sat=1.05, gain=1.5, hazesat=1., haze=[.8, .9, 1.], hills=150,
        trees=[T(['fir_a', 'fir_b', 'fir_a', 'fir_c'], (160, 7000), 6.5, (.8, 1.35), (.9, .2, .6, 1.3, .9), line=1300)]),
    'tundra': dict(haze=[.62, .74, .9], far=[('denali', 189, 1.6), ('denali', 20, 2.0)], top=17, snow=2300, clear=52000, roll=20, sat=1.1, gain=1.1, hazesat=1.2, hills=60,
        trees=[T([('sh2_a', RED), ('sh2_c', ORG), 'sh2_a', ('sh2_a', GOLD)], (160, 900), 5, (1, 2), (.35, .3, 1.4, 0, 0))]),
    'ice': dict(haze=[.62, .74, .9], blend=(2600, 6500), far=[('baffin', 200, 1.25), ('baffin', 20, 1.4)], top=18, snow=500, clear=52000, roll=10, sat=1.1, gain=1.25, hazesat=1.2, stone=[.17, .15, .14], hills=30, trees=[]),
    'maize': dict(cliff=.34, far=[('popo', 105, 2.0), ('oaxaca', 20, 2.0)], top=22, snow=3700, clear=24000, roll=30, mist=.22, misth=90, sat=1.15, gain=1.5, tone=[.92, 1.05, .85], hills=120,
        trees=[T(['isl1_a', 'isl1_a', 'palm_a'], (160, 2600), 9, (1.3, 2.2), (.4, .3, 1.6, .7, .5)), T(['oak', 'maple'], (180, 2600), 11, (.7, 1.1), (.3, .35, 1.6, 1, .5)), T(['oak', 'maple'], (2600, 7000), 10, (.8, 1.2), (.2, .35, 1.4, 1.2, .5))]),
    'agaves': dict(far=[('oaxaca', 20, 1.7), ('popo', 105, 1.2)], top=17, snow=3300, clear=24000, roll=28, mist=.08, sat=1.15, gain=1.35, hills=90,
        trees=[T([('isl3_a', W), ('isl3_a', D), 'burch_a'], (160, 2600), 10, (1.6, 2.7), (.12, .42, 2.2, .5, .4)), T(['agave_a', 'opuntia_a', 'burch_b'], (160, 700), 6, (1.2, 2.2), (.25, .35, 1.5, 0, 0)), T([('oak', D)], (1200, 7000), 11, (.7, 1.), (0, .55, 2, 1.1, .3))]),
    'taiga': dict(land='tundra', only='near', far=[('denali', 189, 1.15)], clear=32000, roll=20, hills=60, sat=1.1, gain=1.45,
        trees=[T([('fir_c', D), ('fir_a', D), ('fir_c', D)], (160, 2600), 7, (.3, .68), (.35, .3, 1.8, 1, .5)), T([('sh2_a', RED), ('sh2_c', ORG), 'sh2_a', ('sh2_a', GOLD)], (160, 900), 5, (1, 2), (.25, .3, 1.4, 0, 0))]),
    'snowwood': dict(blend=(2600, 6500), land='ice', only='near', far=[('baffin', 200, 1.25)], clear=34000, roll=18, hills=60, snow=-200, sat=1.1, gain=1.25, field=[1, 1, 1],
        trees=[T([('fir_c', D), ('fir_a', D), ('fir_c', D)], (160, 2600), 8, (.3, .7), (.3, .3, 1.8, 0, .5))]),
}
# rovný blízký pás pro osady, kolem kterých hory nejsou (rozdělení je v own.py): stejné stromy a barvy jako sousední krajina, jen bez kopců
def flat(land, spot, **o): return {**LANDS[land], 'land': LANDS[land].get('land', land), 'only': 'near', 'flat': 1, 'far': [(spot, 0, 1)], 'hills': 0, 'roll': 7, 'snow': 9999, 'veil': 0, **o}
BRUSH = T([('lucida_a', D), ('sh2_c', D), ('sh2_a', D)], (160, 1000), 4.2, (1.1, 2.3), (.75, .3, 1, 0, 0))       # podrost, ať není mezi kmeny vidět prázdno
LANDS.update(
    grove=flat('woods', 'abenaki'), muskeg=flat('boreal', 'beothuk', roll=9), bottoms=flat('south', 'smoky'), prairie=flat('plains', 'sioux', roll=20), sound=flat('rain', 'coastsalish', roll=9), milpa=flat('maize', 'totonac', roll=5), mesa=flat('canyon', 'hopi', roll=9), bajada=flat('desert', 'tohono', roll=14), chinampa=flat('maize', 'totonac', roll=2, veil=.9, trees=[T(['willow', ('willow', D), 'willow', 'oak'], (160, 2600), 8, (.6, 1.05), (.35, .3, 1.8, 0, 0)), T(['sh2_c', ('sh2_a', D)], (160, 900), 5, (.9, 1.8), (.4, .3, 1, 0, 0))]),
    barrens=flat('taiga', 'denali', roll=12), delta=flat('tundra', 'denali', roll=3, trees=[T([('sh2_a', RED), ('sh2_c', ORG), 'sh2_a', ('sh2_a', GOLD)], (160, 900), 5, (.7, 1.4), (.35, .3, 1.4, 0, 0))]))
for k in ('grove', 'muskeg', 'bottoms', 'sound'): LANDS[k]['trees'] = [BRUSH] + LANDS[k]['trees']

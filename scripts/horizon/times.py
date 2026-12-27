"""Ráno, západ slunce a noc v osadách: světlo pro js/camp.js a pro hory na obzoru (bake.py --time dawn|dusk).
   Oblohy vyrábí scripts/build_times.py. light = přímé slunce, amb = světlo oblohy; výšku slunce bake.py nastaví těsně nad hřeben hor."""
SKY = {
    'fire': dict(k='fire', sun=.262, light=[9.6, 3.7, 1.15], amb=[.40, .27, .44], air=[0, 0, 0], exposure=1.12, glow=0, cover=.25),
    'rose': dict(k='rose', sun=.165, light=[8.6, 4.7, 2.9], amb=[.33, .32, .66], air=[0, 0, 0], exposure=1.12, glow=0, cover=.15),
    'surf': dict(k='surf', sun=.165, light=[9.2, 4.6, 1.9], amb=[.27, .38, .60], air=[0, 0, 0], exposure=1.18, glow=0, cover=.35),
}
SURF = 'woods boreal south swamp oaks rain maize'.split()                       # vlhké kraje mají ráno beránky, suché a severní růžové svítání
sky = lambda land, time: {**SKY['fire' if time == 'dusk' else 'surf' if land in SURF else 'rose']}
NIGHT = dict(light=[.62, .80, 1.12], amb=[.040, .058, .100], air=[0, 0, 0], exposure=2.3, cover=.12, glow=0)

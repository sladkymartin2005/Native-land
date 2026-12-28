#!/usr/bin/env python3
"""Z textů ve složce content/ vyrobí data/stories.json, events.json, topics.json a profiles.*.json.
Spusť po každé úpravě: python3 scripts/build_content.py"""
import glob, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ids = {n['id'] for n in json.load(open(f'{R}/data/tribes.json', encoding='utf-8'))['nations']}
two = lambda s: [x.strip() for x in s.split(' | ')]
pt = lambda s: [float(x) for x in s.split(',')]
def nations(s, where):
    l = [x.strip() for x in s.split(',') if x.strip()]
    bad = [x for x in l if x not in ids]
    assert not bad, (where, bad)
    return l
def nb(s):
    s = re.sub(r'(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)', '\\1\\2\u00a0', s)
    s = re.sub(r'(\d\.) (?=[a-záčďéěíňóřšťúůýž])', '\\1\u00a0', s)          # „12. století“, „1. června“ zůstane pohromadě
    return re.sub(r'(\d) (?=\d{3}(?!\d)|tisíc|mili|km|%|př\. n)', '\\1\u00a0', s)
def czech(x):
    """Pevné mezery v českých textech (dvojice [česky, anglicky] mají češtinu první)."""
    if isinstance(x, dict): return {k: czech(v) for k, v in x.items()}
    if isinstance(x, list):
        if len(x) == 2 and all(isinstance(v, str) for v in x) and not x[1].startswith('http'): return [nb(x[0]), x[1]]
        if len(x) == 2 and all(isinstance(v, list) and v and all(isinstance(s, str) for s in v) for v in x): return [[nb(s) for s in x[0]], x[1]]
        return [czech(v) for v in x]
    return x
def save(name, d):
    d = czech(d) if name in ('events.json', 'stories.json', 'topics.json') else d
    with open(f'{R}/data/{name}', 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    print(name, len(d))

ev = []
for ln in open(f'{R}/content/events.txt', encoding='utf-8'):
    if not ln.strip() or ln.startswith('#'): continue
    c = [x.strip() for x in ln.split('|')]
    assert len(c) == 8, ln
    ev.append({'y': int(c[0]), 'k': c[1], 'p': pt(c[2]), 'n': nations(c[3], c[4]), 't': [c[4], c[5]], 'x': [c[6], c[7]]})
ev.sort(key=lambda e: e['y'])
save('events.json', ev)

st, s, step = [], None, None
for ln in open(f'{R}/content/stories.txt', encoding='utf-8'):
    ln = ln.rstrip('\n')
    if not ln.strip() or ln.startswith('#'): continue
    if ln.startswith('== '):
        a = [x.strip() for x in ln[3:].split('|')]
        y = [x.strip() for x in a[1].split(' / ')]
        s = {'id': a[0], 'years': [y[0], y[-1]], 'region': a[2], 'house': a[3], 'nations': nations(a[4], a[0]), 'steps': []}; st.append(s); step = None
    elif ln.startswith('-- '):
        a = [x.strip() for x in ln[3:].split('|')]
        step = {'p': pt(a[0]), 'z': float(a[1]), 'r': int(a[2])}; s['steps'].append(step)
    elif ln[1:3] == ': ':
        k, v = ln[0], ln[3:]
        if step is None:
            if k == 'R': s['route'] = [pt(x) for x in v.split()]
            elif k == 'W': s['src'] = [[a.strip() for a in x.strip().rsplit('=', 1)] for x in v.split(' ; ')]
            elif k == 'X': s['ship'] = v.strip()
            else: s[{'T': 'title', 'S': 'sub', 'I': 'intro'}[k]] = two(v)
        else: step[{'D': 'd', 'L': 'l', 'N': 't'}[k]] = two(v)
    else: step.setdefault('x', []).append(ln.strip())
for s in st:
    for k in ('title', 'sub', 'intro'): assert len(s[k]) == 2, (s['id'], k)
    for p in s['steps']:
        for k in 'dltx': assert len(p[k]) == 2, (s['id'], k, p)
        if 'route' in s: assert p['r'] < len(s['route']), (s['id'], p['r'])
save('stories.json', st)

# profily národů: řádky v části se střídají česky a anglicky
SEC = {'historie': 'history', 'krajina': 'land', 'obživa': 'food', 'kultura': 'culture', 'jazyk': 'language', 'dnes': 'today', 'zajímavosti': 'facts'}
EN_YEARS = [('vítěz ', 'won '), ('žije dnes', 'living today'), ('asi ', 'c. '), ('nar. ', 'b. '), ('zemř. ', 'd. '), ('tradice', 'tradition'), ('století', 'century'), ('př. n. l.', 'BC')]
def years_en(y):
    for a, b in EN_YEARS: y = y.replace(a, b)
    return re.sub(r'(\d+)\. century', lambda m: m[1] + ('st' if m[1] in ('1', '21') else 'th') + ' century', y)
prof = {'cs': {}, 'en': {}}
for fn in sorted(glob.glob(f'{R}/content/profiles/*.txt')):
    i = sec = None; rows = {}
    def flush():
        if i is None: return
        assert i in ids and i not in prof['cs'], (fn, i)
        c, e = {}, {}
        for k, v in rows.items():
            if k in SEC:
                assert len(v) % 2 == 0, (i, k, len(v))
                a, b = v[::2], v[1::2]; n = SEC[k]
                if n in ('history', 'facts'): c[n], e[n] = a, b
                else:
                    assert len(a) == 1, (i, k); c[n], e[n] = a[0], b[0]
            elif k == 'slova':
                w = [[x.strip() for x in l.split(' = ')] for l in v]; assert all(len(x) == 3 for x in w), (i, w)
                c['words'], e['words'] = [[x[0], x[1]] for x in w], [[x[0], x[2]] for x in w]
            elif k == 'lidé':
                w = [[x.strip() for x in l.split(' | ')] for l in v]; assert all(len(x) == 4 for x in w), (i, w)
                c['people'], e['people'] = [[x[0].split(' || ')[0], *x[1:3]] for x in w], [[x[0].split(' || ')[-1], years_en(x[1]), x[3]] for x in w]   # jméno: „česky || anglicky“, když se liší
            elif k == 'odkazy': c['links'] = e['links'] = [[x.strip() for x in l.split(' = ', 1)] for l in v]
            else: raise SystemExit(f'{i}: neznámá část [{k}]')
        for k in ('history', 'land', 'food', 'culture', 'language', 'today', 'facts'): assert k in c, (i, k)
        prof['cs'][i], prof['en'][i] = c, e
    for ln in open(fn, encoding='utf-8'):
        ln = ln.strip()
        if not ln or ln.startswith('#'): continue
        if ln.startswith('== '): flush(); i, rows, sec = ln[3:].strip(), {}, None
        elif re.fullmatch(r'\[[^\]]+\]', ln): sec = ln[1:-1]; rows[sec] = []
        else: rows[sec].append(ln)
    flush()
deep = lambda x: nb(x) if isinstance(x, str) else [deep(v) for v in x] if isinstance(x, list) else {k: (v if k in ('links', 'words') else deep(v)) for k, v in x.items()}
prof['cs'] = {i: deep(p) for i, p in prof['cs'].items()}
for l in prof: save(f'profiles.{l}.json', prof[l])
if ids - set(prof['cs']): print('bez profilu:', ' '.join(sorted(ids - set(prof['cs']))))

# oblasti a jazykové rodiny: == region|family id, pak [barvivo] a střídavě česky, anglicky
top = {'regions': {}, 'families': {}}; cur = None; pig = False
if os.path.exists(f'{R}/content/topics.txt'):
    for ln in open(f'{R}/content/topics.txt', encoding='utf-8'):
        ln = ln.strip()
        if not ln or ln.startswith('#'): continue
        if ln.startswith('== '):
            k, i = ln[3:].split(); cur = top[{'region': 'regions', 'family': 'families'}[k]][i] = {'text': []}; pig = False
        elif ln == '[barvivo]': pig = True; cur['pigment'] = []
        else: cur['pigment' if pig else 'text'].append(ln)
    for i, x in top['regions'].items():
        assert len(x['text']) % 2 == 0 and len(x['pigment']) == 2, i
        x['text'] = [x['text'][::2], x['text'][1::2]]
    for i, x in top['families'].items(): assert len(x['text']) == 2, i
save('topics.json', top)

"""Makes src/data/morefoods.ts and src/data/foodguide.ts from own.txt, new.txt, old.txt and the public USDA SR28 files.

    python3 -I tools/food/build.py <folder with FOOD_DES.txt and NUT_DATA.txt>

new.txt: foods to add, one a line. own.txt: the same, for foods that are easily mixed up with another one. old.txt: what every food of src/data/foods.ts is, tastes like and is good for.
"""
import json, os, re, sys, zlib
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..', '..'); sr = sys.argv[1]
N = ['208', '203', '205', '204', '291', '269', '606', '307']  # kcal protein carbs fat fiber sugar sat sodium
des, nut = {}, {}
for l in open(os.path.join(sr, 'FOOD_DES.txt'), encoding='latin-1'):
    c = l.rstrip('\r\n').split('^'); des[c[0].strip('~')] = c[2].strip('~')
for l in open(os.path.join(sr, 'NUT_DATA.txt'), encoding='latin-1'):
    c = l.split('^')
    if c[1].strip('~') in N: nut.setdefault(c[0].strip('~'), {})[c[1].strip('~')] = float(c[2])
src = open(os.path.join(root, 'src/data/foods.ts'), encoding='utf-8').read()
old = {}
for m in re.finditer(r"^  \['(\w+)', (?:'((?:[^'\\]|\\.)*)'|\"([^\"]*)\"), '(\w+)', (?:'(?:[^'\\]|\\.)*'|\"[^\"]*\"), ([\d.]+), (.*?), '[^']*'\]", src, re.M):
    old[m[2] or m[3]] = dict(ndb=m[1], n=[None if x.strip() == 'null' else float(x) for x in m[6].split(',')])
lines = lambda f: [l.rstrip('\n') for l in open(os.path.join(here, f), encoding='utf-8') if l.strip() and l[0] != '#']
bad, rows, known, guide, called, per = [], [], [], {}, {}, {k: v['n'] for k, v in old.items()}
new, mine = [], set()  # names of own.txt win: they come out of the other names of every other food
for f in ('own.txt', 'new.txt'):
    for l in lines(f):
        c = [x.strip() for x in l.split('|')]
        if len(c) != 11: bad.append(f'{len(c)} parts: {l[:60]}'); continue
        if f == 'own.txt': mine |= {c[1].lower(), *(x.strip().lower() for x in c[6].split(';'))} - {''}
        else:
            if c[1].lower() in mine: bad.append(f'in own.txt and new.txt: {c[1]}')
            c[6] = ';'.join(x for x in c[6].split(';') if x.strip().lower() not in mine)
        new.append(c)
for c in new:
    if c[0][0].isdigit():
        if c[0] not in nut: bad.append(f'no numbers {c[0]} {c[1]}'); continue
        v = [nut[c[0]].get(k) for k in N]
        if None in v[:4]: bad.append(f'missing {c[0]} {c[1]} {v}'); continue
        if (c[2] in ('fruit', 'veg', 'beans', 'nuts') and 'w' in c[5]) or 'm' in c[5]: v[5] = 0
        per[c[1]] = v
def mix(c):
    parts = []
    for p in c[0][1:].split(';'):
        m = re.match(r'\s*(.+?)\s+([\d.]+)\s*$', p)
        if not m or m[1] not in per: bad.append(f'part of {c[1]}: {p}'); return None
        parts.append((per[m[1]], float(m[2])))
    t = sum(g for _, g in parts)
    return [None if any(v[i] is None and g / t > .1 for v, g in parts) else sum((v[i] or 0) * g for v, g in parts) / t for i in range(8)]
todo = [c for c in new if c[0][0] == '=']
for _ in range(4):  # a mix can have a mix in it
    for c in todo:
        if c[1] not in per and all(re.sub(r'\s+[\d.]+\s*$', '', p).strip() in per for p in c[0][1:].split(';')): per[c[1]] = mix(c)
for c in todo:
    if c[1] not in per: mix(c)
used = {v['ndb'] for v in old.values()}
r1 = lambda x: None if x is None else (int(round(x)) if abs(x - round(x)) < .05 or x >= 100 else round(x, 1))
# what a part brings into a mix, when its own line does not say so
BRINGS = {'Mayonnaise': 'egg mustard', 'Mustard': 'mustard', 'Tahini': 'sesame', 'Sesame oil': 'sesame', 'Soy sauce': 'soy wheat gluten', 'Anchovies': 'fish', 'Honey': 'honey', 'Chicken broth': 'meat celery', 'Ground beef, 80% lean': 'meat', 'Celery': 'celery', 'Egg yolk': 'egg',
          **{x: 'milk' for x in ['Butter', 'Sour cream', 'Cream cheese', 'Heavy cream', 'Parmesan', 'Mozzarella', 'Greek yogurt, plain whole', 'Yogurt, plain']}}
HASOF = {c[1]: [x.strip() for x in c[7].split(',') if x.strip()] for c in new}
for c in new:
    where, name, cat, portion, grams, flags, also, has, what, taste, good = c
    if name in old: bad.append(f'already there: {name}')
    if name in guide: bad.append(f'twice: {name}')
    if not (what and taste and good): bad.append(f'no words: {name}')
    guide[name] = [what, taste, good]
    for a in filter(None, (x.strip().lower() for x in also.split(';'))): called.setdefault(a, []).append(name)
    tags = [x.strip() for x in has.split(',') if x.strip()]
    if where[0] == '=':
        for p in where[1:].split(';'):
            part = re.sub(r'\s+[\d.]+\s*$', '', p).strip()
            tags += [t for t in [*HASOF.get(part, []), *BRINGS.get(part, '').split()] if t not in tags]
    if cat == 'protein' and not {'meat', 'egg'} & set(tags): tags.append('egg' if re.search('egg', name, re.I) else 'meat')
    if cat == 'dairy' and 'milk' not in tags and not re.search('coconut|oat milk|vegan', name, re.I): tags.append('milk')
    if cat == 'fish' and not tags: tags = ['shellfish' if re.search('crab|craw', name, re.I) else 'mollusk' if re.search('clam|mussel|oyster|squid|octopus', name, re.I) else 'fish']
    for t in tags:
        if t not in 'milk egg peanut treenut wheat gluten soy fish shellfish mollusk sesame mustard celery lupin sulphite meat honey'.split(): bad.append(f'tag {t}: {name}')
    if cat not in 'fruit veg beans nuts grain protein fish dairy fat meal snack sweet sauce drink'.split(): bad.append(f'kind {cat}: {name}')
    b = zlib.crc32(name.encode()); code = 'x' + ''.join('0123456789abcdefghijklmnopqrstuvwxyz'[(b // 36**i) % 36] for i in range(4))
    if where == '?': known.append([code, name, cat, portion, float(grams), tags]); continue
    if per.get(name) is None: continue
    if where[0] != '=' and where not in used: code = where; used.add(where)
    rows.append([code, name, cat, portion, r1(float(grams))] + [r1(x) for x in per[name]] + [flags + ('e' if where[0] == '=' else '')] + ([tags] if tags else []))
for l in lines('old.txt'):
    c = [x.strip() for x in l.split('|')]
    if len(c) != 5 or c[0] not in old or not all(c[1:4]): bad.append(f'old: {l[:60]}'); continue
    guide[c[0]] = c[1:4]
    for a in filter(None, (x.strip().lower() for x in c[4].split(';'))):
        if a not in mine: called.setdefault(a, []).append(c[0])
bad += [f'no guide: {n}' for n in old if n not in guide]
bad += [f'"{a}" is {n}' for a, n in called.items() if len(set(n)) > 1]
names = {n.lower() for n in guide}
bad += [f'"{a}" has a line of its own, and is another name of {n[0]}' for a, n in called.items() if a in names and a != n[0].lower()]
codes = [r[0] for r in rows] + [k[0] for k in known]
bad += [f'code twice {c}' for c in set(codes) if codes.count(c) > 1]
if '-v' in sys.argv:
    for c in new:
        if c[0][0].isdigit(): print(c[0], c[1], '=', des[c[0]])
if bad: print('\n'.join(bad)); sys.exit(1)
j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
by = {}
for a, n in called.items(): by.setdefault(n[0], []).append(a)
with open(os.path.join(root, 'src/data/morefoods.ts'), 'w', encoding='utf-8') as o:
    o.write("""// Made by tools/food/build.py from tools/food/new.txt and old.txt. Change those, not this file.
import type { FoodCat } from './foods'
/** More foods, mostly less usual ones. Numbers per 100 g from USDA SR28, like foods.ts. A code with an x and the flag e is worked out from its parts: an estimate.
 *  The last part names allergens, meat or honey that the name does not tell. */
export type MoreRow = [code: string, name: string, cat: FoodCat, portion: string, grams: number, kcal: number, protein: number, carbs: number, fat: number, fiber: number | null, sugar: number | null, sat: number | null, sodium: number | null, flags: string, has?: string[]]
export const MORE = [\n""" + ''.join(f'  {j(r)},\n' for r in rows) + """] as MoreRow[]
/** Foods we know by name, and have no numbers for that we trust. Never counted and never guessed. */
export const KNOWN = [\n""" + ''.join(f'  {j(k)},\n' for k in known) + """] as [code: string, name: string, cat: FoodCat, portion: string, grams: number, has: string[]][]
/** Other names of a food, with a ; between them. */
export const CALLED: Record<string, string> = {\n""" + ''.join(f'  {j(n)}: {j(";".join(a))},\n' for n, a in by.items()) + '}\n')
with open(os.path.join(root, 'src/data/foodguide.ts'), 'w', encoding='utf-8') as o:
    o.write("""// Made by tools/food/build.py from tools/food/new.txt and old.txt. Change those, not this file.
/** What every food is, what it tastes like and what it is good for. Large, so only pages that load when they are opened may use it. */
export const GUIDE: Record<string, [what: string, taste: string, good: string]> = {\n""" + ''.join(f'  {j(n)}: {j(g)},\n' for n, g in guide.items()) + '}\n')
print(len(rows), 'foods,', len(known), 'known without numbers,', len(called), 'other names')

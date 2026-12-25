"""Turns the recipe library into the app's data file and pictures.
Usage: python3 -I tools/recipes.py <recipes folder>   (needs Pillow; run it again when new pictures are ready)
Writes src/data/library.json and public/meals/*.webp. Pictures marked "to be redone" are left out."""
import importlib.util, json, os, re, sys
from PIL import Image, ImageChops, ImageStat

src, app = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda f: json.load(open(os.path.join(src, f), encoding='utf-8'))
out = os.path.join(app, 'public', 'meals')
os.makedirs(out, exist_ok=True)
KIDS = {'1-3', '4-8'}  # the app is for ages 13 and up


def split(text):
    """'2 eggs, 1 cup milk (cold, fresh)' -> two lines. Commas in brackets stay."""
    return [x.strip() for x in re.split(r'[;,]\s*(?![^(]*\))', text) if x.strip()]


def swaps(d, kind):
    x = d.get(kind) or {}
    return {'ok': bool(x.get('ready')), 'swaps': x.get('swaps') or []}


def items(r):
    return [[i['item'] + (f", {i['prep']}" if i.get('prep') else ''), i['qty'], i['unit'], round(i['grams'], 1)] for i in r.get('ingredients', [])]


def common(r):
    p = r['per_serving']
    o = {'id': r['id'], 'name': re.sub(r'\s*\(no protein powder\)', '', r['name']), 'kcal': p['kcal'], 'protein': p['protein_g'], 'steps': r['steps'], 'contains': r['allergens']}
    if r.get('ingredients'):
        o['items'] = items(r)
    else:
        o['lines'] = split(r['ingredients_text'])
    return o


meals, shakes = [], []
for r in load('recipes.json')['recipes']:
    if set(r['age_bands']) <= KIDS:
        continue
    o = common(r)
    o.update(cuisine='' if r['cuisine'] == 'Starter set' else r['cuisine'], snack=r['meal'] == 'snack', serves=r['serves'], mins=r['minutes'], cost=r['cost_per_serving'])
    if 'diet' in r:
        o['diet'] = {'dairy': swaps(r['diet'], 'dairy_free'), 'veg': swaps(r['diet'], 'vegetarian'), 'vegan': swaps(r['diet'], 'vegan')}
        o['modes'] = {k: [v['kcal'], v['protein_g']] for k, v in r['goal_modes'].items()}
        o['fits'] = [x.lower() for x in r['fits']]
    meals.append(o)
for r in load('shakes.json')['shakes']:
    if set(r['age_bands']) <= KIDS:
        continue
    o = common(r)
    o.update(ages=r['age_bands'], goal=r['goal'], note=r.get('note', ''), creatine=r['creatine'], powder=r['protein_powder'], caffeine=r['caffeine'], dairyFree=r.get('dairy_free_swaps', []), vegan=r.get('vegan_swaps', []))
    shakes.append(o)

# our own recipes for diets and allergies the library has too few meals for
_spec = importlib.util.spec_from_file_location('more_meals', os.path.join(app, 'tools', 'more_meals.py'))
extra = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(extra)
m, s = extra.more()
known = {x['id']: x for x in meals + shakes + m + s}
# Phones keep a meal picture for good, so a picture that changed needs a new address: its number here goes up by one.
REDONE = os.path.join(app, 'src', 'data', 'redone.json')
redone = json.load(open(REDONE, encoding='utf-8'))


def changed(old, new):
    with Image.open(old) as o:
        return max(ImageStat.Stat(ImageChops.difference(o.convert('RGB'), new)).mean) > 8


for im in load('images/manifest.json')['images']:
    x = known.get(im['id'])
    if not x or im['status'] != 'final':
        continue
    dst = os.path.join(out, im['id'] + '.webp')
    f = os.path.join(src, 'images', im['file'])
    new, old = Image.open(f).convert('RGB').resize((560, 420), Image.LANCZOS), os.path.exists(dst)
    if not old or changed(dst, new):
        new.save(dst, 'WEBP', quality=72, method=6)
        if old:
            redone[im['id']] = redone.get(im['id'], 1) + 1
    x['pic'] = True
for f in os.listdir(out):
    if not known.get(f[:-5], {}).get('pic'):
        os.remove(os.path.join(out, f))
with open(REDONE, 'w', encoding='utf-8') as f:
    f.write(json.dumps(dict(sorted(redone.items()))) + '\n')
extra.write(meals + m, shakes + s)
print(len(meals), 'meals,', len(shakes), 'shakes,', sum('pic' in x for x in known.values()), 'pictures')

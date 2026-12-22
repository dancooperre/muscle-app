"""The forged badges between Dan's 21: more years and more workouts, drawn with the same generator.
Usage: python3 tools/badges-more.py <folder with generate_badges.py> <out folder>     (needs shapely)
To add one, add its number to COUNTS or YEARS here and to src/data/badgeart.ts."""
import os, sys
sys.path.insert(0, sys.argv[1])
from generate_badges import B, G, chev, heater, hexa, kite, mv, sc

# the digits the first 21 badges did not need, on the same grid as the others
G.setdefault('4', [[(.7, 1.72), (.7, 0), (0, 1.14), (1.14, 1.14)]])
G.setdefault('8', [[(.5, .72), (.25, .72), (.05, .5), (.05, .24), (.27, 0), (.73, 0), (.95, .24), (.95, .5), (.75, .72), (.25, .72), (0, .96), (0, 1.34), (.25, 1.6), (.75, 1.6), (1, 1.34), (1, .96), (.75, .72), (.5, .72)]])
G.setdefault('9', [[(.2, 1.6), (.75, 1.6), (1, 1.32), (1, .28), (.75, 0), (.25, 0), (0, .28), (0, .64), (.25, .9), (1, .9)]])

COUNTS = [2500, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000]
YEARS = [2, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 25, 30]
LOOKS = [('silver', 'sapphire'), ('gold', 'emerald'), ('platinum', 'violet'), ('gold', 'ruby'), ('diamond', 'night')]

def count(n, k):
    metal, field = LOOKS[k % len(LOOKS)]
    def draw(b):
        if n % 1000 == 0:
            b.glowc = metal
            b.wings((238, 222), metal, 6, -6, 56, 168, 84, 34, -44)
        for s in (1, -1): b.solid([(200+s*60,120),(200+s*134,150),(200+s*118,196),(200+s*140,236),(200+s*60,282)], metal, 7)
        b.crest(hexa(118), metal, field); b.word(str(n), 200, 200, 66, metal, maxw=172)
        if n % 1000 == 0: b.crown(200, 96, 104, 62, 'gold', 'ruby')
        else: b.solid(chev(200, 120, 54, 18, 10), 'gold', 3)
        b.solid(chev(200, 286, 74, 24, 13), 'gold', 4)
    return draw
def year(n, k):
    metal, field = LOOKS[k % len(LOOKS)]
    def draw(b):
        if n % 5 == 0:
            b.glowc = 'gold'; b.wings((238, 222), 'gold', 6, -6, 56, 168, 84, 34, -44)
        else: b.rays(200, 190, 140, metal, 14, 22, 112)
        b.crest(heater() if k % 2 else mv(sc(kite, .92), 0, 0), metal, field); b.word(str(n), 200, 180, 84, metal, wt=.4, maxw=104)
        if n % 5 == 0: b.crown(200, 92, 112, 66, 'gold', 'diamond')
        b.ribbon('YEARS', 288, 176, 42, metal, 'obsidian')
    return draw

out = sys.argv[2]; os.makedirs(out, exist_ok=True)
for id, draw, what in [(f'workouts-{n}', count(n, k), f'{n:,} workouts') for k, n in enumerate(COUNTS)] + [(f'years-{n}', year(n, k), f'{n} years') for k, n in enumerate(YEARS)]:
    for locked in (0, 1):
        b = B(id, 'forged', locked); b.locky = 330; draw(b)
        open(f'{out}/{id}{"-locked" if locked else ""}.svg', 'w').write(b.svg(what + (' (locked)' if locked else '')))

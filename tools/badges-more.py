"""The forged badges between Dan's 21: more years and more workouts, drawn with the same generator.
Usage: python3 tools/badges-more.py <folder with generate_badges.py> <out folder>     (needs shapely)
To add one, add its number to COUNTS, YEARS, BESTS or WEEKS here and to src/data/badgeart.ts."""
import os, sys
sys.path.insert(0, sys.argv[1])
from generate_badges import B, G, arch, ccw, chev, heater, hexa, inset, kite, mv, reg, sc

# the digits the first 21 badges did not need, on the same grid as the others
G.setdefault('4', [[(.7, 1.72), (.7, 0), (0, 1.14), (1.14, 1.14)]])
G.setdefault('8', [[(.5, .72), (.25, .72), (.05, .5), (.05, .24), (.27, 0), (.73, 0), (.95, .24), (.95, .5), (.75, .72), (.25, .72), (0, .96), (0, 1.34), (.25, 1.6), (.75, 1.6), (1, 1.34), (1, .96), (.75, .72), (.5, .72)]])
G.setdefault('9', [[(.2, 1.6), (.75, 1.6), (1, 1.32), (1, .28), (.75, 0), (.25, 0), (0, .28), (0, .64), (.25, .9), (1, .9)]])

G.setdefault('.', [[(0, 1.42), (0, 1.78)]])
G.setdefault('X', [[(0, 0), (1, 1.6)], [(1, 0), (0, 1.6)]])
G.setdefault('W', [[(0, -.12), (.25, 1.6), (.6, .6), (.95, 1.6), (1.2, -.12)]])
G.setdefault('K', [[(0, -.12), (0, 1.72)], [(1, 0), (0, .95)], [(.3, .7), (1, 1.72)]])

BESTS = [10, 25, 50, 100, 250, 500, 1000]
WEEKS = [4, 12, 26, 52, 104, 156, 208, 260, 312, 364, 416, 468, 520]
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

def bests(n, k):
    metal, field = [('bronze', 'night'), ('silver', 'emerald'), ('gold', 'sapphire'), ('gold', 'ruby'), ('platinum', 'violet'), ('diamond', 'night'), ('gold', 'magenta')][k]
    def draw(b):
        if n >= 100:
            b.glowc = metal; b.wings((238, 222), metal, 6, -6, 56, 168, 84, 34, -44)
        for i in (2, 1, 0): b.solid(chev(200, 112 + i * 26, 190 - i * 20, 66, 24), 'gold' if i == 0 else metal, 6)
        b.crest(mv(hexa(92), 0, 30), metal, field); b.word(str(n), 200, 230, 62, metal, maxw=128)
        b.starf(200, 66, 30, 'gold')
    return draw
def gain(p):
    metal, field, word = {50: ('silver', 'sapphire', '1.5X'), 100: ('gold', 'ruby', '2X'), 200: ('diamond', 'violet', '3X')}[p]
    def draw(b):
        if p > 50:
            b.glowc = metal; b.wings((238, 210), metal, 7, -40, 40, 176, 84, 34, -30)
        else: b.rays(200, 190, 146, metal, 14, 22, 116)
        b.barbell(200, 262, 330, 0, 'platinum', 'obsidian' if p < 200 else 'gold', 1.15)
        b.crest(mv(hexa(108), 0, -14), metal, field); b.word(word, 200, 186, 78, metal, maxw=150)
        if p > 50: b.crown(200, 86, 112, 64, 'gold', 'diamond' if p == 100 else 'ruby')
        b.solid(chev(200, 316, 90, 26, 14), 'gold', 4)
    return draw
def bigday(n):
    def draw(b):
        if n == 5: b.glowc = 'fire'
        b.flames(200, 250, 230 if n == 5 else 196, 118, 7, ('fire' if n == 3 else 'bluefire',), 60)
        b.crest(mv(sc(heater(), .84), 0, 34), 'gold' if n == 5 else 'bronze', 'obsidian'); b.word(str(n), 200, 236, 86, 'gold')
        for i in range(n): b.starf(200 + (i - (n - 1) / 2) * 42, 336 - abs(i - (n - 1) / 2) * 7, 22, 'gold')
    return draw
def breakthrough(b):
    b.glowc = 'gold'
    left = [(176, 96), (96, 142), (96, 258), (182, 306), (164, 252), (192, 214), (160, 172), (186, 134)]
    right = [(x + 24, y) for x, y in [(200, 90), (284, 142), (284, 258), (206, 310), (190, 254), (218, 216), (186, 174), (212, 136)]]
    b.rays(200, 200, 168, 'fire', 16, 24, 132)
    for part in (left, right): b.field(b.solid(part, 'silver', 9), 'sapphire', split=False)
    b.solid([(236, 40), (142, 214), (192, 214), (160, 356), (268, 176), (214, 176), (262, 40)], 'gold', 9)
def weeks(n, k):
    metal, field = [('bronze', 'emerald'), ('silver', 'sapphire'), ('gold', 'violet'), ('gold', 'ruby')][k] if k < 4 else LOOKS[k % len(LOOKS)]
    def draw(b):
        if n >= 52: b.glowc = metal
        b.laurel(200, 200, 138, metal, 8, 62, -58, 42, 19)
        b.crest(sc(reg(200, 190, 100, 8, -67.5), 1), metal, field); b.word(str(n), 200, 180, 72, metal, wt=.4, maxw=126)
        if n % 52 == 0: b.crown(200, 92, 104, 58, 'gold', 'sapphire')
        else: b.starf(200, 78, 28, 'gold')
        b.ribbon('WEEKS', 284, 176, 42, metal, 'obsidian')
    return draw
NEW = [(f'bests-{n}', bests(n, k), f'{n:,} new bests') for k, n in enumerate(BESTS)] + [(f'weeks-{n}', weeks(n, k), f'{n} steady weeks') for k, n in enumerate(WEEKS)]
NEW += [(f'gain-{p}', gain(p), t) for p, t in ((50, 'Half as strong again'), (100, 'Twice as strong'), (200, 'Three times as strong'))] + [(f'bigday-{n}', bigday(n), f'{n} bests in one day') for n in (3, 5)] + [('break', breakthrough, 'Breakthrough')]

out = sys.argv[2]; os.makedirs(out, exist_ok=True)
for id, draw, what in [(f'workouts-{n}', count(n, k), f'{n:,} workouts') for k, n in enumerate(COUNTS)] + [(f'years-{n}', year(n, k), f'{n} years') for k, n in enumerate(YEARS)] + NEW:
    for locked in (0, 1):
        b = B(id, 'forged', locked); b.locky = 330; draw(b)
        open(f'{out}/{id}{"-locked" if locked else ""}.svg', 'w').write(b.svg(what + (' (locked)' if locked else '')))

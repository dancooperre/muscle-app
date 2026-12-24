"""The forged badges between Dan's 21: more years and more workouts, drawn with the same generator.
Usage: python3 tools/badges-more.py <folder with generate_badges.py> <out folder>     (needs shapely)
To add one, add its number to COUNTS, YEARS, BESTS or WEEKS here and to src/data/badgeart.ts. Holidays are at the bottom."""
import math, os, sys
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

# ---------- holidays: one for each id in src/data/holidays.ts ----------
G.setdefault('B', [[(0, 0), (.75, 0), (.95, .22), (.95, .58), (.75, .78), (1, 1), (1, 1.36), (.78, 1.6), (0, 1.6), (0, 0), (.75, 0)], [(0, .78), (.75, .78)]])
G.setdefault('C', [[(1, .3), (.75, 0), (.25, 0), (0, .28), (0, 1.32), (.25, 1.6), (.75, 1.6), (1, 1.3)]])
G.setdefault('D', [[(0, 0), (.7, 0), (1, .32), (1, 1.28), (.7, 1.6), (0, 1.6), (0, 0), (.7, 0)]])
G.setdefault('I', [[(0, -.12), (0, 1.72)]])
G.setdefault('J', [[(1, -.12), (1, 1.32), (.75, 1.6), (.25, 1.6), (0, 1.32)]])
G.setdefault('L', [[(0, -.12), (0, 1.6), (.95, 1.6)]])
G.setdefault('U', [[(0, -.12), (0, 1.32), (.25, 1.6), (.75, 1.6), (1, 1.32), (1, -.12)]])
G.setdefault('V', [[(0, -.12), (.5, 1.6), (1, -.12)]])

def oval(cx, cy, rx, ry, n=28, top=1.0):
    "top < 1 makes the upper half narrower, like an egg"
    return [(cx + rx * (1 - (1 - top) * max(0, -math.sin(a))) * math.cos(a), cy + ry * math.sin(a)) for a in (2 * math.pi * i / n for i in range(n))]
def heart(cx, cy, r, n=36):
    pts = [(16 * math.sin(t) ** 3, -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in (2 * math.pi * (i + .5) / n for i in range(n))]
    return [(cx + x * r / 16, cy + y * r / 16) for x, y in pts]
def petals(b, cx, cy, r, n, mat, w):
    for i in range(n): b.blade((cx, cy), -90 + 360 * i / n, r, w, mat, 0, peak=.62)
def burst(b, cx, cy, r, mat, n=12, w=12):
    for i in range(n): b.blade((cx + r * .22 * math.cos(2 * math.pi * i / n), cy + r * .22 * math.sin(2 * math.pi * i / n)), 360 * i / n, r * (.8 if i % 2 == 0 else .56), w, mat, 0, peak=.7)
    b.starf(cx, cy, r * .24, 'gold')
def tag(b, word, metal='gold', w=196): b.ribbon(word, 300, w, 42, metal, 'obsidian')

def newyear(b):
    b.glowc = 'gold'; b.rays(200, 184, 158, 'gold', 20, 22, 126)
    b.crest(reg(200, 184, 104, 12, -75), 'silver', 'night'); burst(b, 200, 184, 78, 'gold')
    burst(b, 92, 104, 40, 'magenta', 10, 9); burst(b, 308, 104, 40, 'bluefire', 10, 9); tag(b, 'NEW YEAR')
def valentine(b):
    b.glowc = 'ruby'; b.wings((262, 190), 'platinum', 5, -34, 34, 112, 66, 30, -30)
    b.crest(heart(200, 190, 116), 'gold', 'ruby', 9, 7); b.barbell(200, 180, 150, 0, 'silver', 'gold', .95); tag(b, 'VALENTINE')
def patrick(b):
    b.glowc = 'emerald'; b.rays(200, 180, 150, 'gold', 16, 22, 118)
    b.solid([(192, 196), (208, 196), (220, 268), (204, 272)], 'emerald', 3)
    for a in (-90, 0, 90, 180):
        x, y = 200 + 56 * math.cos(math.radians(a)), 180 + 56 * math.sin(math.radians(a))
        r = math.radians(a + 90); q = [(x + (px * math.cos(r) - py * math.sin(r)), y + (px * math.sin(r) + py * math.cos(r))) for px, py in heart(0, 0, 50)]
        b.field(b.solid(q, 'gold', 5), 'emerald', split=False)
    b.gem(reg(200, 180, 20, 8), 'gold', .6); tag(b, 'LUCKY')
def easter(b):
    b.glowc = 'violet'
    for s in (1, -1):
        b.blade((200 + s * 30, 128), -90 + s * 14, 112, 46, 'platinum', s * 14, peak=.55); b.blade((200 + s * 31, 122), -90 + s * 14, 86, 22, 'magenta', s * 14, peak=.55, sil=False)
    egg = oval(200, 196, 92, 108, 30, .8); q = b.crest(egg, 'gold', 'violet', 9, 7)
    zig = [(200 + (i - 4) * 19, 190 + (11 if i % 2 else -11)) for i in range(9)]
    b.solid(zig + [(x, y + 18) for x, y in zig[::-1]], 'gold', 4, sil=False)
    for x in (164, 200, 236): b.gem(reg(x, 152, 11, 6), 'emerald', .5, False); b.gem(reg(x, 240, 11, 6), 'ruby', .5, False)
    tag(b, 'EASTER')
def mothers(b):
    b.glowc = 'magenta'; petals(b, 200, 178, 146, 12, 'magenta', 52); petals(b, 200, 178, 106, 12, 'platinum', 38)
    b.crest(reg(200, 178, 58, 10), 'gold', 'ruby', 6, 5); b.solid(heart(200, 180, 28), 'gold', 4, sil=False); tag(b, 'MOM', w=150)
def fathers(b):
    b.glowc = 'gold'; b.barbell(200, 226, 360, 0, 'silver', 'obsidian', 1.35)
    b.crest(mv(heater(), 0, -12), 'gold', 'sapphire'); b.starf(200, 178, 56, 'gold'); b.crown(200, 92, 116, 66, 'gold', 'ruby'); tag(b, 'DAD', w=150)
def memorial(b):
    b.laurel(200, 186, 138, 'gold', 9, 66, -60, 44, 19); b.crest(mv(sc(heater(), .84), 0, -18), 'silver', 'sapphire'); b.starf(200, 170, 52, 'platinum'); tag(b, 'MEMORIAL', 'silver')
def veterans(b):
    b.glowc = 'silver'; b.wings((236, 206), 'silver', 7, -36, 44, 172, 82, 32, -32)
    b.crest(mv(sc(kite, .92), 0, -14), 'gold', 'ruby'); b.starf(200, 172, 54, 'silver'); b.starf(200, 72, 26, 'gold'); tag(b, 'VETERANS', 'gold')
def juneteenth(b):
    b.glowc = 'ruby'; b.solid([q for i in range(24) for q in [(200 + (158 if i % 2 == 0 else 116) * math.cos(math.radians(-90 + 15 * i)), 184 + (158 if i % 2 == 0 else 116) * math.sin(math.radians(-90 + 15 * i)))]], 'silver', 7)
    b.crest(reg(200, 184, 102, 16), 'gold', 'ruby'); b.starf(200, 184, 72, 'platinum'); tag(b, 'JUNE 19')
def july4(b):
    b.glowc = 'bluefire'; burst(b, 104, 112, 72, 'ruby', 14, 13); burst(b, 296, 112, 72, 'bluefire', 14, 13); burst(b, 200, 70, 62, 'platinum', 14, 12)
    b.crest(mv(heater(), 0, 8), 'silver', 'sapphire')
    for i in range(3): b.solid([(144, 212 + i * 22), (256, 212 + i * 22), (250 - i * 6, 224 + i * 22), (150 + i * 6, 224 + i * 22)], 'ruby' if i % 2 == 0 else 'platinum', 2.5, sil=False)
    b.starf(200, 162, 44, 'gold'); tag(b, 'JULY 4')
def labor(b):
    b.barbell(200, 180, 350, 38, 'silver', 'bronze', 1.35); b.barbell(200, 180, 350, 142, 'silver', 'bronze', 1.35)
    gear = [(200 + (r + (0 if k in (0, 3) else 20)) * math.cos(math.radians(30 * i + 7.5 * k - 11)), 184 + (r + (0 if k in (0, 3) else 20)) * math.sin(math.radians(30 * i + 7.5 * k - 11))) for r in (92,) for i in range(12) for k in range(4)]
    b.solid(gear, 'gold', 6); b.crest(reg(200, 184, 80, 12), 'bronze', 'sapphire', 7, 6); b.starf(200, 184, 50, 'gold'); tag(b, 'LABOR', 'bronze')
def halloween(b):
    b.glowc = 'fire'; b.flames(200, 176, 150, 150, 7, w=54)
    b.solid([(188, 132), (182, 84), (206, 70), (216, 84), (208, 94), (214, 132)], 'emerald', 5)
    for x, rx in ((112, 50), (288, 50), (146, 56), (254, 56), (200, 60)): b.solid(oval(x, 204, rx, 82 if x != 200 else 88, 22), 'fire', 9)
    b.core = oval(200, 204, 138, 84)
    for s in (1, -1): b.solid([(200 + s * 26, 204), (200 + s * 78, 204), (200 + s * 62, 160)], 'ink', 1, sil=False)
    b.solid([(200, 208), (214, 228), (186, 228)], 'ink', 1, sil=False)
    b.solid([(116, 230), (146, 244), (158, 234), (172, 250), (200, 252), (228, 250), (242, 234), (254, 244), (284, 230), (258, 272), (232, 266), (220, 280), (180, 280), (168, 266), (142, 272)], 'ink', 1, sil=False)
    tag(b, 'HALLOWEEN')
def thanksgiving(b):
    b.glowc = 'fire'
    for mat, r, w in (('bronze', 178, 46), ('gold', 142, 40), ('ruby', 104, 34)):
        for i in range(9): b.blade((200, 210), -90 + (i - 4) * 23, r, w, mat, 0, peak=.72)
    b.crest(oval(200, 224, 58, 66), 'bronze', 'obsidian', 7, 5); b.solid(oval(200, 152, 30, 34, 20), 'bronze', 5)
    for s in (1, -1): b.solid(oval(200 + s * 12, 146, 6, 7, 10), 'platinum', 1.5, sil=False); b.solid(oval(200 + s * 12, 147, 3, 4, 8), 'ink', .5, sil=False)
    b.solid([(190, 158), (210, 158), (200, 176)], 'gold', 2.5, sil=False); b.blade((207, 160), 78, 34, 13, 'ruby', 20, sil=False)
    b.starf(200, 226, 32, 'gold'); tag(b, 'THANKS')
def xmaseve(b):
    b.glowc = 'platinum'; b.rays(200, 186, 150, 'platinum', 16, 18, 118); b.crest(reg(200, 186, 118, 12, -75), 'silver', 'night')
    b.solid([(126, 214), (134, 168), (160, 126), (204, 104), (252, 118), (286, 164), (268, 168), (246, 150), (262, 182), (274, 214)], 'ruby', 8)
    b.solid([(114, 210), (122, 200), (278, 200), (286, 210), (286, 232), (278, 242), (122, 242), (114, 232)], 'platinum', 6)
    b.gem(reg(284, 178, 22, 10), 'platinum', .6); b.starf(152, 100, 16, 'gold'); tag(b, 'XMAS EVE')
def christmas(b):
    b.glowc = 'gold'; b.wings((236, 214), 'gold', 6, -30, 40, 170, 84, 32, -32)
    b.solid([(184, 250), (216, 250), (220, 286), (180, 286)], 'bronze', 4)
    for cy, w, h in ((262, 216, 84), (208, 176, 78), (158, 132, 74)): b.solid([(200, cy - h), (200 + w / 2, cy - 8), (200 + w * .3, cy - 3), (200, cy + 6), (200 - w * .3, cy - 3), (200 - w / 2, cy - 8)], 'emerald', 8)
    for x, y, m in ((168, 238, 'ruby'), (214, 246, 'gold'), (244, 240, 'sapphire'), (186, 190, 'gold'), (222, 194, 'ruby'), (202, 142, 'sapphire'), (140, 246, 'gold')): b.gem(reg(x, y, 10, 8), m, .5, False)
    b.starf(200, 76, 40, 'gold'); b.core = [(200, 84), (308, 254), (92, 254)]; tag(b, 'CHRISTMAS')
def nye(b):
    b.glowc = 'violet'; burst(b, 86, 96, 46, 'magenta', 12, 10); burst(b, 314, 96, 46, 'gold', 12, 10)
    b.solid(reg(200, 186, 134, 24), 'gold', 8); b.crest(reg(200, 186, 118, 24), 'silver', 'violet', 7, 5)
    for i in range(12): a = math.radians(30 * i); b.gem(reg(200 + 88 * math.sin(a), 186 - 88 * math.cos(a), 9 if i % 3 else 14, 4), 'gold', .5, False)
    b.solid([(193, 196), (196, 114), (200, 104), (204, 114), (207, 196)], 'platinum', 3, sil=False); b.solid([(192, 188), (170, 134), (174, 130), (206, 182)], 'platinum', 3, sil=False)
    b.gem(reg(200, 186, 14, 8), 'ruby', .5, False); tag(b, 'DEC 31')
HOLIDAYS = [(newyear, "New Year's Day"), (valentine, "Valentine's Day"), (patrick, "St. Patrick's Day"), (easter, 'Easter Sunday'), (mothers, "Mother's Day"), (memorial, 'Memorial Day'), (juneteenth, 'Juneteenth'), (fathers, "Father's Day"), (july4, 'Fourth of July'), (labor, 'Labor Day'), (halloween, 'Halloween'), (veterans, 'Veterans Day'), (thanksgiving, 'Thanksgiving'), (xmaseve, 'Christmas Eve'), (christmas, 'Christmas Day'), (nye, "New Year's Eve")]

NEW = [(f'bests-{n}', bests(n, k), f'{n:,} new bests') for k, n in enumerate(BESTS)] + [(f'weeks-{n}', weeks(n, k), f'{n} steady weeks') for k, n in enumerate(WEEKS)]
NEW += [(f'gain-{p}', gain(p), t) for p, t in ((50, 'Half as strong again'), (100, 'Twice as strong'), (200, 'Three times as strong'))] + [(f'bigday-{n}', bigday(n), f'{n} bests in one day') for n in (3, 5)] + [('break', breakthrough, 'Breakthrough')] + [(f'holiday-{d.__name__}', d, f'Workout on {t}') for d, t in HOLIDAYS]

out = sys.argv[2]; os.makedirs(out, exist_ok=True)
for id, draw, what in [(f'workouts-{n}', count(n, k), f'{n:,} workouts') for k, n in enumerate(COUNTS)] + [(f'years-{n}', year(n, k), f'{n} years') for k, n in enumerate(YEARS)] + NEW:
    for locked in (0, 1):
        b = B(id, 'forged', locked); b.locky = 330; draw(b)
        open(f'{out}/{id}{"-locked" if locked else ""}.svg', 'w').write(b.svg(what + (' (locked)' if locked else '')))

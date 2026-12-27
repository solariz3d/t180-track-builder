# tools/blender/props_pits/gear.py: RACE CONTROL, THE PODIUM, THE TIMING TOWER, and what a team brings: near and far, on one sheet of pictures. app/home/world/areas/circuit_pits/ stands them.
#   node tools/hub-assets.cjs props_pits        (pits.py beside this says the rest)
# control, podium: x along the lane, the front at z 0 looking to -z, the middle at x 0. towertop, towerleg (one of four, turned a quarter each), board (its face to +z at 0, its foot at y 0): the tower's own middle.
# teamstand: as pits.py's pit wall. chest, workbench, tyres, jack, sheeted, awning: nose to +z, foot at 0. arm: hung over the lane, as the garage's front. The row's paint: chest, teamstand's roof, awning, sheeted's cloth, container.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _looks import *

hk.reset(); F = Family(hk.args()[0], 'gear'); ONLY = os.environ.get('HUB_ONLY', '').split()
TEAL, ORANGE, CREAM, BONE, OCHRE, WHITE = (.045, .215, .205), (.50, .150, .035), (.60, .505, .365), (.56, .52, .44), (.52, .275, .055), (.60, .585, .53)
between = lambda k, v, a, b, e=.012: k.mul(k.step(a - e, a + e, v), k.step(b + e, b - e, v))
runs = lambda top, deep, s=4.5: lambda k: k.mul(k.step(top - deep, top, k.xyz()[2]), k.step(.42, .66, k.noise(1, 5, k.at((s, s, .25)))))
FIRST, DEEP = 4.7, 18.0


# ---- race control: 28 m of it by the line. Glass that leans out over the lane stands in the code; here is all that holds it ----
def control():
    H = 14.0; pier = cast('cpier', band=lambda k: k.step(1.115, 1.10, k.xyz()[2]), paint=TEAL, foot=.7, wet=runs(4.4, 2.4)); wall = cast('cwall', (.42, .37, .30), None, band=lambda k: 1.0, paint=CREAM, foot=.3, wet=runs(8.2, 2.0, 3)); edge = cast('cedge', (.40, .365, .31), None, band=lambda k: between(k, k.xyz()[2], 4.42, 4.56), paint=ORANGE, foot=.01, wet=runs(4.72, .34))
    roof = cast('croof', (.40, .365, .31), 'x', foot=.01); fas = coat('cfascia', .55, OCHRE, .55, .01, .3); fr = black('cframe', .01, rust=.25); door = coat('cdoor', .5, (.22, .37, .45), .45, .7); bone = coat('crail', .75, BONE, .5, .01, .35); sign = coat('csign', .4, ORANGE, .5, .01, .2)
    q = [box((2 * H, 4.4, DEEP - 1), (0, 2.2, DEEP / 2 + .5), wall, .02)] + [box((.80, 4.4, 1.0), (x, 2.2, .5), pier, .035, seg=2) for x in (-H + .4, -6.4, 6.4, H - .4)] + [box((.86, .10, 1.06), (x, .05, .5), pier, .02) for x in (-H + .4, -6.4, 6.4, H - .4)]
    q += [box((11.9, .50, .2), (0, 3.55, .88), sign, .012)] + [box((.08, 3.2, .13), (-5.6 + i * 1.4, 1.6, .92), fr, .008) for i in range(9)] + [box((11.4, .08, .13), (0, y, .92), fr, .008) for y in (.06, 2.35, 3.24)] + [rod(.014, .5, (x, 1.12, .82), alloy('ctrim', .2, .5), 7) for x in (-.18, .18)]
    for s in sides: q += [box((5.8, .305, .04), (s * 10, .16 + i * .316, .94 + .004 * (i % 3)), door, .012) for i in range(12)] + [box((.09, 3.9, .12), (s * 10 + e * 2.94, 1.95, .92), fr, .01) for e in sides]
    q += [box((2 * H + .3, .30, DEEP + .15), (0, 4.55, DEEP / 2 - .075), edge, .02), box((2 * H + .28, .028, .05), (0, 4.386, -.15), edge, .004), box((2 * H, 8.3 - FIRST, DEEP - 2.1), (0, (8.3 + FIRST) / 2, DEEP / 2 + 1.05), wall, .01)]
    for s in sides:   # the raked cheeks, the frames in the glass that leans, the rail before it
        a, b = sorted((s * 6.6, s * H)); z = lambda y: .70 - (y - 5.35) * .39 - .06
        q += [plate([(2.2, FIRST), (.7, FIRST), (.7, 5.35), (.62, 5.42), (2.2, 5.42)], b - a, wall, .008, at=(a + b) / 2)] + [plate([(2.2, 5.4), (.66, 5.4), (-.45, 8.3), (2.2, 8.3)], .14, wall, .008, at=x) for x in (a + .07, b - .07)]
        q += [tube([(a + (b - a) * (.02 + i * .192), 5.40, z(5.40)), (a + (b - a) * (.02 + i * .192), 8.25, z(8.25))], .045, fr, 6) for i in range(6)] + [box((b - a - .1, .07, .09), ((a + b) / 2, y, z(y)), fr, .008, R(-21, 'X')) for y in (5.45, 8.14)]
        q += [tube([(a, y, .05), (b, y, .05)], r, bone, 7) for y, r in ((5.05, .017), (5.38, .017), (5.72, .028))] + [box((.045, 1.0, .045), (a + (b - a) * i / 4, FIRST + .5, .05), bone, .005) for i in range(5)]
    q += [box((2 * H + 1.2, .22, 23.5), (0, 8.41, 9.05), roof, .02)] + [box((2 * H + 1.3, .62, .10), (0, 8.59, z), fas, .012) for z in (-2.75, 20.85)] + [box((.10, .62, 23.5), (s * (H + .62), 8.59, 9.05), fas, .012) for s in sides] + [box((2 * H + 1.3, .03, .16), (0, 8.91, -2.75), alloy('ccap', .4, .01), .004)]
    q += [box((22, .07, .10), (0, y, DEEP + .03), fr, .006) for y in (5.86, 7.24)] + [box((.08, 1.38, .10), (-10.9 + i * 2.18, 6.55, DEEP + .03), fr, .006) for i in range(11)] + [box((2 * H, .22, 2.4), (0, 4.59, DEEP + 1.2), edge, .018)] + [box((.15, 4.46, .15), (-H + .1 + i * (2 * H - .2) / 4, 2.23, 20.2), bone, .012) for i in range(5)] + [box((4, .29, .04), (x, .16 + i * .30, DEEP + .02), door, .010) for x in (-9, 0, 9) for i in range(12)]
    q += [box((.10, .10, 12.4), (H + .04, y, 9), fr, .008) for y in (5.62, 7.78)] + [box((.10, 2.16, .10), (H + .04, 6.7, 2.9 + i * 2.03), fr, .008) for i in range(7)]
    F.make('control', q, (0, 0), 1024, [box((2 * H, 4.4, DEEP - 1), (0, 2.2, DEEP / 2 + .5), 'cwall', 0), box((2 * H, 3.6, DEEP - 2.1), (0, 6.5, DEEP / 2 + 1.05), 'cwall', 0), box((2 * H + .3, .30, DEEP + 2.4), (0, 4.55, DEEP / 2 + 1.1), 'cedge', 0), box((2 * H + 1.3, .62, 23.6), (0, 8.59, 9.05), 'cfascia', 0)] + [box((5.8, 3.8, .06), (s * 10, 1.95, .94), 'cdoor', 0) for s in sides] + [box((.8, 4.4, 1.0), (x, 2.2, .5), 'cpier', 0) for x in (-H + .4, -6.4, 6.4, H - .4)] + [box((7.4, .06, .06), (s * 10.3, 5.72, .05), 'crail', 0) for s in sides], ground=False, tight=.002, room=dict(cpier=1.6, cdoor=1.2, cfascia=1.2, croof=.45, cwall=.8))


def podium():
    c = cast('pslab', (.40, .365, .31), 'x', foot=.01, wet=runs(4.72, .3)); st = alloy('prail', .15, .01, .3); br = coat('pbracket', .7, BONE, .5, .01); board = coat('pboard', .45, CREAM, .5, .01, .2, bands=None); face = lambda n, col: coat(n, .35, col, .45, .01, .3); teal = face('pteal', TEAL); y0 = 4.70
    q = [box((12, .30, 4), (0, 4.55, -.25), c, .02)] + [plate([(-2.0, 4.40), (.05, 4.40), (.05, 3.30), (-.10, 3.30), (-2.0, 4.22)], .10, br, .008, at=x) for x in (-5.4, -1.9, 1.9, 5.4)] + [box((.22, .03, 2.0), (x, 4.385, -1.0), br, .004) for x in (-5.4, -1.9, 1.9, 5.4)]
    q += [tube([(-5.97, y, .0), (-5.97, y, -2.2), (5.97, y, -2.2), (5.97, y, .0)], r, st, 8, .10, 3) for y, r in ((5.62, .026), (5.36, .015), (5.10, .015))] + [box((.04, .95, .04), (-5.95 + i * 1.4875, y0 + .47, -2.2), st, .005) for i in range(9)]
    for x, h, m in ((0, .78, face('gold', (.55, .36, .05))), (1.9, .52, face('silver', (.40, .40, .39))), (-1.9, .34, face('bronze', (.30, .12, .055)))): q += [box((1.86, h, 1.2), (x, y0 + h / 2, .1), face('pwhite', WHITE), .015), box((1.90, .045, 1.24), (x, y0 + h + .012, .1), m, .008)]
    im_r = 2.35
    def sun(k):
        x, z = k.xyz()[0], k.xyz()[2]; r = k.do('SQRT', k.add(k.mul(x, x), k.mul(k.add(z, -5.2), k.add(z, -5.2)))); disc_ = k.mul(k.step(im_r + .01, im_r - .01, r), k.step(5.195, 5.205, z)); row = k.do('FRACT', k.mul(k.add(z, -5.2), 2.5)); on = k.mul(disc_, k.step(.735, .72, row))
        return [(k.mul(on, k.step(5.99, 6.0, z)), (.56, .36, .05)), (k.mul(on, between(k, z, 5.6, 6.0, .003)), ORANGE), (k.mul(on, k.step(5.6, 5.59, z)), (.40, .055, .035)), (k.step(5.20, 5.19, z), TEAL)]
    sunb = coat('sunset', .5, CREAM, .5, .01, .2, marks=sun)
    q += [box((9.2, 2.95, .07), (0, 6.475, 1.60), sunb, .008)] + [box((.05, 2.95, .10), (x, 6.475, 1.66), st, .004) for x in (-4.6, 0, 4.6)] + [box((9.3, .05, .12), (0, y, 1.60), st, .006) for y in (4.98, 7.96)] + [box((1.1, 2.2, .07), (s * 5.5, y0 + 1.1, 2.0), teal, .01) for s in sides]
    F.make('podium', q, (512, 1536), 512, [box((12, .30, 4), (0, 4.55, -.25), 'pslab', 0), box((9.2, 2.95, .07), (0, 6.475, 1.60), 'sunset', 0), box((12, .05, .05), (0, 5.62, -2.2), 'prail', 0)] + [box((1.86, h, 1.2), (x, y0 + h / 2, .1), 'pwhite', 0) for x, h in ((0, .78), (1.9, .52), (-1.9, .34))], ground=False, room=dict(sunset=1.6))


# ---- the timing tower: a desert water tower that carries the board ----
DECK, DRUM, RR = 21.4, (23.6, 29.4), 4.1
spread = lambda y: 4.6 - 1.5 * y / DECK


def tower():
    pale = coat('tleg', .95, (.52, .54, .50), .55, 1.5, .5); rod_ = coat('trod', 1.3, (.26, .10, .055), .7, 1.5); foot = cast('tfoot', foot=.5); st = alloy('tsteel', .7, 1.0); N = 4; lev = lambda i: .4 + i * (DECK - .4) / N; p = lambda a, b, y: (a * spread(y), y, b * spread(y))
    q = [box((1.5, .55, 1.5), (-spread(0), .175, -spread(0)), foot, .04, seg=2), box((.8, .06, .8), (-spread(0), .475, -spread(0)), st, .006), tube([p(-1, -1, .48), p(-1, -1, DECK / 2), p(-1, -1, DECK)], .23, pale, 14)] + [rod(.026, .16, (-spread(0) + a * .32, .56, -spread(0) + b * .32), st, 6) for a in sides for b in sides]
    for i in range(N):
        a0, b0, a1, b1 = p(-1, -1, lev(i)), p(1, -1, lev(i)), p(-1, -1, lev(i + 1)), p(1, -1, lev(i + 1)); q += [tube([a1, [(u + v) / 2 for u, v in zip(a1, b1)], b1], .11, pale, 10), tube([a0, [(u + v) / 2 + (.0) for u, v in zip(a0, b1)], b1], .030, rod_, 6), tube([b0, [(u + v) / 2 for u, v in zip(b0, a1)], a1], .030, rod_, 6)]
        q += [box((.34, .34, .035), [m + d for m, d in zip(a1, (.30, -.20, -.02))], pale, .006), rod(.14, .05, [(u + v) / 2 for u, v in zip(a0, b1)][:2] + [(a0[2] + b1[2]) / 2], st, 12, 'z')]
        for u, v in ((a0, b1), (b0, a1)): m = [s + (t - s) * .26 for s, t in zip(u, v)]; e = [s + (t - s) * .30 for s, t in zip(u, v)]; q.append(tube([m, e], .055, st, 6))
    F.make('towerleg', q, (1792, 0), 256, [tube([p(-1, -1, 0), p(-1, -1, DECK)], .25, 'tleg', 5)] + [tube([p(-1, -1, lev(i)), p(1, -1, lev(i))], .11, 'tleg', 3) for i in (1, 2, 3)] + [tube([p(-1, -1, lev(i)), p(1, -1, lev(i + 1))], .05, 'trod', 3) for i in range(N)], tight=.002, thin=.01)
    def staves(k):   # sixteen squares of black round the shoulder, half gone in the sun
        x, y, z = k.xyz(); a = k.mul(k.do('ARCTAN2', y, x), 32 / math.tau); col = k.do('PINGPONG', k.do('FLOOR', a), 1.0); row = k.step(DRUM[1] - .89, DRUM[1] - .87, z); sq = k.do('ABSOLUTE', k.add(col, k.mul(row, -1.0))); worn = k.step(.62, .55, k.add(k.mul(k.noise(5, 6), .7), k.mul(k.noise(1, 5, k.at((9, 9, .6))), .25)))
        return [(k.mul(sq, between(k, z, DRUM[1] - 1.5, DRUM[1] - .26, .01), worn), (.045, .043, .04)), (k.mul(k.step(.055, .02, k.mul(k.do('PINGPONG', k.mul(k.do('ARCTAN2', y, x), 16 / math.tau), .5), 1.6)), .55), (.16, .10, .07))]
    drum = coat('tdrum', 1.05, (.55, .55, .50), .55, .01, .3, marks=staves); hoop = coat('thoop', 1.4, (.24, .09, .05), .7, .01); hat = iron('that', 1.25, (.34, .27, .21), along='z'); deck = coat('tdeck', .9, OCHRE, .55, .01); bone = coat('trail', .8, BONE, .5, .01); hut = coat('thut', .6, CREAM, .5, .01); y0, y1 = DRUM
    q = [turned([(0, DECK - .02), (RR + 1.2, DECK - .02), (RR + 1.24, DECK - .12), (RR + 1.27, DECK - .12), (RR + 1.27, DECK + .16), (RR + 1.2, DECK + .16), (0, DECK + .15)], (0, 0, 0), deck, 40)] + [box((.09, .22, 2 * RR), (x, DECK - .13, 0), pale, .008) for x in (-2.4, 0, 2.4)]
    ring = lambda r, y, t, m, n=36: turned([(r - t, y - t), (r + t, y - t), (r + t, y + t), (r - t, y + t), (r - t, y - t)], (0, 0, 0), m, n); q += [ring(RR + 1.1, DECK + .16 + h, .022, bone) for h in (.38, .75, 1.12)] + [box((.045, 1.14, .045), ((RR + 1.1) * math.cos(a), DECK + .73, (RR + 1.1) * math.sin(a)), bone, .005, R(-math.degrees(a), 'Z')) for a in [i * math.tau / 20 for i in range(20)]]
    q += [turned([(1.9, DECK + .16), (1.9, DECK + 1.06)], (0, 0, 0), hut, 24), turned([(1.98, DECK + 1.92), (1.98, DECK + 2.22), (0, DECK + 2.26)], (0, 0, 0), hut, 24)] + [box((.07, .9, .07), (1.92 * math.cos(a), DECK + 1.5, 1.92 * math.sin(a)), black('tframe', .01), .006) for a in [i * math.tau / 12 for i in range(12)]] + [tube([(3.2 * math.cos(a), DECK + .16, 3.2 * math.sin(a)), ((RR - .3) * math.cos(a), y0 + .08, (RR - .3) * math.sin(a))], .10, pale, 9) for a in [(i + .5) * math.tau / 8 for i in range(8)]]
    q += [turned([(0, y0 - .02), (RR - .5, y0), (RR, y0 + .35), (RR, y0 + 2.0), (RR, y0 + 3.6), (RR, y1 - .02)], (0, 0, 0), drum, 48)] + [turned([(RR, y - .06), (RR + .045, y - .05), (RR + .045, y + .05), (RR, y + .06)], (0, 0, 0), hoop, 48) for y in (y0 + .42, y0 + 1.3, y0 + 2.3, y0 + 3.3, y1 - 1.62, y1 - .16)] + [box((.14, .16, .10), ((RR + .06) * math.cos(a), y, (RR + .06) * math.sin(a)), hoop, .01, R(-math.degrees(a), 'Z')) for a in (.4, 3.5) for y in (y0 + 1.3, y0 + 2.3, y0 + 3.3)]
    n = 16; q += [hk.mesh([P(RR * 1.11 * math.cos(a), y1 - .06 + .012 * (i % 2), RR * 1.11 * math.sin(a)), P(RR * 1.11 * math.cos(b), y1 - .06 + .012 * (i % 2), RR * 1.11 * math.sin(b)), P(.34 * math.cos(b), y1 + 2.5, .34 * math.sin(b)), P(.34 * math.cos(a), y1 + 2.5, .34 * math.sin(a))], [(0, 1, 2, 3)], hat) for i in range(n) for a, b in [(i * math.tau / n, (i + 1) * math.tau / n + .01)]] + [turned([(0, y1 - .08), (RR * 1.10, y1 - .08)][::-1], (0, 0, 0), hoop, 24)] + [tube([(RR * 1.115 * math.cos(a), y1 - .03, RR * 1.115 * math.sin(a)), (.36 * math.cos(a), y1 + 2.53, .36 * math.sin(a))], .035, hoop, 5) for a in [i * math.tau / n for i in range(n)]]
    q += [turned([(.36, y1 + 2.45), (.42, y1 + 2.50), (.40, y1 + 2.72), (.24, y1 + 2.92), (0, y1 + 2.98)], (0, 0, 0), hat, 14), rod(.035, 32.95 - y1 - 2.9, (0, (32.95 + y1 + 2.9) / 2, 0), st, 7), tube([(0, .5, 0), (0, DECK / 2, 0), (0, DECK, 0)], .40, iron('triser', 1.0, along='z'), 16)] + [ring(.44, y, .05, hoop, 16) for y in (5.6, 10.9, 16.1)]
    bk = lambda y: spread(y) + .45; q += [tube([(x, .3, bk(.3)), (x, DECK / 2, bk(DECK / 2)), (x, DECK + 1.2, bk(DECK + 1.2))], .026, st, 6) for x in (-.24, .24)] + [tube([(-.24, y, bk(y)), (.24, y, bk(y))], .013, st, 5) for y in [.6 + .32 * i for i in range(65)]]
    q += [tube([(.38 * math.cos(a), 3 + 1.2 * i, bk(3 + 1.2 * i) + .30 + .38 * math.sin(a)) for a in [j * math.tau / 10 for j in range(11)]], .014, st, 4) for i in range(16)] + [tube([(.38 * math.cos(a), 3, bk(3) + .30 + .38 * math.sin(a)), (.38 * math.cos(a), 21, bk(21) + .30 + .38 * math.sin(a))], .010, st, 4) for a in (0, 1.05, 2.1, 3.14)]
    F.make('towertop', q, (1024, 0), 768, [turned([(RR - .5, y0), (RR, y0 + .4), (RR, y1)], (0, 0, 0), 'tdrum', 14), turned([(RR * 1.1, y1 - .06), (0, y1 + 2.8)], (0, 0, 0), 'that', 14), turned([(0, DECK - .1), (RR + 1.27, DECK - .1), (RR + 1.27, DECK + .16), (0, DECK + .16)], (0, 0, 0), 'tdeck', 14), rod(1.9, 2.1, (0, DECK + 1.2, 0), 'thut', 8), rod(.42, DECK, (0, DECK / 2, 0), 'triser', 6), box((2 * RR, .04, .04), (0, DECK + 1.28, 0), 'trail', 0)], ground=False, tight=.002, room=dict(tdrum=1.8, tsteel=.4, triser=.6, that=.9))


def board():
    W, Hh = 10.7, 12.2; b, h, f, e = glass('bpanel', (.026, .025, .024), .10), coat('bhead', .5, TEAL, .45, .01, .3), alloy('bframe', .7, .01), coat('bedge', .7, OCHRE, .5, .01); q = []
    for i in range(4):
        for j in range(8): q.append(box((W / 4 - .05, 1.24, .04), (-W / 2 + (i + .5) * W / 4, .88 + j * 1.29, .11), b, .006))
    q += [box((W, Hh, .10), (0, Hh / 2, .02), b, 0), box((W + .02, 1.24, .07), (0, Hh - .68, .115), h, .010), box((W - .2, .03, .05), (0, Hh - 1.34, .15), f, .004)] + [box((W + .14, .11, .32), (0, y, .02), e, .010) for y in (.03, Hh - .02)] + [box((.10, Hh, .30), (s * W / 2, Hh / 2, .02), e, .010) for s in sides] + [box((W - .3, .022, .04), (0, .24 + j * 1.29, .135), f, .003) for j in range(9)]
    q += [box((.14, Hh - .2, .16), (x, Hh / 2, -.12), f, .008) for x in (-4.4, -1.5, 1.5, 4.4)] + [box((W - .2, .14, .12), (0, y, -.25), f, .008) for y in (.6, 4.2, 8, 11.6)] + [tube([(x, y, -.2), (x, y, -2.6)], .06, f, 7) for x in (-3.1, 3.1) for y in (.5, 6.0, 11.7)] + [tube([(x, .5, -2.4), (x, 6.0, -.3)], .035, f, 6) for x in (-3.1, 3.1)]
    F.make('board', q, (0, 1536), 512, [box((W, Hh, .24), (0, Hh / 2, .02), 'bpanel', 0), box((W, 1.24, .08), (0, Hh - .68, .115), 'bhead', 0)], ground=False)


# ---- a team's place on the platform: a desk, a bench, a roof that keeps the sun off the clocks ----
def teamstand():
    st, top, wood, w = alloy('sframe', .35, .8), coat('sroof', .55, foot=.01, dust=.6), timber('sdesk', 'x', painted=0.0), coat('swhite', .35, WHITE, .5, .01, .3); z, y = 9.5, .35; dk = black('sblack', .01); gl = glass('sglass', (.02, .03, .032))
    q = [tube([(x, y, z + .4), (x, y + 2.72, z + .4)], .035, st, 9) for x in (-2.4, 0, 2.4)] + [tube([(x, y, z + 1.6), (x, y + 2.40, z + 1.6)], .035, st, 9) for x in (-2.4, 0, 2.4)] + [box((.18, .015, .18), (x, y + .01, z + d), st, .003) for x in (-2.4, 0, 2.4) for d in (.4, 1.6)] + [tube([(-2.4, y + h, z + d), (2.4, y + h, z + d)], .024, st, 7) for h, d in ((2.66, .4), (2.33, 1.6), (.30, 1.0))] + [tube([(x, y + 2.72, z + .05), (x, y + 2.30, z + 2.1)], .026, st, 7) for x in (-2.4, 0, 2.4)]
    lean = math.degrees(math.atan2(.35, 1.95)); q += [box((5.24, .028, 2.02), (0, 2.985, z + 1.07), top, .008, R(lean, 'X'))] + [box((.035, .03, 2.0), (-2.4 + i * .6, 3.005, z + 1.07), top, .006, R(lean, 'X')) for i in range(9)] + [box((5.2, .30, .035), (0, 2.96, z + .06), w, .008)]
    q += [box((4.8, .70, .03), (0, y + 1.33, z + .36), top, .008)] + [box((4.8, .035, .16), (0, y + 1.02, z + .47 + i * .17), wood, .005) for i in range(3)] + [box((4.6, .04, .115), (0, y + .74, z + 1.12 + i * .125), wood, .006) for i in range(3)] + [tube([(x, y, z + 1.38), (x, y + .70, z + 1.34), (x, y + .70, z + 1.10), (x, y, z + 1.06)], .020, st, 7, .06, 3) for x in (-2, -.7, .7, 2)]
    for x in (-1.7, -.7, .9): q += [box((.62, .42, .10), (x, y + 1.28, z + .50), dk, .015, R(6, 'X'), 2), box((.53, .33, .012), (x, y + 1.285, z + .554), gl, .004, R(6, 'X')), box((.30, .02, .16), (x, y + 1.05, z + .62), dk, .006)]
    q += [box((.24, .015, .32), (.12, y + 1.05, z + .64), w, .002, R(12, 'Z')), rod(.04, .11, (1.7, y + 1.10, z + .6), w, 12), rod(.055, .07, (2.1, y + 1.08, z + .62), dk, 12)] + [tube([(1.55 + .10 * math.cos(a), y + 1.055 + .02 * abs(math.sin(a)), z + .78 + .05 * math.sin(a)) for a in [j * math.tau / 10 for j in range(11)]], .012, dk, 5)] + [box((1.0, .62, .02), (-2.0, .9, z + .22), dk, .006, R(-4, 'X'))]
    F.make('teamstand', q, (0, 1024), 512, [box((5.24, .04, 2.02), (0, 2.985, z + 1.07), 'sroof', 0, R(lean, 'X')), box((4.8, .7, .04), (0, y + 1.33, z + .36), 'sroof', 0), box((4.8, .05, .5), (0, y + 1.02, z + .64), 'sdesk', 0), box((4.6, .05, .36), (0, y + .74, z + 1.24), 'sdesk', 0)] + [box((.07, 2.5, .07), (x, y + 1.3, z + d), 'sframe', 0) for x in (-2.4, 2.4) for d in (.4, 1.6)], room=dict(sframe=.7))


# ---- in a garage ----
def tools():
    c, d, t, r = coat('chest', .28, foot=.25, rough=.30), black('chestdark', .3), chrome('chestpull', .1, .2), rubber('caster', .2); q = [box((1.2, .84, .54), (0, .56, 0), c, .014, seg=2), box((1.23, .035, .57), (0, .995, 0), r, .008)]
    q += [box((1.12, h - .014, .016), (0, y, .278), c, .005) for y, h in ((.21, .15), (.36, .15), (.51, .15), (.65, .13), (.775, .12), (.89, .11))] + [box((1.06, .018, .022), (0, y + h / 2 - .028, .294), t, .006, seg=2) for y, h in ((.21, .15), (.36, .15), (.51, .15), (.65, .13), (.775, .12), (.89, .11))]
    q += [box((.72, .32, .34), (-.15, 1.17, -.06), c, .012, seg=2)] + [box((.66, .088, .014), (-.15, 1.075 + i * .098, .115), c, .004) for i in range(3)] + [box((.60, .014, .018), (-.15, 1.10 + i * .098, .128), t, .005) for i in range(3)] + [tube([(.60, .62, .20), (.70, .62, .20), (.70, .62, -.20), (.60, .62, -.20)], .014, t, 7, .04, 3)]
    for x in (-.5, .5):
        for z in (-.2, .2): q += [rod(.058, .035, (x, .058, z), r, 14, 'x'), box((.05, .07, .07), (x, .105, z), d, .006)]
    q += [box((.30, .09, .16), (.38, 1.055, .04), d, .01), tube([(.24, 1.02, .16), (.05, 1.025, .20), (-.08, 1.02, .19)], .010, t, 6), rod(.045, .16, (.46, 1.09, -.16), coat('can', .3, (.10, .17, .34), .4, .1), 12)]
    F.make('chest', q, (1024, 1280), 384, [box((1.2, .84, .56), (0, .56, 0), 'chest', 0), box((.72, .34, .34), (-.15, 1.17, -.06), 'chest', 0)], room=dict(chestdark=.6))
    w, s, g = timber('benchtop', 'x', ((.075, .050, .034), (.30, .22, .15))), coat('benchleg', .5, (.13, .17, .16), .5, .5), timber('pegs', 'x', ((.20, .15, .10), (.42, .33, .23))); tl = chrome('benchtool', .35, .01); red, blue, ye = (coat(n, .3, v, .4, .1) for n, v in (('binred', (.40, .04, .03)), ('visepaint', (.05, .13, .28)), ('binyellow', (.50, .32, .045))))
    q = [box((3, .055, .145), (0, .90, -.30 + i * .15), w, .008) for i in range(5)] + [box((.06, .87, .06), (x, .435, z), s, .006) for x in (-1.4, 0, 1.4) for z in (-.3, .3)] + [box((2.9, .03, .56), (0, .30, 0), s, .006), box((2.86, .06, .04), (0, .84, .32), s, .005), box((3, .92, .025), (0, 1.70, -.36), g, .004)] + [box((.05, .92, .04), (x, 1.42, -.385), s, .004) for x in (-1.45, 0, 1.45)]
    for i in range(9): L = .16 + .035 * i; x = -1.3 + i * .135; q += [box((.022, L, .010), (x, 2.02 - L / 2, -.335), tl, .004), turned([(.012, -.006), (.030, -.006), (.030, .006), (.012, .006), (.012, -.006)], (x, 2.03, -.335), tl, 10, 'z'), turned([(.010, -.006), (.026, -.006), (.026, .006), (.010, .006), (.010, -.006)], (x, 2.02 - L, -.335), tl, 10, 'z')]
    q += [tube([(.25 + i * .16, 2.04, -.33), (.25 + i * .16, 1.86, -.33)], .010, tl, 6) for i in range(4)] + [tube([(.25 + i * .16, 1.86, -.33), (.25 + i * .16, 1.74, -.33)], .020, red, 8) for i in range(4)] + [box((.05, .10, .03), (1.05, 2.0, -.33), tl, .008), tube([(1.05, 2.0, -.33), (1.05, 1.70, -.33)], .015, w, 7), turned([(.10, -.008), (.13, -.008), (.13, .008), (.10, .008), (.10, -.008)], (1.30, 1.86, -.335), rubber('beltr', .01), 18, 'z')]
    q += [box((.16, .06, .22), (1.1, .96, .12), blue, .012), box((.15, .11, .07), (1.1, 1.04, .05), blue, .012), box((.15, .11, .07), (1.1, 1.04, .22), blue, .012), rod(.016, .26, (1.1, 1.0, .34), tl, 8, 'z'), rod(.008, .18, (1.1, 1.0, .46), tl, 6, 'x'), box((.42, .18, .26), (-.62, 1.02, .02), ye, .014), tube([(-.76, 1.11, .02), (-.70, 1.17, .02), (-.54, 1.17, .02), (-.48, 1.11, .02)], .010, tl, 6)]
    q += [rod(.075, .20, (.32, 1.03, -.12), red, 14), rod(.05, .14, (.50, 1.00, -.10), ye, 12), box((.52, .26, .40), (-.7, .45, 0), s, .012), box((.40, .30, .36), (.65, .47, .02), g, .008), box((.34, .012, .26), (.05, .935, .14), coat('rag', 0.0, (.36, .09, .06), .9, .01, .1), .004, R(18, 'Z'))]
    F.make('workbench', q, (1408, 1280), 384, [box((3, .055, .75), (0, .90, 0), 'benchtop', 0), box((3, .92, .03), (0, 1.70, -.36), 'pegs', 0), box((2.9, .04, .56), (0, .30, 0), 'benchleg', 0)] + [box((.06, .87, .6), (x, .435, 0), 'benchleg', 0) for x in (-1.4, 1.4)])
    # one racing tyre on its rim lying flat, the top one of a pile; and one with nothing in it for the rest
    r, al = rubber('slick', .25), alloy('rim', .1, .01, .3); prof = [(.20, .015), (.255, .0), (.300, .008), (.328, .035), (.335, .075), (.335, .195), (.328, .235), (.300, .262), (.255, .270), (.20, .255)]; tyre = lambda: turned(prof, (0, 0, 0), r, 30)
    q = [tyre(), turned([(.20, .255), (.205, .262), (.185, .262), (.178, .20), (.05, .185), (.05, .205), (0, .205)], (0, 0, 0), al, 30), turned([(.20, .015), (.178, .06), (.178, .20)], (0, 0, 0), al, 24)] + [box((.13, .02, .045), (.112 * math.cos(a), .196, .112 * math.sin(a)), al, .006, R(-math.degrees(a), 'Z')) for a in [i * math.tau / 5 for i in range(5)]] + [rod(.010, .02, (.035 * math.cos(a), .21, .035 * math.sin(a)), black('nut', .01), 6) for a in [i * math.tau / 4 for i in range(4)]]
    F.make('wheel', q, (1792, 1280), 256, [turned([(.18, .02), (.30, .0), (.335, .05), (.335, .22), (.30, .27), (.18, .25), (0, .20)], (0, 0, 0), 'slick', 10)])


def jack_arm():
    r, d, t = coat('jack', .35, (.42, .045, .03), .35, .1), black('jackdark', .1), chrome('jackbar', .15, .1); q = [plate([(-.40, .06), (.36, .06), (.40, .10), (.34, .17), (-.10, .20), (-.40, .16)], .022, r, .005, at=s * .15) for s in sides] + [box((.30, .02, .62), (0, .08, -.04), r, .004), rod(.055, .10, (0, .24, .27), t, 16), rod(.070, .02, (0, .30, .27), d, 16)]
    q += [plate([(-.12, .12), (.28, .19), (.30, .23), (-.12, .19)], .10, r, .006), rod(.045, .26, (0, .15, -.22), t, 12, 'z'), tube([(0, .16, -.34), (0, 1.0, -1.0)], .017, t, 8), rod(.022, .34, (0, 1.0, -1.0), d, 10, 'x'), tube([(0, .30, -.45), (0, .72, -.78)], .024, d, 8)] + [rod(.065, .06, (s * .19, .065, z), d, 14, 'x') for s in sides for z in (-.32, .33)]
    F.make('jack', q, (1792, 256), 256, [box((.36, .14, .8), (0, .12, 0), 'jack', 0), tube([(0, .16, -.34), (0, 1.0, -1.0)], .02, 'jackbar', 3)])
    a, y, h = alloy('armbeam', .25, .01), coat('armend', .4, (.50, .32, .045), .45, .01), rubber('armhose', .01); q = [box((.12, .20, 4.4), (2.2, 3.21, -1.9), a, .012), box((.16, .012, 4.4), (2.2, 3.315, -1.9), a, .003), box((.24, .34, .05), (2.2, 3.30, .28), a, .008), tube([(2.2, 3.98, .24), (2.2, 3.32, -2.8)], .016, a, 7), rod(.05, .16, (2.2, 3.98, .22), a, 8, 'z'), box((.28, .05, 1.24), (2.2, 3.08, -3.2), a, .008), box((.17, .27, .32), (2.2, 3.21, -4.05), y, .014, seg=2)]
    q += [tube([(2.2, 3.10, -3.8), (2.27, 2.7, -3.82), (2.30, 2.2, -3.80), (2.22, 1.72, -3.76)], .013, h, 6), box((.06, .13, .06), (2.21, 1.66, -3.76), y, .012), tube([(2.13, 3.10, -3.5), (2.04, 2.75, -3.52), (2.06, 2.3, -3.48), (2.14, 2.7, -3.40), (2.17, 3.10, -3.38)], .011, h, 5)] + [tube([(2.29, 3.24, z), (2.30, 3.20, z - .5), (2.29, 3.24, z - 1.0)], .012, h, 5) for z in (.1, -.9, -1.9)]
    F.make('arm', q, (1792, 512), 256, [box((.12, .22, 4.4), (2.2, 3.21, -1.9), 'armbeam', 0), box((.17, .27, .32), (2.2, 3.21, -4.05), 'armend', 0)], ground=False)


def cloth():
    """A racing car asleep under its dust sheet, nose to +z: the sheet hangs from what is under it."""
    c = canvas('sheetcloth'); r = rubber('sheettyre', .3); top = [(-2.28, .62), (-2.05, .93), (-1.45, .98), (-1.0, 1.10), (-.55, 1.27), (.10, 1.27), (.50, 1.12), (.95, .86), (1.75, .74), (2.15, .60), (2.34, .42)]
    def high(z):
        for (a, p), (b, q_) in zip(top, top[1:]):
            if z <= b: t = max(0, min(1, (z - a) / (b - a))); return p + (q_ - p) * t * t * (3 - 2 * t)
        return top[-1][1]
    n, m = 56, 34; vs, fs = [], []
    for i in range(n + 1):
        z = -2.36 + 4.74 * i / n; h = high(z); end = max(0, abs(z - .0) - 2.10) / .26; wide = .92 * (1 - .20 * min(1, end) ** 2)
        for j in range(m + 1):
            u = -1 + 2 * j / m; a = abs(u); s = 1 if u > 0 else -1; cab = max(0, 1 - ((z + .3) / 1.15) ** 2)
            if a < .62: t = a / .62; x = s * wide * t * .985; y = h - (h - .80) * cab * max(0, t - .62) ** 1.1 * 2.2 - .10 * t ** 4   # over the roof and down on to the wings
            else: t = (a - .62) / .38; drop = .13 + .035 * math.sin(z * 5.3 + s) + .02 * math.sin(z * 13); base = h - (h - .80) * cab * .38 ** 1.1 * 2.2 - .10; x = s * (wide * .985 + .035 * math.sin(t * math.pi) + .05 * t + .020 * t * math.sin(z * 17 + s * 2) + .012 * t * math.sin(z * 41)); y = base + (drop - base) * t
            if min(1, end) > .5: y = min(y, h)
            if i in (0, n): y = drop if a >= .62 else .16 + .02 * math.sin(x * 13)
            vs.append(P(x, max(.10, y), z + (.03 * math.sin(x * 11) if i in (0, n) else 0)))
    for i in range(n):
        for j in range(m): a = i * (m + 1) + j; fs.append((a, a + 1, a + m + 2, a + m + 1))
    ob = hk.mesh(vs, fs, c)
    if ob.data.polygons[(n // 2) * m + m // 2].normal.z < 0: ob.data.flip_normals()
    q = [ob] + [rod(.32, .24, (s * .80, .32, z), r, 18, 'x') for s in sides for z in (-1.42, 1.40)]
    f = hk.mesh([P(x, y, z) for z, h, w in ((-2.3, .62, .75), (-1.9, .95, .92), (-.8, 1.22, .92), (.3, 1.2, .92), (1.0, .86, .92), (2.3, .45, .74)) for x, y in ((-w, .14), (-w, min(h, .80)), (-w * .62, h), (w * .62, h), (w, min(h, .80)), (w, .14))], [(i * 6 + j, i * 6 + j + 1, i * 6 + j + 7, i * 6 + j + 6) for i in range(5) for j in range(5)] + [(5, 4, 3, 2, 1, 0), (30, 31, 32, 33, 34, 35)], 'sheetcloth')
    if f.data.polygons[12].normal.z < 0: f.data.flip_normals()
    F.make('sheeted', q, (1536, 768), 512, [f], angle=70, room=dict(sheettyre=.5))


def awning():
    c, st, w = canvas('awncloth'), alloy('awnpole', .3, .5), canvas('awnedge'); a, b, h, t = 5, 7, 3.0, 4.4; q = []
    n, m = 10, 20
    for s in sides:   # each cloth hangs a little between its poles
        vs = [P(s * (a + .3) * (1 - i / n), h + (t - h) * i / n - .10 * math.sin(math.pi * i / n) - .05 * abs(math.sin(math.tau * j / m)) * (1 - i / n), -b - .3 + (2 * b + .6) * j / m) for i in range(n + 1) for j in range(m + 1)]; o = hk.mesh(vs, [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)], c)
        if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
        u = o.copy(); u.data = o.data.copy(); bpy.context.scene.collection.objects.link(u); u.data.flip_normals(); u.data.transform(T((0, 0, -.012))); q += [o, u]
        k = 28; e = [P(s * (a + .3 + .02 * math.sin(j * 1.9)), h - .05 * abs(math.sin(math.tau * j / k)) - y, -b - .3 + (2 * b + .6) * j / k) for y in (0.0, .36) for j in range(k + 1)]; f1 = [(j, j + 1, k + 2 + j, k + 1 + j) for j in range(k)]; q += [hk.mesh(e, f1, w), hk.mesh([v + P(s * -.006, 0, 0) for v in e], [tuple(reversed(f)) for f in f1], w)]
    q += [tube([(x, .02, z), (x, h, z)], .038, st, 10) for x in (-a, a) for z in (-b, 0, b)] + [box((.24, .018, .24), (x, .01, z), st, .003) for x in (-a, a) for z in (-b, 0, b)] + [tube([(-a, h, z), (0, t - .06, z), (a, h, z)], .026, st, 8) for z in (-b, 0, b)] + [tube([(x, h if x else t - .06, -b), (x, h if x else t - .06, b)], .024, st, 8) for x in (-a, 0, a)] + [tube([(-a, h, z), (a, h, z)], .018, st, 7) for z in (-b, 0, b)] + [tube([(s * a, 1.7, z), (s * (a + 1.1), .02, z + d)], .007, st, 4) for s in sides for z, d in ((-b, -.6), (b, .6))]
    F.make('awning', q, (512, 1024), 512, [plate([(-a - .3, h), (0, t), (a + .3, h), (0, t - .04)], 2 * b + .6, 'awncloth', 0, axis='z')] + [box((.07, h, .07), (x, h / 2, z), 'awnpole', 0) for x in (-a, a) for z in (-b, 0, b)] + [box((.03, .36, 2 * b + .6), (s * (a + .3), h - .18, 0), 'awnedge', 0) for s in sides], room=dict(awnpole=.5))


def container():
    c, d = coat('box', 1.0, foot=.5, dust=.6), black('boxdark', .2); L, H, W = 12.2, 2.6, 2.44; q = [box((L - .06, .03, W - .06), (0, H - .02, 0), c, .003), box((L, .02, W), (0, .12, 0), d, 0)]
    def wave(n, long, place):   # a wall with a square wave pressed in it
        prof = []; s = long / n
        for i in range(n): x = -long / 2 + i * s; prof += [(x, 0), (x + s * .30, 0), (x + s * .42, -.036), (x + s * .72, -.036), (x + s * .84, 0)]
        prof.append((long / 2, 0)); vs = [place(x, y, o) for y in (.14, H - .10) for x, o in prof]; k = len(prof); o = hk.mesh(vs, [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)], c); return o
    a = wave(44, L - .2, lambda x, y, o: P(x, y, W / 2 - .01 + o)); b = wave(44, L - .2, lambda x, y, o: P(-x, y, -W / 2 + .01 - o)); e = wave(9, W - .2, lambda x, y, o: P(-L / 2 + .02 - o, y, x)); q += [a, b, e]
    for z in sides: q += [box((L, .13, .07), (0, y, z * (W / 2 - .03)), c, .010) for y in (.085, H - .065)] + [box((.10, H - .1, .10), (x * (L / 2 - .05), H / 2, z * (W / 2 - .05)), c, .010) for x in sides] + [box((.18, .12, .17), (x * (L / 2 - .08), y, z * (W / 2 - .07)), d, .012) for x in sides for y in (.06, H - .06)]
    x = L / 2; q += [box((.05, H - .26, W / 2 - .12), (x - .04, H / 2, s * (W / 4 - .035)), c, .008) for s in sides] + [box((.018, .10, W / 2 - .16), (x - .012, y, s * (W / 4 - .035)), c, .006) for s in sides for y in (.55, 1.3, 2.05)] + [rod(.018, H - .2, (x + .02, H / 2, z), alloy('boxbar', .8, .4), 8) for z in (-.85, -.25, .25, .85)] + [box((.03, .05, .34), (x + .035, 1.15, z), 'boxbar', .006) for z in (-.68, .42)] + [box((.08, .13, W - .1), (x - .03, y, 0), c, .01) for y in (.085, H - .065)]
    F.make('container', q, (1024, 1664), 384, [box((L, H, W), (0, H / 2, 0), 'box', 0)])


for n, job in dict(control=control, podium=podium, tower=tower, board=board, teamstand=teamstand, tools=tools, jack_arm=jack_arm, cloth=cloth, awning=awning, container=container).items():
    if not ONLY or n in ONLY: job()
F.write()

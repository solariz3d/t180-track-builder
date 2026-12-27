# tools/blender/props_spans/spans.py: THE DRIFT TRACK'S PADDOCK AND THE IRONWORK OF THE RACE CIRCUIT'S BRIDGE, near and far, on one sheet of pictures. app/home/world/areas/drift_paddock/ and circuit_bridge/ stand them.
#   node tools/hub-assets.cjs props_spans        writes spans.glb, spans_c.dds, spans_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye)
# In each place's own metres, y up. dbay: one garage of 5.5 m, its middle at x 0, its front at z 0 looking to -z, 7.2 m deep. dclub: over three of them, x 0 the clubhouse's middle, y 0 the garages' floor, z as dbay's.
# dtower: its middle at 0. dgate: 7 m wide, its beam's face to -z. tyrepack, wallblock, jtower, dhut: what stands beside both tracks. dshade: 8.18 m of the parking's roof, its low edge at z 0, the high one at 5.4. tyreshop: as dbay. iron: the bridge's steel, the frame of areas/circuit_bridge/shape.js, level (the road's fall is the code's).
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_pits'))
from _looks import *

hk.reset(); F = Family(hk.args()[0], 'spans'); ONLY = os.environ.get('HUB_ONLY', '').split()
TEAL, WHITE, RED = (.035, .235, .225), (.60, .575, .515), (.42, .055, .035)
between = lambda k, v, a, b, e=.012: k.mul(k.step(a - e, a + e, v), k.step(b + e, b - e, v))
runs = lambda top, deep, s=4.5: lambda k: k.mul(k.step(top - deep, top, k.xyz()[2]), k.step(.42, .66, k.noise(1, 5, k.at((s, s, .25)))))


# ---- the drift track's garages: painted blocks, a lintel with the blue-green band the numbers stand on, a flat roof that comes out over the doors ----
def garages():
    w = cast('dwall', (.42, .38, .31), None, band=lambda k: 1.0, paint=WHITE, foot=.9, wet=runs(4.2, 1.6), soot=.25); b = coat('dband', .5, TEAL, .5, .01, .3); r = cast('droof', (.44, .41, .35), 'x', foot=.01, wet=runs(4.5, .3, 7)); g = cast('dgravel', (.36, .30, .235), None, foot=.01); t, d, o = alloy('dtrim', .5, .5), black('ddark', .3), coat('dpipe', 1.0, (.42, .44, .42), .5, 1.0)
    q = [box((.50, 4.2, .5), (s * 2.5, 2.1, .25), w, .02) for s in sides] + [box((.20, 4.2, 6.7), (s * 2.65, 2.1, 3.85), w, .01) for s in sides] + [box((5.5, .90, .34), (0, 3.75, .17), w, .012), box((5.5, 4.2, .22), (0, 2.1, 7.09), w, .01), box((5.48, .56, .05), (0, 3.88, -.02), b, .008), box((5.5, .03, .07), (0, 3.585, -.022), t, .004)]
    q += [box((5.5, .24, 9.2), (0, 4.33, 2.6), r, .02), box((5.44, .02, 8.9), (0, 4.445, 2.65), g, 0), box((5.5, .07, .12), (0, 4.47, -1.95), t, .008), box((5.3, .10, .10), (0, 4.16, -1.2), r, .01)] + [box((.14, .18, 1.85), (s * 2.5, 4.13, -.98), r, .01) for s in sides]
    q += [tube([(-2.62, 4.2, -.10), (-2.62, .45, -.10), (-2.62, .30, -.22)], .042, o, 9, .06, 3)] + [rod(.052, .06, (-2.62, y, -.10), o, 9) for y in (3.4, 1.9, .7)] + [box((.20, .11, .16), (2.45, 3.30, -.09), d, .01), rod(.06, .05, (2.45, 3.22, -.10), t, 12), box((.16, .22, .07), (2.48, 1.45, -.035), t, .01), tube([(2.48, 1.56, -.03), (2.48, 3.22, -.03)], .011, t, 6)] + [box((.30, .20, .04), (-1.4 + i * 1.4, 3.98, 7.22), d, .006) for i in range(3)]
    F.make('dbay', q, (0, 0), 640, [box((.50, 4.2, .5), (s * 2.5, 2.1, .25), 'dwall', 0) for s in sides] + [box((.20, 4.2, 6.7), (s * 2.65, 2.1, 3.85), 'dwall', 0) for s in sides] + [box((5.5, .9, .34), (0, 3.75, .17), 'dwall', 0), box((5.5, 4.2, .22), (0, 2.1, 7.09), 'dwall', 0), box((5.48, .56, .05), (0, 3.88, -.02), 'dband', 0), box((5.5, .24, 9.2), (0, 4.33, 2.6), 'droof', 0)], tight=.003, room=dict(dgravel=.5, dband=1.4))
    # the tyre shop at their end
    s_ = cast('swall', (.42, .38, .31), None, band=lambda k: 1.0, paint=TEAL, foot=.9, wet=runs(3.8, 1.2), soot=.45)
    q = [box((1.0, 3.8, .3), (-3.3, 1.9, .15), s_, .02), box((2.2, 3.8, .3), (2.7, 1.9, .15), s_, .02), box((7.6, .9, .3), (0, 3.35, .15), s_, .012), box((7.6, 3.8, .2), (0, 1.9, 6.1), s_, .01)] + [box((.2, 3.8, 5.9), (s * 3.7, 1.9, 3.2), s_, .01) for s in sides] + [box((8.2, .20, 7.0), (0, 3.92, 2.7), r, .02), box((8.2, .05, .10), (0, 4.03, -.80), t, .008), box((1.5, .9, .04), (2.75, 1.75, .0), d, .008), box((1.62, .05, .12), (2.75, 1.28, -.03), t, .006)] + [box((.05, .9, .05), (2.0 + i * .5, 1.75, -.02), t, .006) for i in range(4)]
    q += [rod(.05, 1.6, (-3.55, 1.0, -.2), t, 10), box((.5, 1.1, .45), (3.35, .55, -.35), coat('compressor', .6, (.13, .20, .33), .45, .4), .05, seg=3), rod(.20, .75, (2.85, .36, -.40), 'compressor', 16, 'x')]
    F.make('tyreshop', q, (640, 0), 512, [box((7.6, 3.8, 6.2), (0, 1.9, 3.1), 'swall', 0), box((8.2, .2, 7.0), (0, 3.92, 2.7), 'droof', 0)], tight=.003)


# ---- the clubhouse over three of them: a roof on thin posts, frames for the glass (the code has the glass), boards underfoot, tables, the stair at its end ----
def club():
    r = cast('kroof', (.46, .43, .37), 'x', foot=.01, wet=runs(7.7, .3, 7)); f = black('kframe', .01, rust=.2); st = alloy('krail', .3, .01); wd = timber('kdeck', 'z', ((.17, .115, .075), (.42, .31, .205))); tb = timber('ktable', 'x', ((.20, .135, .085), (.46, .34, .23))); cl = canvas('kcloth'); sl = cast('kstep', foot=.4); y = 4.46
    q = [box((16.6, .26, 8), (-.2, 7.54, 3.6), r, .02), box((16.64, .06, .10), (-.2, 7.70, -.40), st, .008), box((16.2, .05, 7.6), (-.2, 7.38, 3.6), timber('ksoffit', 'z', ((.30, .22, .145), (.52, .42, .29))), .004)]
    q += [box((.08, 2.9, .10), (-7.2 + i * 1.6, y + 1.45, 2.10), f, .006) for i in range(10)] + [box((.10, 2.9, .08), (s * 7.2, y + 1.45, 2.1 + i * 1.65), f, .006) for s in sides for i in range(4)] + [box((14.5, h, .11), (0, yy, 2.10), f, .006) for h, yy in ((.10, y + .06), (.06, y + 1.05), (.10, y + 2.85))] + [box((.11, h, 5), (s * 7.2, yy, 4.6), f, .006) for s in sides for h, yy in ((.10, y + .06), (.06, y + 1.05), (.10, y + 2.85))] + [tube([(x, y, 2.04), (x, 7.4, 2.04)], .045, st, 9) for x in (-7.1, -2.4, 2.4, 7.1)]
    q += [box((.135, .035, 3.75), (-7.95 + i * .1475, y + .02, .05), wd, .005) for i in range(108)] + [tube([(-8, y + h, -1.75), (8, y + h, -1.75)], t, st, 7) for h, t in ((1.05, .026), (.72, .013), (.40, .013))] + [tube([(s * 8, y + h, -1.75), (s * 8, y + h, 1.9)], t, st, 7) for s in (-1,) for h, t in ((1.05, .026), (.72, .013), (.40, .013))] + [box((.045, 1.05, .045), (-8 + i * 2, y + .52, -1.75), st, .005) for i in range(9)]
    for i, x in enumerate((-5.4, -.9, 3.6)):
        q += [box((1.4, .04, .19), (x, y + .76, -.42 + j * .2), tb, .008) for j in range(4)] + [box((1.4, .04, .24), (x, y + .46, s * .72 - .1), tb, .008) for s in sides] + [tube([(x + e * .5, y + .04, s * .78 - .1), (x + e * .5, y + .74, s * .15 - .1)], .022, st, 6) for e in sides for s in sides] + [tube([(x, y, -.1), (x, y + 2.75, -.1)], .025, st, 8)]
        for n in range(8):
            a, b = n * math.tau / 8, (n + 1) * math.tau / 8; p = lambda a, r_, h: P(x + r_ * math.cos(a), y + h, -.1 + r_ * math.sin(a)); e = [p(a, 1.5, 2.12), p(b, 1.5, 2.12), P(x, y + 2.72, -.1)]; m = (a + b) / 2; mid = p(m, .80, 2.36); lo = p(m, 1.42, 2.06)
            q += [hk.mesh([e[0], lo, mid, e[1], e[2]], [(0, 2, 1), (1, 2, 3), (0, 4, 2), (3, 2, 4)][::1], cl), hk.mesh([e[0], lo, mid, e[1], e[2]], [(1, 2, 0), (3, 2, 1), (2, 4, 0), (4, 2, 3)], cl)]
    for i in range(16): q.append(box((1.0, .05, .30), (8.65, .20 + i * .285, 6.2 - i * .32), sl, .01))
    q += [plate([(6.45, .05), (6.15, .05), (1.25, 4.42), (1.55, 4.42)], .035, st, .004, at=8.65 + s * .53) for s in sides] + [tube([(8.65 + .53, .2 + h, 6.3), (8.65 + .53, 4.46 + h, 1.4)], t, st, 7) for h, t in ((1.0, .024), (.55, .013))] + [box((.04, 1.0, .04), (9.18, .70 + i * 1.42, 6.2 - i * 1.6), st, .005) for i in range(4)]
    F.make('dclub', q, (1152, 0), 896, [box((16.6, .26, 8), (-.2, 7.54, 3.6), 'kroof', 0), box((16, .05, 3.7), (0, y + .02, .05), 'kdeck', 0), box((16, .05, .05), (0, y + 1.05, -1.75), 'krail', 0)] + [box((.1, 2.9, .1), (x, y + 1.45, 2.1), 'kframe', 0) for x in (-7.2, -2.4, 2.4, 7.2)] + [turned([(1.5, 0), (0, .6)], (x, y + 2.12, -.1), 'kcloth', 8) for x in (-5.4, -.9, 3.6)], ground=False, tight=.002, room=dict(kroof=.6, ksoffit=.7, kstep=.8))


# ---- the timing tower: a shaft poured in lifts, a painted stripe, a room of glass on a slab ----
def dtower():
    stripe = lambda k: k.mul(between(k, k.xyz()[0], -1.25, -.75), between(k, k.xyz()[2], 1.4, 10.9), k.step(.5, .6, k.xyz()[1])); c = cast('tshaft', (.43, .395, .33), 'x', band=stripe, paint=RED, foot=1.3, wet=runs(12, 5)); s_ = cast('tslab', (.44, .41, .35), 'x', foot=.01, wet=runs(12.3, .3)); f, st, d = black('troomframe', .01), alloy('troom', .4, .01), coat('tdoor', .7, TEAL, .4, .6)
    q = [box((3.8, 3.0 - .02, 3.8), (0, 1.5 + i * 3, 0), c, .025, seg=2) for i in range(4)] + [box((3.7, .04, 3.7), (0, 3 * i, 0), 'tslab', 0) for i in (1, 2, 3)] + [box((5.4, .28, 5.4), (0, 12.15, 0), s_, .025), box((6, .30, 6), (0, 14.98, 0), s_, .025), box((6.04, .05, .08), (0, 15.14, -3), st, .006), box((6.04, .05, .08), (0, 15.14, 3), st, .006)]
    q += [box((.09, 2.5, .09), (-2.4 + i * 1.6, 13.55, s * 2.4), f, .006) for i in range(4) for s in sides] + [box((.09, 2.5, .09), (s * 2.4, 13.55, -.8 + i * 1.6), f, .006) for i in range(2) for s in sides] + [box((4.9, .08, .11), (0, h, s * 2.4), f, .006) for h in (12.35, 13.2, 14.75) for s in sides] + [box((.11, .08, 4.9), (s * 2.4, h, 0), f, .006) for h in (12.35, 13.2, 14.75) for s in sides]
    q += [box((.96, 2.12, .06), (1.0, 1.10, -1.91), d, .01), box((1.1, .10, .16), (1.0, 2.24, -1.94), s_, .01)] + [box((.50, .9, .05), (1.0, y, -1.90), f, .006) for y in (4.4, 7.4)] + [box((.62, .07, .14), (1.0, y - .5, -1.94), s_, .008) for y in (4.4, 7.4)] + [box((2.24, 1.24, .12), (.6, 9.6, -1.93), f, .02)]
    q += [tube([(x, .4, 2.12), (x, 13.2, 2.12)], .022, st, 6) for x in (-.24, .24)] + [tube([(-.24, .7 + i * .32, 2.12), (.24, .7 + i * .32, 2.12)], .012, st, 5) for i in range(39)] + [rod(.035, 4, (1.2, 17.1, 1.2), st, 8), box((1.0, .025, .025), (1.2, 18.2, 1.2), st, 0), box((.7, .025, .025), (1.2, 18.6, 1.2), st, 0)] + [tube([(s * 2.62, 12.3 + h, -2.62), (s * 2.62, 12.3 + h, 2.62)], .016, st, 6) for s in sides for h in (.5, 1.0)]
    F.make('dtower', q, (0, 640), 640, [box((3.8, 12, 3.8), (0, 6, 0), 'tshaft', 0), box((5.4, .28, 5.4), (0, 12.15, 0), 'tslab', 0), box((6, .30, 6), (0, 14.98, 0), 'tslab', 0)] + [box((.1, 2.5, .1), (a * 2.4, 13.55, b * 2.4), 'troomframe', 0) for a in sides for b in sides], tight=.002)


# ---- the gate over a lane, and the roof of panels over the parking ----
def lanes():
    p, c, t = coat('gpaint', .7, TEAL, .5, 1.0), cast('gfoot', foot=.4), alloy('gtrim', .6, .4); q = [box((7.7, .90, .06), (0, 5.05, z), p, .008) for z in (-.12, .12)] + [box((7.76, .08, .32), (0, y, 0), p, .012) for y in (4.60, 5.50)] + [box((.08, .92, .30), (s * 3.86, 5.05, 0), p, .01) for s in sides]
    for s in sides:
        q += [box((.10, 5.2, .10), (s * 3.5 + a * .15, 2.0, b * .15), p, .012) for a in sides for b in sides] + [box((.90, 1.15, .90), (s * 3.5, -.03, 0), c, .03, seg=2), box((.46, .03, .46), (s * 3.5, .56, 0), t, .004)]
        for i in range(6): y0, y1 = .62 + i * .66, 1.28 + i * .66; e = 1 if i % 2 else -1; q += [tube([(s * 3.5 - e * .13, y0, b * .155), (s * 3.5 + e * .13, y1, b * .155)], .014, p, 5) for b in sides] + [tube([(s * 3.5 + a * .155, y0, -e * .13), (s * 3.5 + a * .155, y1, e * .13)], .014, p, 5) for a in sides] + [box((.32, .035, .32), (s * 3.5, y1, 0), p, .005)]
        q += [plate([(s * 3.30, 4.58), (s * 2.55, 4.58), (s * 3.30, 3.85)], .03, p, .004, axis='z')] + [rod(.013, .06, (s * 3.5 + a * .18, .58, b * .18), t, 6) for a in sides for b in sides]
    F.make('dgate', q, (640, 512), 512, [box((7.7, .95, .3), (0, 5.05, 0), 'gpaint', 0)] + [box((.38, 5.2, .38), (s * 3.5, 2.0, 0), 'gpaint', 0) for s in sides] + [box((.9, 1.15, .9), (s * 3.5, -.03, 0), 'gfoot', 0) for s in sides], room=dict(gfoot=.8))
    def cells(k): x, y = k.xyz()[0], k.xyz()[1]; e = lambda v, n: k.do('PINGPONG', k.mul(v, n), .5); g = k.do('MINIMUM', k.mul(e(x, 6.0), 1 / 6.0), k.mul(e(y, 6.0), 1 / 6.0)); h = k.do('PINGPONG', k.mul(x, 30.0), .5); return [(k.step(.006, .003, g), (.20, .21, .22)), (k.mul(k.step(.06, .02, h), .4), (.16, .17, .19))]
    pv = coat('panel', 0.0, (.010, .016, .036), .12, .01, .55, chips=0.0, marks=cells); a, bk = alloy('panelframe', .2, .01, .2), coat('panelback', .1, (.42, .42, .40), .55, .01, .1, chips=0.0); st = alloy('shadesteel', .7, 1.0, .4); L = 8.18; up = lambda z: 2.75 + .95 * z / 5.4; lean = -math.degrees(math.atan2(.95, 5.4)); deep = math.hypot(5.4, .95); q = []
    for i in range(4):
        for j in range(3): x, z = -L / 2 + (i + .5) * L / 4, (j + .5) * 5.4 / 3; m = R(lean, 'X'); q += [box((L / 4 - .05, .012, deep / 3 - .05), (x, up(z) + .012, z), pv, 0, m), box((L / 4 - .05, .010, deep / 3 - .05), (x, up(z) - .018, z), bk, 0, m)] + [box((L / 4 - .012, .044, .030), (x, up(z + s * (.9 - .02)), z + s * (.9 - .02)), a, .003, m) for s in sides] + [box((.030, .044, deep / 3 - .012), (x + s * (L / 8 - .02), up(z), z), a, .003, m) for s in sides]
    q += [box((L, .13, .07), (0, up(z) - .10, z), st, .008, R(lean, 'X')) for z in (.5, 2.7, 4.9)] + [box((.09, .18, deep - .3), (-L / 2 + .06, up(2.7) - .25, 2.7), st, .008, R(lean, 'X'))]
    for z, h in ((.6, up(.6) - .32), (4.8, up(4.8) - .32)): q += [box((.14, h, .14), (-L / 2 + .06, h / 2, z), st, .01), box((.34, .02, .34), (-L / 2 + .06, .03, z), st, .004), box((.18, .55, .18), (-L / 2 + .06, .30, z), coat('shadefoot', .4, (.52, .33, .05), .5, .5), .01)]
    F.make('dshade', q, (640, 1024), 512, [plate([(0, 2.70), (5.4, 3.65), (5.4, 3.70), (0, 2.75)], L, 'panel', 0), box((.14, 2.8, .14), (-L / 2 + .06, 1.4, .6), 'shadesteel', 0), box((.14, 3.3, .14), (-L / 2 + .06, 1.65, 4.8), 'shadesteel', 0)], room=dict(panelback=.7))


# ---- beside both tracks, in the frames of areas/circuit/parts.js (the track at -z, the ground at 0, a foot .6 under it): a pack of tyres, 4 m of wall; and by the drift track the judges' tower and a lane's hut ----
def track():
    def hit(k):   # where cars have been: the paint rubbed through to rubber in long smears, off altogether on the tread's middle here and there, grey dust over it
        z = k.xyz()[2]; tread = k.do('PINGPONG', k.add(z, .6 * T_), T_ / 2 * 1.0); smear = k.step(.50, .62, k.noise(3, 5, k.at((.9, 1, 5.5)))); bare = k.step(.56, .66, k.noise(7, 4)); return [(k.mul(bare, .85), (.030, .028, .026)), (k.mul(smear, .75), (.040, .036, .034)), (k.mul(k.step(.45, .8, k.noise(2, 3)), .30), (.42, .30, .20)), (k.mul(k.step(.012, .0, tread), .7), (.02, .018, .016))]
    T_ = .21; p, b, hole = coat('tpaint', .0, None, .74, .45, .8, chips=2.2, marks=hit), rubber('tyre', .5), black('tyrehole', .1); q = []; T_, N = .21, 5; jit = lambda i: (.016 * math.sin(i * 7.3), .016 * math.cos(i * 4.1))
    prof = [(.262, .003), (.318, .045), (.318, .165), (.262, .207)]
    for n, x in enumerate((-2 / 3, 0, 2 / 3)):
        for z, m, turn in ((-.33, p, 0), (.33, b, 3)):
            q.append(turned([(.27, -.6), (.30, .0), (.0, .0)], (x, 0, z), m, 8))
            for i in range(N): dx, dz = jit(n * 5 + i + turn); q.append(turned(prof, (x + dx, i * T_, z + dz), m, 10 if m == p else 8))
            q += [turned([(.262, .0), (.185, -.012), (.175, -.10)], (x, N * T_ - .003, z), m, 10), turned([(.178, .0), (.0, .0)], (x, N * T_ - .10, z), hole, 10)]
    F.make('tyrepack', q, (0, 1280), 512, [box((2, 1.65, .62), (0, .225, -.33), 'tpaint', 0), box((2, 1.65, .62), (0, .225, .33), 'tyre', 0)], tight=.004)
    scuff = lambda k: k.mul(k.step(.62, .80, k.noise(2, 4, k.at((.7, 1, 5.0)))), between(k, k.xyz()[2], .18, .72, .1)); c = cast('wblock', (.42, .39, .33), None, band=scuff, paint=(.045, .042, .04), foot=.35, wet=runs(1.0, .5, 9)); d = black('wslot', .2); st = alloy('wlift', .9, .4)
    prof2 = [(-.25, -.6), (-.25, .08), (-.16, .3), (-.09, .985), (-.075, 1.0), (.075, 1.0), (.09, .985), (.16, .3), (.25, .08), (.25, -.6)]
    q = [plate(prof2, 3.98, c, .006)] + [box((.34, .09, .52), (x, .035, 0), d, 0) for x in (-1.1, 1.1)] + [tube([(x - .09, .99, 0), (x - .07, 1.045, 0), (x + .07, 1.045, 0), (x + .09, .99, 0)], .009, st, 6) for x in (-1.2, 1.2)] + [box((.012, .5, .10), (s * 1.985, .55, 0), d, 0) for s in sides]
    F.make('wallblock', q, (0, 1792), 256, [plate([(-.2, -.6), (-.1, 1), (.1, 1), (.2, -.6)], 3.98, 'wblock', 0)], tight=.003)
    band = lambda k: between(k, k.xyz()[2], 7.8, 8.3); t = cast('jshaft', (.45, .415, .345), 'x', band=band, paint=TEAL, foot=1.1, wet=runs(9, 4)); s_ = cast('jslab', (.44, .41, .35), 'x', foot=.01, wet=runs(9.3, .3)); f, m = black('jframe', .01), coat('jsteel', .8, (.40, .42, .40), .5, .6); w = coat('jroof', .5, WHITE, .5, .01, .5)
    q = [box((3.2, 10, 3.2), (0, 4, 0), t, .03, seg=2), box((6.6, .30, 6.6), (0, 9.15, 0), s_, .025), box((7, .30, 7), (0, 11.975, 0), w, .02), box((7.06, .06, 7.06), (0, 12.13, 0), m, .01)] + [box((.10, 2.5, .10), (-2.8 + i * 1.4, 10.55, s * 2.8), f, .006) for i in range(5) for s in sides] + [box((.10, 2.5, .10), (s * 2.8, 10.55, -1.4 + i * 1.4), f, .006) for i in range(3) for s in sides] + [box((5.7, .07, .12), (0, h, s * 2.8), f, .005) for h in (9.34, 10.2, 11.76) for s in sides] + [box((.12, .07, 5.7), (s * 2.8, h, 0), f, .005) for h in (9.34, 10.2, 11.76) for s in sides]
    q += [tube([(a * 3.2, 9.3 + h, b * 3.2), (a * 3.2, 9.3 + h, -b * 3.2)], r, m, 7) for a, b in ((-1, 1), (1, 1)) for h, r in ((1.0, .025), (.55, .013))] + [tube([(3.2, 9.3 + h, s * 3.2), (-3.2, 9.3 + h, s * 3.2)], r, m, 7) for s in sides for h, r in ((1.0, .025), (.55, .013))] + [box((.045, 1.0, .045), (a * 3.2, 9.8, b * 1.6), m, .005) for a in sides for b in (-2, -1, 0, 1, 2)] + [box((.045, 1.0, .045), (b * 1.6, 9.8, a * 3.2), m, .005) for a in sides for b in (-1, 0, 1)]
    q += [box((.62, 1.0, .05), (0, y, -1.61), f, .006) for y in (3.2, 5.6)] + [box((.8, .08, .16), (0, y - .56, -1.66), s_, .008) for y in (3.2, 5.6)] + [tube([(-1.35, 9.0, -1.66), (-1.35, .2, -1.66)], .045, m, 8)]
    for k in range(4):   # the stair: a landing at each turn, treads between two strings, a rail
        y, e = 2.2 * k, 1 if k % 2 else -1; q += [box((1.2, .05, .62), (2.3, y + 2.16, -e * 1.30), m, .006)] + [box((.40, .035, .24), (2.3, y + .22 * (i + 1) - .02, e * (1.18 - i * .262)), m, .004) for i in range(9)] + [tube([(2.3 + s * .22, y + .08, e * 1.42), (2.3 + s * .22, y + 2.14, -e * 1.02)], .032, m, 6) for s in sides] + [tube([(2.3 + s * .24, y + .95, e * 1.42), (2.3 + s * .24, y + 3.05, -e * 1.02)], .017, m, 6) for s in sides] + [tube([(2.88, y + 2.18 + h, -1.6), (2.88, y + 2.18 + h, 1.6)], .016, m, 6) for h in (.5, 1.0)] + [box((.8, .07, .07), (2.0, y + 2.10, s * 1.3), m, .005) for s in sides] + [box((.05, 2.2, .05), (2.88, y + 1.1, s * 1.6), m, .006) for s in sides]
    F.make('jtower', q, (512, 1536), 512, [box((3.2, 10, 3.2), (0, 4, 0), 'jshaft', 0), box((6.6, .3, 6.6), (0, 9.15, 0), 'jslab', 0), box((7, .35, 7), (0, 11.975, 0), 'jroof', 0)] + [box((.1, 2.5, .1), (a * 2.8, 10.55, b * 2.8), 'jframe', 0) for a in sides for b in sides] + [box((.6, .1, 3.2), (2.3, 2.2 * (k + 1) - .1, 0), 'jsteel', 0) for k in range(4)], tight=.002)
    h = cast('hwall', (.45, .41, .335), None, band=lambda k: 1.0, paint=(.52, .45, .33), foot=.9, wet=runs(2.8, 1.2)); r = coat('hroof', 1.0, TEAL, .5, .01, .8); dr = coat('hdoor', .8, TEAL, .5, .5); gen = coat('hgen', .8, (.22, .24, .22), .5, .6)
    q = [box((6, 3.4, 3.2), (0, 1.1, 0), h, .02), box((6.5, .12, 3.7), (0, 2.86, 0), r, .02), box((6.56, .16, .05), (0, 2.90, -1.86), r, .01), box((6.56, .16, .05), (0, 2.90, 1.86), r, .01), box((1.0, 2.04, .06), (-.6, 1.02, -1.61), dr, .01), box((1.2, .12, .14), (-.6, 2.12, -1.63), h, .01), box((1.1, .8, .05), (1.6, 1.55, -1.61), f, .006), box((1.24, .06, .14), (1.6, 1.12, -1.65), h, .008), box((.05, .8, .06), (1.6, 1.55, -1.63), m, .005), rod(.03, .10, (-.25, 1.0, -1.67), m, 8, 'z'), box((.22, .14, .18), (-.6, 2.42, -1.68), f, .01)]
    q += [box((2.2, 2.4, 2.2), (5, .7, 0), gen, .03, seg=2), box((2.3, .08, 2.3), (5, 1.92, 0), gen, .02)] + [box((1.5, .05, .04), (5, .7 + i * .12, -1.115), f, .004) for i in range(7)] + [tube([(5.6, 1.9, .5), (5.6, 2.5, .5), (5.6, 2.62, .8)], .06, m, 9, .08, 3), tube([(3.0, .5, .6), (3.45, .2, .6), (3.9, .5, .6)], .03, f, 6)]
    F.make('dhut', q, (1024, 1664), 384, [box((6, 3.4, 3.2), (0, 1.1, 0), 'hwall', 0), box((6.5, .2, 3.7), (0, 2.9, 0), 'hroof', 0), box((2.2, 2.4, 2.2), (5, .7, 0), 'hgen', 0)], tight=.003)


# ---- the ironwork of the bridge: every bar ends short of the knot, between the two riveted plates that take it. Nothing runs through anything ----
SPAN, DROP, NP, X, TOP, CROWN, FACE, WAY = 62.0, 15.0, 12, 4.8, -1.55, -3.95, 43.4, 7.2
ATS, SIDE = {}, 2048


def strips():
    """What a bar wears: 4 m of a riveted box, all four faces round, in three makes; and a knot's plate, 1.5 by 1.3 m, full of rivets."""
    look = lambda n, r: coat(n, r, (.40, .425, .395), .58, .01, .35, chips=1.2)
    for n, (w, h, at, px) in dict(chord=(.62, .70, (1152, 896), 512), bar=(.34, .34, (1664, 896), 384), flat=(.16, .20, (1664, 1280), 256)).items():
        m = look('iron_' + n, .85); q = [box((w, h, 4.0), (0, 0, 0), m, .012)]; e = .018
        if n != 'flat':
            q += [box((w + .012, .075, 4.0), (0, s * (h / 2 - .037), 0), m, .004) for s in sides] + [box((.075, h + .012, 4.0), (s * (w / 2 - .037), 0, 0), m, .004) for s in sides] + [box((w + .03, h + .03, .34), (0, 0, 1.0), m, .006)]
            q += [turned([(0, 0), (e, 0), (e * .7, .010), (0, .014)], (s * (w / 2 + .006), t * (h / 2 - .037), -1.9 + i * .2), m, 6, 'x', R(180, 'Z') if s < 0 else None) for s in sides for t in sides for i in range(20)] + [turned([(0, 0), (e, 0), (e * .7, .010), (0, .014)], (t * (w / 2 - .037), s * (h / 2 + .006), -1.9 + i * .2), m, 6, 'y', R(180, 'X') if s < 0 else None) for s in sides for t in sides for i in range(20)]
        body = hk.box((w, 4.0, h), 0, m); uv = body.data.uv_layers['UVMap'].data   # the bare box they are baked down on to: its four long faces side by side
        bpy.data.objects.remove(body); ob = hk.shade(hk.join('iron_' + n, q), 40); uv = ob.data.uv_layers['UVMap'].data
        for f in ob.data.polygons:   # laid out by the way each face looks, so that a bar is unrolled: right, top, left, underside, a quarter each; along it is v
            nx, nz = f.normal.x, f.normal.z; k = (0 if nx > 0 else 2) if abs(nx) >= abs(nz) else (1 if nz > 0 else 3); half = (h if k in (0, 2) else w) / 2 + .02
            for i in f.loop_indices: c = ob.data.vertices[ob.data.loops[i].vertex_index].co; a = c.z if k in (0, 2) else c.x; uv[i].uv = ((k + .5 + .47 * max(-1, min(1, a / half))) / 4, .5 + max(-.497, min(.497, c.y / 4.0)))
        F.sheet.bake(ob, at, px, ground=False, laid=True); bpy.data.objects.remove(ob); ATS[n] = (at, px)
    m = look('iron_knot', 1.0); q = [box((1.5, 1.3, .03), (0, 0, 0), m, .006)] + [turned([(0, 0), (.022, 0), (.016, .012), (0, .017)], (-.66 + i * .12, -.56 + j * .16, .015), m, 7, 'z', R(180, 'X')) for i in range(12) for j in range(8) if not (3 < i < 8 and 2 < j < 5)]
    ob = hk.shade(hk.join('iron_knot', q), 40); uv = ob.data.uv_layers['UVMap'].data
    for f in ob.data.polygons:
        for i in f.loop_indices: c = ob.data.vertices[ob.data.loops[i].vertex_index].co; uv[i].uv = (min(.995, max(.005, .5 + c.x / 1.5)), min(.995, max(.005, .5 + c.z / 1.3)))
    F.sheet.bake(ob, (1920, 1280), 128, ground=False, laid=True); bpy.data.objects.remove(ob); ATS['knot'] = ((1920, 1280), 128)


def put(n, u, v): (ax, ay), px = ATS[n]; return ((ax + min(.992, max(.008, u)) * px) / SIDE, 1 - (ay + (1 - min(.995, max(.005, v))) * px) / SIDE)


def beam(a, b, w, h, make, short=(0.0, 0.0), roll=None):
    """A bar from a to b, w across and h deep, cut short at its ends by so much; it wears its make's strip, whose 4 m are folded back and forth."""
    a, b = P(*a), P(*b); d = (b - a).normalized(); a, b = a + d * short[0], b - d * short[1]; L = (b - a).length; side = roll or (P(1, 0, 0) if abs(d.x) < .9 else P(0, 0, 1)); side = (side - d * side.dot(d)).normalized(); up = side.cross(d) * -1; n = max(1, math.ceil(L / 2)); vs, fs, uvs = [], [], []; s0 = (a.x * 3.7 + a.y * 1.9) % 4
    fold = lambda t: abs((t / 4.0 + 1) % 2 - 1)
    for i in range(n + 1): vs += [a + d * L * i / n + side * x * w / 2 + up * y * h / 2 for x, y in ((1, -1), (1, 1), (-1, 1), (-1, -1))]
    for i in range(n):
        for k in range(4): j = (k + 1) % 4; q = [i * 4 + k, i * 4 + j, i * 4 + 4 + j, i * 4 + 4 + k]; v0, v1 = fold(s0 + L * i / n), fold(s0 + L * (i + 1) / n); fs.append(tuple(q)); uvs += [put(make, (k + .04) / 4, v0), put(make, (k + .96) / 4, v0), put(make, (k + .96) / 4, v1), put(make, (k + .04) / 4, v1)]
    for e in (0, n * 4): fs.append((e, e + 1, e + 2, e + 3) if e else (3, 2, 1, 0)); uvs += [put(make, .3, .5), put(make, .45, .5), put(make, .45, .52), put(make, .3, .52)]
    ob = hk.mesh(vs, fs, 'sheet', uvs); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); return ob


def knot(pts, x, thick=.035):
    """A plate over a knot: its outline (z, y), lying at x."""
    m = len(pts); vs = [P(x + thick / 2, y, z) for z, y in pts] + [P(x - thick / 2, y, z) for z, y in pts]; cz, cy = sum(p[0] for p in pts) / m, sum(p[1] for p in pts) / m; t = [put('knot', .5 + (z - cz) / 1.6, .5 + (y - cy) / 1.45) for z, y in pts]; fs = [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))]; uvs = [*t, *reversed(t)]
    for i in range(m): j = (i + 1) % m; fs.append((i, m + i, m + j, j)); uvs += [t[i], t[i], t[j], t[j]]
    ob = hk.mesh(vs, fs, 'sheet', uvs); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); return ob


def iron():
    strips(); half = SPAN / 2; low = lambda z: CROWN - (DROP + CROWN) * (z / half) ** 2; zs = [-half + SPAN / NP * i for i in range(NP + 1)]; q, far = [], []; step = SPAN / NP
    for s in sides:
        x = s * X; A = lambda i: (x, low(zs[i]), zs[i]); T_ = lambda i: (x, TOP, zs[i])
        for i in range(NP): q += [beam(A(i), A(i + 1), .50, .70, 'chord'), beam(T_(i), T_(i + 1), .46, .52, 'chord')]; far += [beam(A(i), A(i + 1), .55, .75, 'chord'), beam(T_(i), T_(i + 1), .5, .52, 'chord')]
        for i in range(NP):   # the slanting bars fall toward the middle; each stops where the plates begin to hold it
            a, b = (T_(i), A(i + 1)) if zs[i] + step / 2 < 0 else (A(i), T_(i + 1)); L = math.dist(a, b); far.append(beam(a, b, .34, .3, 'bar'))
            if L > 1.9: q.append(beam(a, b, .30, .28, 'bar', (.52, .56)))
        for i in range(NP + 1):
            a, b = A(i), T_(i); tall = b[1] - a[1]; far.append(beam(a, b, .4, .34, 'bar'))
            if i in (0, NP): q.append(beam(a, b, .46, .60, 'chord', (.30, .27)))
            else:   # two channels laced with flats, light between them
                q += [beam((x + e * .17, a[1], a[2]), (x + e * .17, b[1], b[2]), .09, .30, 'bar', (.36, .27)) for e in sides]; n = max(1, round((tall - 1.0) / .75)); y0, y1 = a[1] + .55, b[1] - .45
                if y1 > y0 + .3: q += [beam((x - e * .16, y0 + (y1 - y0) * j / n, a[2] + f * .16), (x + e * .16, y0 + (y1 - y0) * (j + 1) / n, a[2] + f * .16), .055, .012, 'flat') for j in range(n) for e in [1 if j % 2 else -1] for f in sides]
            # the plates: on both faces of the truss, with the arch's slope below and level above
            g = -2 * (DROP + CROWN) * zs[i] / half ** 2; t = math.atan(g); c, sn = math.cos(t), math.sin(t); rot = lambda u, v: (zs[i] + u * c - v * sn, a[1] + u * sn + v * c); inn = lambda p: (max(-half - .55, min(half + .55, p[0])), p[1])
            tri = [(-.72, -.37), (.72, -.37), (.74, .36), (.42, .82), (-.42, .82), (-.74, .36)]; short = tall < 2.9
            for e in sides:
                q.append(knot([inn(rot(u, v if not short else min(v, .55))) for u, v in tri], x + e * .275)); q.append(knot([inn((zs[i] + u, TOP + v)) for u, v in ((-.66, .27), (-.70, -.28), (-.36, -.66 if not short else -.46), (.36, -.66 if not short else -.46), (.70, -.28), (.66, .27))], x + e * .255))
    X_ = X - .33
    for i, z in enumerate(zs):
        y = low(z); tall = TOP - y; q.append(beam((-X_, y, z), (X_, y, z), .34, .40, 'bar')); far.append(beam((-X_, y, z), (X_, y, z), .34, .4, 'bar'))
        if tall > 4.2:   # a cross between the posts, one bar before the other, a small plate where they meet
            q += [beam((-s * X_, y + .55, z + s * .075), (s * X_, TOP - .55, z + s * .075), .12, .14, 'flat', (.05, .05)) for s in sides] + [beam((-.28, (y + TOP) / 2, z + s * .16), (.28, (y + TOP) / 2, z + s * .16), .36, .02, 'flat') for s in sides]
        if i < NP: q += [beam((-s * X_, y + s * .085, z + .25), (s * X_, low(zs[i + 1]) + s * .085, zs[i + 1] - .25), .15, .13, 'flat', (.10, .10)) for s in sides]
    # under the deck: cross beams with their flanges, brackets out to the edge, long beams that sit between them
    beams = [*zs, *(e * z for e in sides for z in [half + step * k for k in (1, 2, 3)] if z < FACE - 1)]; bs = sorted(beams)
    for z in bs:
        q += [beam((-X - .25, -.86, z), (X + .25, -.86, z), .05, .74, 'chord', roll=P(0, 0, 1))] + [beam((-X - .25, yy, z), (X + .25, yy, z), .30, .035, 'flat', roll=P(0, 0, 1)) for yy in (-1.245, -.475)]; far.append(beam((-X, -.9, z), (X, -.9, z), .3, .8, 'chord', roll=P(0, 0, 1)))
        for s in sides: q += [beam((s * (X + .25), -1.10, z), (s * (WAY - .12), -.66, z), .22, .05, 'flat', roll=P(0, 0, 1)), beam((s * (X + .25), -.44, z), (s * (WAY - .12), -.44, z), .22, .05, 'flat', roll=P(0, 0, 1)), beam((s * (X + .95), -.80, z), (s * (X + .95), -.46, z), .05, .16, 'flat', roll=P(0, 0, 1))]
    ends = [-FACE, *bs, FACE]
    for x in (-6.4, -3.2, -1.6, 0, 1.6, 3.2, 6.4):
        for a, b in zip(ends, ends[1:]): q += [beam((x, -.62, a + .05), (x, -.62, b - .05), .03, .40, 'bar')] + [beam((x, yy, a + .05), (x, yy, b - .05), .18, .024, 'flat') for yy in (-.825, -.415)]
    for s in sides:
        for e in sides:   # the last girders, from the end posts to the wall: a web, two flanges, stiffeners
            a, b = (s * X, -1.90, e * (half + .36)), (s * X, -1.90, e * (FACE + 1.1)); q += [beam(a, b, .05, 1.36, 'chord')] + [beam((a[0], yy, a[2]), (b[0], yy, b[2]), .50, .045, 'flat') for yy in (-1.21, -2.59)] + [beam((s * X + k * .13, -2.55, e * z), (s * X + k * .13, -1.25, e * z), .20, .025, 'flat', roll=P(1, 0, 0)) for k in sides for z in [half + 1.2 + j * 1.55 for j in range(8)] if z < FACE + .8]; far.append(beam(a, b, .34, 1.5, 'chord'))
            z = e * half; q += [beam((s * X - .58, -DROP - .28, z), (s * X + .58, -DROP - .28, z), .26, .26, 'bar')] + [knot([(z - .52, -DROP - .74), (z + .52, -DROP - .74), (z + .34, -DROP + .02), (z - .34, -DROP + .02)], s * X + k * .42, .07) for k in sides] + [beam((s * X, -DROP - .745, z - .75), (s * X, -DROP - .745, z + .75), 1.25, .07, 'bar')]   # the shoe: a pin between two cheeks on a base plate
    ob, f = hk.shade(hk.join('iron', [o for o in q if o]), 30), hk.shade(hk.join('iron_far', far), 30); F.nodes += [ob, f]; print('MADE iron', hk.triangles(ob), hk.triangles(f), flush=True)


for n, job in dict(garages=garages, club=club, dtower=dtower, lanes=lanes, track=track, iron=iron).items():
    if not ONLY or n in ONLY: job()
F.write()

# tools/blender/stops_build/build.py: WHAT THE HOUSES AT THE STOPS ARE MADE OF, near and far, on one sheet of pictures, after photographs of real ones. app/home/world/areas/stops/build.js stands them.
#   node tools/hub-assets.cjs stops_build        writes build.glb, build_c.dds, build_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye)
# Every piece stands with its foot at 0, its middle at x 0 and the wall's face at z 0. A window has no pane of its own: what is seen through it (blinds, shelves, curtains) lies just before the
# place's own glass, which has the sky in it by day and is lit by night, so by night they stand dark against the lit room.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'build'); ONLY = os.environ.get('HUB_ONLY', '').split()
INK, RED, WHITE, CREAM = (.03, .028, .027), (.42, .035, .022), (.66, .65, .60), (.60, .54, .43)


# ---- looks of their own ----
def plaster(name, base=None, foot=.6):
    """Render on a wall: a coarse grain, rain's grey below every edge, cracks, the ground's colour splashed up its foot."""
    k = Look(name); x, y, z = k.xyz(); big, mid, grain = k.noise(.9, 6), k.noise(5, 6), k.noise(95, 4); near = k.open(.12); runs = k.step(.50, .74, k.noise(1, 4, k.at((7, 7, .35)))); crack = k.mul(k.step(.009, .002, k.do('ABSOLUTE', k.add(k.noise(1.3, 7), -.5))), k.step(.58, .66, big))
    c = k.shade(base or (.48, .48, .48), k.add(.72, k.mul(big, .32), k.mul(mid, .20))); c = k.mix(c, k.shade(c, .62), k.mul(runs, .5)); c = k.mix(c, k.shade(c, .5), k.mul(k.step(.96, .5, near), .9)); c = k.mix(c, k.shade(c, 1.28), k.mul(k.step(.62, .70, mid), .45)); c = k.mix(c, k.shade(c, .45), k.mul(crack, .55))
    d = k.mul(k.add(k.step(foot, 0, z), k.mul(k.step(.16, 0, z), .8)), k.step(.30, .62, k.add(k.mul(mid, .6), k.mul(grain, .4))), .75); c = k.mix(c, EARTH, d)
    return k.out(c, .92, k.mul(k.less(d), k.less(k.mul(crack, .8))) if not base else 0.0, k.add(k.mul(grain, .0022), k.mul(mid, .004), k.mul(crack, -.004)), .008).name


def ground(name, base=(.385, .37, .335), oil=.75):
    """A poured floor cars stand on: a fine grain, pale where it wears, dark where it has drunk oil, darker still in its joints."""
    k = Look(name); big, mid, grain, grit = k.noise(.55, 6), k.noise(3.2, 7), k.noise(60, 4), k.noise(240, 2); ed, near = k.edge(.012), k.open(.05); one = k.part(); c = k.shade(base, k.add(.66, k.mul(big, .30), k.mul(mid, .24), k.mul(grain, .16), k.mul(one, .10)))
    drank = k.mul(k.step(.54, .70, k.add(k.mul(k.noise(1.1, 5), .6), k.mul(mid, .4))), oil); drops = k.mul(k.step(.10, .04, k.cells(4.5)), k.step(.50, .58, k.noise(.9, 3)), oil); c = k.mix(c, (.095, .082, .070), k.mul(drank, .62)); c = k.mix(c, (.035, .030, .026), k.mul(drops, .8))
    c = k.mix(c, EARTH, k.mul(k.step(.50, .74, k.noise(1.8, 6)), .10)); c = k.mix(c, k.shade(c, .38), k.step(.93, .45, near)); c = k.mix(c, k.shade(c, 1.25), k.mul(ed, .5)); c = k.mix(c, (.055, .045, .04), k.mul(k.step(.006, .001, k.do('ABSOLUTE', k.add(k.noise(.5, 6), -.5))), k.step(.55, .62, big), .6))
    return k.out(c, k.add(.86, k.mul(drank, -.30)), 0.0, k.add(k.mul(grain, .0016), k.mul(grit, .0006), k.mul(mid, .002)), .006).name


def dull(name, c): k = Look(name); return k.out(k.shade(c, k.add(.7, k.mul(k.noise(9, 4), .6))), .95, 0.0, None, .003).name   # a joint: coat() would rust in it


def goods(name):
    """Tins, packets, bottles: each its own colour, all of it a little back in the shade of a room."""
    k = Look(name); one = k.part(); c = (.40, .05, .03)
    for i, q in enumerate(((.52, .36, .06), (.05, .15, .28), (.55, .52, .45), (.05, .20, .10), (.50, .16, .04), (.10, .32, .34))): c = k.mix(c, q, k.step(.14 * (i + 1) - .004, .14 * (i + 1), one))
    z = k.xyz()[2]; c = k.mix(c, (.60, .57, .50), k.mul(k.step(.56, .60, k.noise(1, 1, k.at((2, 2, 26), one))), .75)); return k.out(k.shade(c, k.add(.20, k.mul(k.open(.12), .42))), .16, 0.0, None, .003).name


def cloth(name, base, rough=.22):
    k = Look(name); z = k.xyz()[2]; return k.out(k.shade(base, k.add(.22, k.mul(k.open(.05), .50), k.mul(k.noise(3, 4), .18))), rough, 0.0, k.mul(k.noise(160, 2), .0003), .003).name


def through(w, h, y, kind, steel):
    """What is seen in a window of w x h whose glass is at z -.07: its foot at y."""
    q = []; r = lambda i, a=12.9: abs(math.sin(i * a + 1.3) * 43758.5) % 1
    if kind == 'blinds':
        b = cloth('blind', (.62, .57, .46)); n = round(h * .52 / .042); q += [box((w - .05, .034, .004), (0, y + h - .05 - i * .042, -.045), b, 0, R(32, 'X')) for i in range(n)] + [box((.012, h * .52, .003), (x, y + h * .74, -.040), b, 0) for x in (-w * .3, w * .3)] + [box((w - .05, .045, .03), (0, y + h - .03, -.045), b, .004)]
        g = goods('goods')
        for j, top in enumerate((.02, .40)):
            q.append(box((w - .04, .02, .05), (0, y + top, -.045), steel, .002)); x, i = -w / 2 + .10, 0
            while x < w / 2 - .10:
                t = .07 + .05 * r(i + j * 31); H = .13 + .15 * r(i * 3 + j * 7)
                if r(i * 5 + j) > .16: q.append(rod(t * .46, H, (x, y + top + .012 + H / 2, -.045), g, 8, e=.004) if r(i * 7 + j) > .45 else box((t, H, .035), (x, y + top + .01 + H / 2, -.045), g, .002))
                x += t + .016; i += 1
    elif kind == 'shade':
        b = cloth('pull', (.42, .36, .20)); q += [box((w - .04, h * .34, .004), (0, y + h * .83, -.045), b, 0), rod(.018, w - .04, (0, y + h * .66, -.043), b, 7, 'x')]; g = goods('tins'); H = .15
        for row in range(5): q += [rod(.052, H, ((i - (4 - row) / 2) * .108 - w * .16, y + .015 + H * (row + .5), -.045), g, 9, e=.004) for i in range(5 - row)]
        p = coat('bill', 0.0, (.58, .54, .42), .2, .01, .1, chips=0.0, marks=lambda k: [(stamp(k, words('bill', [('COLD', 0, .075, .12), ('BEER', 0, -.065, .12), ('ICE  BAIT  MAPS', 0, -.17, .040)], .5, .48, 512), (w * .22, y + h * .28), (.5, .48)), RED)]); q.append(box((.5, .48, .004), (w * .22, y + h * .28, -.040), p, 0))
    else:
        c = cloth('curtain', (.50, .30, .16) if kind == 'warm' else (.55, .50, .40), .3); gap = .16 if kind == 'warm' else .30; n = int((w - gap) / 2 / .062)
        for s in sides: q += [rod(.030 + .008 * r(i), h - .05, (s * (w / 2 - .035 - i * .062), y + h / 2, -.052 + .008 * math.sin(i * 2.1)), c, 7, e=.002) for i in range(n)]
        q.append(box((w, .05, .02), (0, y + h - .025, -.02), c, .003))
    return q


def frame(w, h, y, m, t=.05, d=.12, cross=(), up=()):
    """A window's frame round w x h; cross: heights, up: places of its bars."""
    return [box((w + 2 * t, t, d), (0, y + h + t / 2, -d / 2 + .02), m, .006), box((w + 2 * t, t, d + .04), (0, y - t / 2, -d / 2 + .04), m, .006)] + [box((t, h, d), (s * (w / 2 + t / 2), y + h / 2, -d / 2 + .02), m, .006) for s in sides] + [box((w, t * .7, d * .6), (0, y + a, -d * .3), m, .004) for a in cross] + [box((t * .7, h, d * .6), (a, y + h / 2, -d * .3), m, .004) for a in up]


# ---- a shop's front, in bays of 1.75 m, its glass from .32 to 2.42; the door the same height ----
def shop():
    for name, kind, at in (('shopwin', 'blinds', (1536, 0)), ('shopbill', 'shade', (1536, 512))):
        s, p = alloy(name + '_sash', .25, .5), plaster(name + '_foot', (.30, .27, .23), .3); q = [box((1.75, .30, .10), (0, .15, -.05), p, .008)] + frame(1.65, 2.08, .35, s, .05, .12, (1.62,)) + through(1.65, 2.08, .35, kind, s)
        F.make(name, q, at, 512, [box((1.75, .30, .10), (0, .15, -.05), p, 0)] + [box((.05, 2.1, .08), (x * .85, 1.4, -.02), s, 0) for x in sides], room=dict(bill=1.6))


def shopdoor():
    s, h = alloy('doorsash', .3, .6), chrome('push', .1); note = words('hours', [('PUSH', 0, .022, .040), ('OPEN 24 HOURS', 0, -.026, .024), ('NO CREDIT', 0, -.066, .024)], .34, .18, 256); n = coat('sticker', 0.0, (.60, .57, .48), .2, .01, .1, chips=0.0, marks=lambda k: [(stamp(k, note, (0, 1.36), (.34, .18)), RED)])
    q = frame(.98, 2.34, .06, s, .06, .14) + [box((.10, 2.22, .045), (x * .43, 1.18, -.02), s, .006) for x in sides] + [box((.80, .10, .045), (0, 2.27, -.02), s, .006), box((.80, .26, .045), (0, .20, -.02), s, .006), box((.80, .24, .012), (0, .20, .006), h, .004), box((.80, .05, .035), (0, 1.02, .02), h, .012, None, 2), box((.34, .18, .004), (0, 1.36, -.038), n, 0), box((.26, .05, .07), (.22, 2.27, .03), s, .008), box((1.2, .03, .34), (0, .015, .04), s, .006)]
    F.make('shopdoor', q, (0, 768), 512, [box((.08, 2.34, .06), (x * .47, 1.2, -.02), 'doorsash', 0) for x in sides] + [box((.98, .28, .05), (0, .2, -.02), 'push', 0)], room=dict(sticker=2.2))


# ---- one room of a motel, 4.2 m: the wall with its window, curtains, the cooler under it, a lamp by the door; the door is a piece of its own, for it has a colour of its own ----
def motel():
    w = plaster('render'); s, a, d = coat('winwhite', .35, WHITE, foot=.01), coat('cooler', .8, (.52, .49, .41), .5, .01, .5), black('grille', .01); X, Y, W, H = .72, 1.0, 1.84, 1.34
    x0, x1 = X - W / 2 - .05, X + W / 2 + .05; q = [box((x0 + 2.1, 2.98, .06), ((x0 - 2.1) / 2, 1.49, -.03), w, 0), box((2.1 - x1, 2.98, .06), ((x1 + 2.1) / 2, 1.49, -.03), w, 0), box((x1 - x0, Y - .05, .06), (X, (Y - .05) / 2, -.03), w, 0), box((x1 - x0, 2.98 - Y - H - .05, .06), (X, (2.98 + Y + H + .05) / 2, -.03), w, 0)]
    for o in frame(W, H, Y, s, .05, .12, (), (0,)) + through(W, H, Y, 'warm', s) + [box((W + .22, .05, .16), (0, Y - .075, .05), s, .008)]: o.data.transform(T(P(X, 0, 0)) @ Matrix()) if o.matrix_world == Matrix() else None; q.append(o)
    q += [box((.78, .42, .30), (X, .60, .12), a, .014, None, 2), box((.70, .32, .012), (X, .60, .272), d, .003)] + [box((.68, .010, .022), (X, .47 + i * .030, .282), a, .002, R(24, 'X')) for i in range(9)] + [box((.05, .05, .30), (X + b * .33, .37, .13), s, .004) for b in sides]
    q += [box((.12, .16, .05), (-1.25, 2.62, .025), d, .01), box((.03, .50, .03), (-2.0, .28, .015), s, .004), box((.09, .12, .04), (-2.0, .56, .02), s, .008)]
    F.make('motelbay', q, (0, 0), 768, [box((4.2, 2.98, .06), (0, 1.49, -.05), 'render', 0), box((.78, .42, .30), (X, .60, .12), 'cooler', 0), box((W * .4, H, .02), (X - W * .3, Y + H / 2, -.01), 'curtain', 0), box((W * .4, H, .02), (X + W * .3, Y + H / 2, -.01), 'curtain', 0)], ground=True)


def moteldoor():
    d, f, b = coat('leaf', .15, foot=.35, dust=.35, chips=1.2), coat('jamb', .3, WHITE, foot=.4), chrome('knob', .3, .01); q = frame(.94, 2.12, .02, f, .07, .12) + [box((.93, 2.11, .04), (0, 1.075, -.03), d, .004)] + [box((.76, .012, .012), (0, y, -.006), d, .003) for y in (.40, .98, 1.18, 1.94)] + [box((.012, a, .012), (s * .38, y, -.006), d, .003) for s in sides for a, y in ((.58, .69), (.76, 1.56))]
    q += [box((.76, .20, .006), (0, .14, -.007), b, .003), box((.07, .16, .012), (.38, 1.02, -.004), b, .004), turned([(0, 0), (.014, 0), (.014, .03), (.030, .045), (.030, .065), (0, .075)], (.38, 1.02, 0), b, 12, 'z'), turned([(0, 0), (.013, 0), (.010, .008), (0, .008)], (0, 1.52, -.01), b, 10, 'z'), box((.10, .06, .004), (0, 1.64, -.008), b, .001), box((1.06, .025, .20), (0, .012, .02), f, .004)]
    F.make('moteldoor', q, (512, 768), 512, [box((1.06, 2.2, .06), (0, 1.1, -.03), 'jamb', 0), box((.93, 2.11, .02), (0, 1.075, .012), 'leaf', 0)])


# ---- what cars stand on: four plates of concrete, 4 x 4 m, with their joints; and 2 m of a kerb ----
def floor():
    g = ground('slab'); q = [box((1.985, .06, 1.985), (a, -.03 + .0015 * (a + 2 * b), b), g, .007, R(.05 * a, 'X')) for a in sides for b in sides] + [box((4, .02, 4), (0, -.035, 0), dull('joint', (.060, .055, .050)), 0)]; F.make('slab', q, (768, 0), 768, [box((4, .05, 4), (0, -.026, 0), 'slab', 0)], ground=False, room=dict(joint=.3))
    k = ground('kerb', (.40, .375, .33), .35); q = [plate([(-.15, -.05), (.12, -.05), (.15, .15), (.125, .19), (-.15, .19)], .992, k, .012, 2, at=a * .5) for a in sides]; F.make('kerb', q, (0, 1792), 256, [box((2, .24, .29), (0, .07, 0), 'kerb', 0)])


# ---- 2 x 2 m of a tin roof, its foot at z +1, seams running down it ----
def tin():
    t = coat('tin', 1.15, foot=.01, dust=.6, rough=.5); q = [box((.498, .012, 2), ((i - 1.5) * .5, 0, 0), t, .002) for i in range(4)] + [box((.022, .045, 2), ((i - 2) * .5 + .012, .022, 0), t, .005) for i in range(4)] + [box((2, .016, .04), (0, -.004, .985), t, .004)] + [turned([(0, 0), (.012, 0), (.008, .006), (0, .007)], ((i - 1.5) * .5 + a, .006, b), t, 6) for i in range(4) for a in (-.16, .16) for b in (-.92, .92)]
    F.make('tin', q, (1024, 768), 512, [box((2, .03, 2), (0, 0, 0), 'tin', 0)], ground=False)


# ---- the old house's things: a sash window with curtains, a panelled door, one leaf of the shed's door ----
def old():
    p, st = timber('oldsash', 'y', painted=.8), plaster('sill', (.36, .33, .28), .01); q = frame(1.2, 1.5, .10, p, .10, .13, (.76,), (0,)) + through(1.2, 1.5, .10, 'pale', p) + [box((1.62, .09, .24), (0, .0, .05), st, .010)]; F.make('sashwin', q, (512, 1280), 512, [box((.10, 1.6, .06), (x * .65, .9, 0), 'oldsash', 0) for x in sides] + [box((1.4, .10, .06), (0, y, 0), 'oldsash', 0) for y in (.05, .86, 1.65)])
    d, j, b = timber('oldleaf', 'y', painted=.75), timber('oldjamb', 'y', ((.30, .27, .22), (.55, .52, .45))), chrome('oldknob', .8, .01); q = frame(1.0, 2.2, .02, j, .11, .13) + [box((.12, 2.18, .045), (s * .435, 1.11, -.03), d, .005) for s in sides] + [box((.76, a, .045), (0, y, -.03), d, .005) for a, y in ((.24, .14), (.16, 1.05), (.13, 2.13))] + [box((.10, .68, .04), (0, .62, -.032), d, .004)] + [box((.34, .68, .018), (s * .21, .62, -.036), d, .006) for s in sides] + [turned([(0, 0), (.026, 0), (.012, .02), (.030, .05), (0, .07)], (.42, 1.02, -.008), b, 12, 'z')]
    q += [rod(.030, .98, (-.35 + i * .062, 1.59, -.052), cloth('lace', (.56, .52, .43), .3) if i == 0 else 'lace', 7, e=.002) for i in range(12)]; F.make('olddoor', q, (1024, 1280), 512, [box((1.2, 2.3, .05), (0, 1.15, -.04), 'oldjamb', 0), box((.98, 1.1, .03), (0, .57, -.005), 'oldleaf', 0)])
    l, w, i_ = timber('shedleaf', 'y', painted=.7), timber('shedbrace', 'x', ((.34, .31, .26), (.60, .57, .50))), black('strap', .01, rust=1.0); q = [box((.186, 2.6 - .02 * (i % 3), .028), (-.88 + i * .1956, 1.30, .003 * math.sin(i * 5)), l, .004, R(.15 * math.sin(i * 7), 'Y')) for i in range(10)] + [box((1.80, .15, .030), (0, y, .032), w, .005) for y in (.35, 2.22)] + [box((2.45, .14, .028), (0, 1.285, .030), w, .005, R(-46, 'Y'))]
    q += [box((.55, .055, .010), (-.70, y, .052), i_, .003) for y in (.35, 2.22)] + [tube([(.84, 1.12, .02), (.84, 1.14, .09), (.84, 1.32, .09), (.84, 1.34, .02)], .012, i_, 7, .02, 2)]; F.make('shedleaf', q, (0, 1280), 512, [box((1.95, 2.6, .03), (0, 1.3, 0), 'shedleaf', 0)])


# ---- a workshop's door that rolls up, 4.6 x 3.1, a row of panes in it; the machine that sells cold drinks; the cooler on a roof; a meter with its pipes ----
def rollup():
    d, r = coat('rolldoor', .45, (.60, .59, .54), .42, .5), alloy('rail', .6, .5); q = []
    for i in range(5):
        y = .02 + i * .616; a = [box((4.44, .60, .035), (0, y + .30, -.05), d, .006)] if i != 2 else [box((4.44, .09, .035), (0, y + b, -.05), d, .006) for b in (.045, .555)] + [box((.10, .42, .035), ((j - 2) * 1.085, y + .30, -.05), d, .004) for j in range(5)]
        q += a + ([box((.92, .40, .012), ((j - 1.5) * 1.085, y + .30, -.030), d, .010, None, 2) for j in range(4)] if i != 2 else [])
    q += [box((.09, 3.12, .12), (s * 2.27, 1.56, -.02), r, .008) for s in sides] + [box((4.62, .09, .12), (0, 3.12, -.02), r, .008), box((4.44, .06, .05), (0, .03, -.04), black('seal', .2), .006), box((.22, .035, .035), (0, .36, -.015), r, .008)]; F.make('rollup', q, (1536, 1024), 512, [box((4.6, 1.24, .04), (0, .62, -.04), 'rolldoor', 0), box((4.6, 1.30, .04), (0, 2.45, -.04), 'rolldoor', 0)])


def vending():
    b, t, dark = coat('machine', .35, foot=.3, chips=1.1), chrome('mtrim', .2, .2), black('mdark', .2); sign = words('cold', [('ICE', 0, .10, .11), ('COLD', 0, -.06, .13), ('DRINKS', 0, -.18, .070)], .78, .50, 512); f = coat('mface', .2, (.68, .66, .58), .22, .01, .15, chips=.2, marks=lambda k: [(stamp(k, sign, (0, 1.42), (.78, .50)), RED)])
    q = [box((.95, 1.78, .66), (0, .95, 0), b, .035, None, 3), box((.86, .10, .58), (0, .05, 0), dark), box((.82, .54, .02), (0, 1.42, .332), f, .008), box((.86, .03, .03), (0, 1.13, .335), t, .006), box((.86, .03, .03), (0, 1.71, .335), t, .006), box((.44, .22, .04), (-.10, .42, .325), dark, .02), box((.50, .03, .05), (-.10, .55, .335), t, .006), box((.17, .34, .02), (.30, .88, .334), t, .006), box((.05, .008, .006), (.30, .97, .346), dark, 0), box((.09, .06, .012), (.30, .80, .344), dark, .003)] + [box((.10, .045, .02), (-.31 + i * .125, .97, .335), f, .005) for i in range(4)] + [box((.10, .045, .02), (-.31 + i * .125, .88, .335), f, .005) for i in range(4)]
    F.make('vending', q, (1536, 1536), 512, [box((.95, 1.84, .66), (0, .92, 0), 'machine', 0), box((.82, .54, .02), (0, 1.42, .335), 'mface', 0)], room=dict(mface=1.5, mdark=.6))


def clutter():
    b, d, r = coat('unit', .9, (.44, .43, .40), .5, .2, .8), black('unitdark', .1), alloy('unitcurb', .5, .2); q = [box((1.5, .16, 1.0), (0, .08, 0), r, .01), box((1.4, .66, .9), (0, .50, 0), b, .02, None, 2), turned([(.30, 0), (.33, 0), (.33, .05), (.30, .05)], (-.28, .83, 0), r, 18), turned([(0, .02), (.30, .02)], (-.28, .83, 0), d, 18), tube([(.62, .3, .45), (.62, .3, .62), (.62, .02, .62)], .03, r, 7, .05, 3)] + [box((.60, .02, .02), (.32, .28 + i * .055, .452), b, .003, R(25, 'X')) for i in range(9)] + [box((.62, .006, .012), (-.28, .885, -.24 + i * .08), r, 0) for i in range(7)]
    F.make('unit', q, (256, 1792), 256, [box((1.5, .84, 1.0), (0, .42, 0), 'unit', 0)], ground=False)
    p, m = alloy('conduit', .7, .4), coat('meter', .7, (.36, .36, .34), .5, .2); q = [box((.34, .52, .14), (0, 1.35, .07), m, .012, None, 2), turned([(0, 0), (.085, 0), (.085, .05), (.06, .075), (0, .08)], (0, 1.45, .14), glass('dial', (.10, .10, .09)), 16, 'z'), rod(.022, 1.5, (-.09, 2.33, .05), p, 8), rod(.022, 1.12, (.09, .55, .05), p, 8), box((.22, .30, .12), (.42, 1.30, .06), m, .01), tube([(.17, 1.3, .05), (.32, 1.3, .05)], .018, p, 7), rod(.045, 2.95, (-.55, 1.48, .06), p, 9), tube([(-.55, .12, .06), (-.55, .05, .08), (-.55, .04, .26)], .045, p, 9, .05, 3)] + [box((.13, .025, .05), (x, y, .03), p, .003) for x, y in ((-.55, .7), (-.55, 2.1), (-.09, 2.0), (.09, .5))]
    F.make('meter', q, (512, 1792), 256, [box((.34, .52, .14), (0, 1.35, .07), 'meter', 0), box((.09, 2.95, .09), (-.55, 1.48, .06), 'conduit', 0)])


for n, job in dict(shop=shop, shopdoor=shopdoor, motel=motel, moteldoor=moteldoor, floor=floor, tin=tin, old=old, rollup=rollup, vending=vending, clutter=clutter).items():
    if not ONLY or n in ONLY: job()
F.write()

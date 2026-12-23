# tools/blender/solartower/steam.py: THE STEAM TRAIN of the solar tower: the open steel frame that holds the vessels where hot salt makes steam; and one bay
# of the pipe rack that ties the power block together.
#   node tools/hub-assets.cjs solartower steam
# Writes steam.glb, each origin on the ground at its middle, front +z.
#   steam_train (_far)   30 (x) by 14 by 16 m    painted: the lagged vessels and pipes    steel: frame, decks, stairs    concrete: feet, kerb
#   pipe_rack (_far)     12 m along x, 6 m deep, 6.5 m clear under it and 4.5 m between its feet; repeats every 12 m: its pipes, trays and beams run edge to
#                        edge and its one pair of legs stands in the middle, so a row of them has a leg every 12 m
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from tank import T, along, bar, beam, block, drum, export, finish, hk, ibeam, lagged, plate, rail, stair
from mathutils import Matrix, Vector

COLS, ROWS = [-14.6, -8.8, -3.0, 2.8, 8.6, 14.6], (-6.4, 6.4)
L1, L2, L3 = 5.6, 10.8, 15.6                 # the decks; the top of the posts


def ring(x, y, z, r, mat='steel', wide=.18):
    """A saddle or skirt band round an upright vessel."""
    return hk.lathe([(r - .02, z - wide), (r + .1, z - wide), (r + .1, z + wide), (r - .02, z + wide)], 16, mat, T((x, y, 0)), nowear=True)


def frame():
    out = []
    for i, x in enumerate(COLS):
        top = L3 if i < 4 else L2 + 1.0
        for y in ROWS:
            out += [ibeam((x, y, .2), (x, y, top), .36, .4, .05, up=(0, 1, 0)), block(x - .5, x + .5, y - .5, y + .5, -.3, .3, 'concrete', 0)]
        for z in (L1, L2) + ((L3,) if i < 4 else ()): out.append(beam((x, ROWS[0], z - .25), (x, ROWS[1], z - .25), .26, .45))
    for y in ROWS:
        for z in (L1, L2, L3): out.append(ibeam((COLS[0], y, z - .25), (COLS[-1 if z < L3 else 3], y, z - .25), .26, .45, .04, cap=True))
        for a, b in ((0, 1), (4, 5)):
            for z0, z1 in ((.4, L1 - .4), (L1, L2 - .4)): out += [beam((COLS[a], y, z0), (COLS[b], y, z1), .14), beam((COLS[b], y, z0), (COLS[a], y, z1), .14)]
        out += [beam((COLS[2], y, L2), (COLS[3], y, L3 - .4), .14), beam((COLS[3], y, L2), (COLS[2], y, L3 - .4), .14)]
    for x in (COLS[0], COLS[-1]): out += [beam((x, ROWS[0], L1), (x, ROWS[1], L2 - .4), .14), beam((x, ROWS[1], L1), (x, ROWS[0], L2 - .4), .14)]
    out.append(block(-15.2, 15.2, -7.0, 7.0, -.25, .12, 'concrete', .05, (5, 0, 0)))
    return out


def decks():
    """Grating walks round the vessels, rails at the edges."""
    out, y = [], 7.0
    d = lambda x0, x1, y0, y1, z: out.append(plate(x0, x1, y0, y1, z - .05, z, 'steel'))
    for z in (L1, L2):
        d(-15.0, 15.0, -y, -5.35, z); d(-15.0, 15.0, 5.35, y, z)
        d(-15.0, -13.5, -5.35, 5.35, z); d(13.5, 15.0, -5.35, 5.35, z); d(1.4, 3.9, -5.35, 5.35, z)
    d(-15.0, 3.0, -5.9, -4.5, L3 + .02); d(-15.0, 3.0, 4.5, 5.9, L3 + .02); d(-15.0, -13.4, -4.5, 4.5, L3 + .02); d(1.6, 3.0, -4.5, 4.5, L3 + .02)
    for z in (L1, L2):
        out += rail([(-9.6, -y, z), *along((-6, -y, z), (15, -y, z), 3.0)]) if z == L1 else rail(along((-15, -y, z), (15, -y, z), 3.0))
        out += rail(along((-15, y, z), (15, y, z), 3.0)) + rail(along((15, -y, z), (15, y, z), 3.5)) + rail(along((-15, -5.4, z), (-15, y, z), 3.1))
    out += rail(along((-15, -5.9, L3), (3, -5.9, L3), 3.0), toe=False) + rail(along((3, -5.9, L3), (3, 5.9, L3), 3.0), toe=False) + rail(along((3, 5.9, L3), (-15, 5.9, L3), 3.0), toe=False) + rail(along((-15, 5.9, L3), (-15, -5.9, L3), 3.0), toe=False)
    # flights up the front, one over the other
    out += stair((-1.2, -7.6, .12), (-9.6, -7.6, L1), 1.0) + stair((-14.0, -6.2, L1), (-7.2, -6.2, L2), .9) + stair((-14.0, -5.2, L2), (-7.4, -5.2, L3), .9)
    out.append(plate(-15.0, -9.6, -8.15, -7.0, L1 - .05, L1, 'steel')); out += rail([(-9.6, -8.15, L1), (-15, -8.15, L1), (-15, -5.4, L1)])
    for x in (-14.9, -9.8): out.append(beam((x, -8.05, .1), (x, -8.05, L1 - .05), .16))
    return out


def vessels():
    out = []
    # two boilers lying on the first deck, their saddles
    for y in (-2.7, 2.7):
        out += drum((-13.0, y, L1 + 2.15), (1.0, y, L1 + 2.15), 1.95, head=.35, bands=5)
        for x in (-10.5, -1.5): out.append(block(x - .28, x + .28, y - 1.6, y + 1.6, L1 - .1, L1 + 1.0, 'steel', .03))
        out.append(hk.lathe([(.62, 1.7), (.62, 2.35), (.8, 2.35), (.8, 2.5), (0, 2.5)], 14, 'steel', T((-7, y, L1 + 2.15)), nowear=True))
    # the steam drum over them, long and thinner
    out += drum((-13.6, 0, L2 + 2.0), (1.6, 0, L2 + 2.0), 1.35, head=.6, bands=5)
    for x in (-11, -1): out.append(block(x - .25, x + .25, -1.2, 1.2, L2 - .5, L2 + 1.1, 'steel', .03)); out.append(beam((x, -6.4, L2 - .4), (x, 6.4, L2 - .4), .3, .5))
    # two superheaters standing through both decks
    for x, top in ((6.6, 15.0), (11.3, 13.6)):
        out += drum((x, 0, 1.6), (x, 0, top), 1.75, head=.4, bands=5)
        for z in (L1 - .1, L2 - .1): out.append(ring(x, 0, z, 1.75))
        out.append(hk.lathe([(1.72, .16), (1.62, .7), (1.52, 1.35), (1.45, 2.1)], 16, 'steel', T((x, 0, 0)), nowear=True))
        for z in (L1 - .4, L2 - .4):
            for s in (-1, 1): out.append(beam((x + s * 2.0, -6.4, z), (x + s * 2.0, 6.4, z), .22, .36))
    # a preheater on the ground
    out += drum((-12.2, 2.4, 1.9), (-3.4, 2.4, 1.9), 1.25, head=.3, bands=3)
    for x in (-10.4, -5.2): out.append(block(x - .25, x + .25, 1.4, 3.4, 0, 1.0, 'concrete', .03))
    return out


def pipes():
    out = []
    out += lagged([(6.6, 0, 14.9), (6.6, 0, 16.4), (0, 0, 16.4), (0, 0, L2 + 3.2)], .3, every=2.2)
    out += lagged([(6.6, -1.6, 9.2), (6.6, -4.2, 9.2), (-2, -4.2, 9.2), (-2, -2.7, 9.2), (-2, -2.7, 8.9)], .34)
    out += lagged([(11.3, 0, 13.5), (11.3, 0, 15.6), (6.6, 0, 15.6)], .3)
    out += lagged([(11.3, -1.6, 3.6), (11.3, -5.0, 3.6), (6.6, -5.0, 3.6), (6.6, -1.6, 3.6)], .34)
    for y in (-2.7, 2.7):
        for x in (-9.5, -4.5): out += lagged([(x, y, L1 + 4.0), (x, y, L1 + 4.75), (x, y * .28, L1 + 4.75), (x, y * .28, L2 + .9)], .2, sides=9, bands=False)
    out += lagged([(-3.4, 2.4, 1.9), (-1.2, 2.4, 1.9), (-1.2, 2.4, 6.0)], .26, sides=10)
    out += lagged([(15.6, 3.6, 8.4), (11.3, 3.6, 8.4), (11.3, 1.6, 8.4)], .35, ends=True)
    out += lagged([(15.6, 4.6, 7.2), (3.6, 4.6, 7.2), (3.6, 2.7, 7.2), (.9, 2.7, 7.2)], .35, ends=True)
    for x, y in ((4.0, -4.2), (8.8, -5.0)):   # valves: a body, a yoke, a wheel
        z = 9.2 if y > -4.5 else 3.6
        out += [hk.lathe([(0, -.4), (.48, -.4), (.48, .4), (0, .4)], 12, 'steel', T((x, y, z)) @ hk.turned(y=90), nowear=True), plate(-.12, .12, -.12, .12, .3, 1.2, 'steel', T((x, y, z))), hk.lathe([(0, 1.2), (.4, 1.2), (.4, 1.28), (0, 1.28)], 12, 'steel', T((x, y, z)), nowear=True)]
    for x, y in ((-3, .9), (-5.5, .9)): out.append(hk.lathe([(.16, L2 + 3.0), (.16, L3 + 2.2), (.28, L3 + 2.3), (.28, L3 + 3.2), (.2, L3 + 3.2), (0, L3 + 2.6)], 10, 'painted', T((x, y, 0)), nowear=True))
    return out


def train_far():
    out = []
    for i, x in enumerate(COLS):
        for y in ROWS: out.append(beam((x, y, 0), (x, y, L3 if i < 4 else L2 + 1), .4))
    for y in (-6.4, 6.4):
        for z in (L1, L2, L3): out.append(beam((COLS[0], y, z - .2), (COLS[-1 if z < L3 else 3], y, z - .2), .3, .5))
        for a, b in ((0, 1), (4, 5)): out += [beam((COLS[a], y, 0), (COLS[b], y, L1), .17), beam((COLS[b], y, L1), (COLS[a], y, L2), .17)]
    for z in (L1, L2):
        out += [plate(-15, 15, s - .75, s + .75, z - .1, z) for s in (-6.2, 6.2)]
        for y in (-7, 7): out.append(beam((-15, y, z + 1.0), (15, y, z + 1.0), .1, .12))
    out.append(plate(-15, 3, -5.9, -4.5, L3 - .05, L3 + .05))
    for a, b, r in (((-13, -2.7, L1 + 2.15), (1, -2.7, L1 + 2.15), 1.98), ((-13, 2.7, L1 + 2.15), (1, 2.7, L1 + 2.15), 1.98), ((-13.6, 0, L2 + 2), (1.6, 0, L2 + 2), 1.4), ((6.6, 0, .3), (6.6, 0, 15), 1.78), ((11.3, 0, .3), (11.3, 0, 13.6), 1.78), ((-12.2, 2.4, 1.9), (-3.4, 2.4, 1.9), 1.27)):
        a, b = Vector(a), Vector(b)
        out.append(hk.lathe([(0, 0), (r * .8, .1), (r, .5), (r, (b - a).length - .5), (r * .8, (b - a).length - .1), (0, (b - a).length)], 10, 'painted', T(a) @ Vector((0, 0, 1)).rotation_difference(b - a).to_matrix().to_4x4()))
    out.append(hk.tube([(6.6, 0, 15), (6.6, 0, 16.4), (0, 0, 16.4), (0, 0, 14)], .32, 6, 'painted'))
    for a, b in (((-1.2, -7.6, 0), (-9.6, -7.6, L1)), ((-14, -6.2, L1), (-7.2, -6.2, L2))): out.append(beam(a, b, .95, .25))
    out.append(plate(-15.2, 15.2, -7, 7, 0, .12, 'concrete'))
    return finish('steam_train_far', out, reach=5)


# ---- the rack ----------------------------------------------------------------------------------------------------------------------------------------

LOW, HIGH = 6.95, 8.9                       # the tops of the two tiers' cross beams
PIPES = ((-2.1, LOW, .4), (-1.05, LOW, .32), (0, LOW, .4), (1.5, HIGH, .35), (.5, HIGH, .3), (-.7, HIGH, .4))
TRAYS = ((1.0, LOW), (1.85, LOW), (2.3, HIGH), (-2.1, HIGH))


def rack():
    out = []
    for s in (-1, 1):
        out += [ibeam((0, s * 2.75, .3), (0, s * 2.75, HIGH + .1), .34, .38, .05, up=(1, 0, 0), cap=True), block(-.6, .6, s * 2.75 - .5, s * 2.75 + .5, -.3, .5, 'concrete', .04)]
        for z in (LOW, HIGH): out.append(ibeam((-6, s * 2.75, z - .2), (6, s * 2.75, z - .2), .2, .32, .035))
        for q in (-1, 1): out.append(beam((0, s * 2.75, LOW - .3), (q * 1.9, s * 2.75, HIGH - .35), .13))
    for x in (-4, 0, 4):
        for z in (LOW, HIGH): out.append(beam((x, -2.75, z - .18), (x, 2.75, z - .18), .22, .34))
    for y, z, r in PIPES:
        line = [(-6, y, z + r + .1), (-2, y, z + r + .1), (2, y, z + r + .1), (6, y, z + r + .1)]
        out.append(hk.tube(line, r, 10, 'painted'))   # closed, for the row's last bay
        for x in (-5, -2.6, -.2, 2.2, 4.6): out.append(hk.lathe([(r - .005, -.1), (r + .03, -.06), (r + .03, .06), (r - .005, .1)], 10, 'painted', T((x, y, z + r + .1)) @ hk.turned(y=90), nowear=True))
        for x in (-4, 0, 4): out.append(plate(x - .16, x + .16, y - r * .55, y + r * .55, z - .02, z + .2, 'steel'))
    for y, z in TRAYS:
        u = [(-6, y, z + .06), (-2, y, z + .06), (2, y, z + .06), (6, y, z + .06)]
        for a, b in zip(u[:-1], u[1:]):
            x0, x1, w = a[0], b[0], .3
            v = [(x, y + q, z + h) for x in (x0, x1) for q, h in ((-w, .14), (-w, .02), (w, .02), (w, .14), (-w * .85, .1), (w * .85, .1))]
            out.append(hk.mesh(v, [(0, 1, 7, 6), (1, 2, 8, 7), (2, 3, 9, 8)], 'steel', nowear=True)); out.append(hk.mesh(v, [(4, 10, 11, 5)[::-1]], 'asphalt', nowear=True))
    return finish('pipe_rack', out, reach=4)


def rack_far():
    out = []
    for s in (-1, 1): out += [beam((0, s * 2.75, 0), (0, s * 2.75, HIGH), .36), beam((-6, s * 2.75, LOW - .2), (6, s * 2.75, LOW - .2), .2, .32), beam((-6, s * 2.75, HIGH - .2), (6, s * 2.75, HIGH - .2), .2, .32)]
    for z in (LOW, HIGH): out.append(beam((0, -2.75, z - .18), (0, 2.75, z - .18), .22, .34))
    for y, z, r in PIPES: out.append(hk.tube([(-6, y, z + r + .1), (6, y, z + r + .1)], r, 6, 'painted', cap=False))
    return finish('pipe_rack_far', out, reach=4)


if __name__ == '__main__':
    folder = hk.args()[0]
    hk.reset()
    heat = [dict(at=(x, -.6, z), width=.9, length=4, strength=.8) for x, z in ((6.6, 9.2), (11.3, 4.6), (6.6, 4.4), (11.3, 13.2))] + [dict(at=(x, y, L1 + 4), dir=(0, y, -1), width=.8, length=3.5, strength=.7) for x in (-9.5, -4.5, -7) for y in (-2.7, 2.7)]
    export([finish('steam_train', [*frame(), *decks(), *vessels(), *pipes()], stains=heat, reach=5), train_far(), rack(), rack_far()], folder + '/steam.glb')

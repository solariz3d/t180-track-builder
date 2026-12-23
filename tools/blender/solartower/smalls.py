# tools/blender/solartower/smalls.py: THE SMALL THINGS that stand about the solar tower's power block, cheap enough to repeat.
#   node tools/hub-assets.cjs solartower smalls
# Writes smalls.glb; each origin on the ground at the piece's middle, front +z. What looks along a road or a fence runs along x.
#   yard_lamp       8 m, its head out to +z; the lens is at (0, 7.75, 1.15)      fence_bay   3 m along x, 2.4 m high, posts at both ends' left (-x) edge
#   gate            two leaves shut over 7.5 m along x between its own posts     bollard, skip, pallet_stack, cable_drum, portable_loo, sign_blank (face +z)
#   wash_truck, pickup   nose toward +z, no maker                                spare_facets   six mirror facets, 2.25 x 1.47 m, leaning in a rack
# Surfaces: painted: the body (tint each its own); steel: frames, wheels' hubs; asphalt: tyres, dark glass; timber; concrete. The mirrors of spare_facets are
# `painted` alone in it. `_far` for the two trucks and the skip; the rest are few enough triangles to leave out past 250 m.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from tank import T, bar, beam, block, drum, export, finish, hk, plate, rail
from mathutils import Matrix, Vector


def prism(prof, x0, x1, mat='painted', bevel=.03):
    """A (y, z) outline, counter-clockwise seen from +x, given a width along x."""
    n = len(prof)
    v = [(x, y, z) for x in (x0, x1) for y, z in prof]
    ob = hk.mesh(v, [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], mat)
    if bevel: hk.bevel(ob, bevel, 1)
    hk.uv_box(ob)
    return ob


def wheel(x, y, r=.42, wide=.26, twin=False, sides=12):
    """A tyre and its hub, standing at x (its middle), y."""
    s, w = (1 if x > 0 else -1), wide / 2
    m = T((x, y, r)) @ hk.turned(y=90 * s)
    out = [hk.lathe([(0, -w), (r * .9, -w), (r, -w * .6), (r, w * .6), (r * .9, w), (r * .58, w)], sides, 'asphalt', m, nowear=True), hk.lathe([(r * .58, w), (r * .5, w * .4), (r * .2, w * .5), (r * .18, w * .9), (0, w * .9)], 10, 'steel', m, nowear=True)]
    return out + (wheel(x - s * wide * 1.15, y, r, wide, sides=10)[:1] if twin else [])


def lamp():
    out = [block(-.3, .3, -.3, .3, -.3, .35, 'concrete', .03), hk.lathe([(.1, .3), (.085, 4), (.06, 7.9), (0, 7.95)], 8, 'steel', nowear=True), bar([(0, 0, 7.6), (0, -.5, 7.9), (0, -1.0, 7.9)], .035, sides=5)]
    out += [block(-.17, .17, -1.5, -.8, 7.8, 7.93, 'steel', .02), plate(-.13, .13, -1.42, -.9, 7.77, 7.8, 'painted'), plate(-.09, .09, -.13, -.08, .75, 1.15, 'steel')]
    return finish('yard_lamp', out, reach=2, rays=24)


def fence():
    """Few wires, thick enough to hold at a distance: verticals 0.3 m apart, five across, three strands of barb on the raked tops."""
    out = [bar([(-1.5, 0, -.2), (-1.5, 0, 2.15), (-1.5, .22, 2.42)], .038, sides=5)]
    for z in (.08, .62, 1.16, 1.7, 2.12): out.append(bar([(-1.5, 0, z), (1.5, 0, z)], .018 if .1 < z < 2 else .024))
    for k in range(1, 10): out.append(bar([(-1.5 + .3 * k, 0, .05), (-1.5 + .3 * k, 0, 2.12)], .012))
    for y, z in ((.08, 2.25), (.2, 2.4)): out.append(bar([(-1.5, y, z), (1.5, y, z)], .012))
    return finish('fence_bay', out, reach=1, rays=24)


def gate():
    out = []
    for s in (-1, 1):
        out += [hk.tube([(s * 3.9, 0, 0), (s * 3.9, 0, 2.7)], .09, 8), block(s * 3.9 - .3, s * 3.9 + .3, -.3, .3, -.3, .12, 'concrete', .03)]
        a, b = s * 3.75, s * .06
        for x in (a, b): out.append(bar([(x, 0, .12), (x, 0, 2.3)], .035, sides=5))
        for z in (.15, 1.2, 2.27): out.append(bar([(a, 0, z), (b, 0, z)], .03, sides=5))
        out.append(bar([(a, 0, .15), (b, 0, 1.2)], .025))
        for k in range(1, 12): out.append(bar([(a + (b - a) * k / 12, 0, .15), (a + (b - a) * k / 12, 0, 2.27)], .012))
        for z in (.68, 1.75): out.append(bar([(a, 0, z), (b, 0, z)], .012))
        out.append(plate(a - s * .05, a + s * .2, -.06, .06, .5, .6) if s < 0 else plate(a - .2, a + .05, -.06, .06, .5, .6))
    out += [plate(.5, 1.5, -.05, -.03, 1.3, 1.95, 'painted'), plate(-.12, .12, -.07, .07, 1.05, 1.35, 'steel')]
    return finish('gate', out, reach=1, rays=24)


def bollard():
    return finish('bollard', [hk.lathe([(.13, -.1), (.13, .95), (.09, 1.05), (0, 1.07)], 10, 'painted', nowear=True), hk.lathe([(.135, .7), (.142, .7), (.142, .85), (.135, .85)], 10, 'steel', nowear=True), block(-.28, .28, -.28, .28, -.2, .05, 'concrete', .02)], reach=1, rays=24)


SKIP = [(-1.9, 1.35), (-1.25, .18), (1.25, .18), (1.9, 1.35)]


def skip():
    ob = prism(SKIP, -.9, .9, 'painted', 0)
    out = [ob, plate(-.86, .86, -1.75, 1.75, 1.1, 1.2, 'timber')]
    for s in (-1, 1):
        out += [plate(min(s * .9, s * .99), max(s * .9, s * .99), -1.95, 1.95, 1.27, 1.4, 'painted')]
        out += [plate(min(s * .9, s * .97), max(s * .9, s * .97), y - .05, y + .05, .2, 1.3, 'painted') for y in (-1.0, 0, 1.0)]
        out += [plate(-.95, .95, s * 1.9 - .05, s * 1.9 + .05, 1.27, 1.4, 'painted'), plate(-.75, .75, s * .9 - .12, s * .9 + .12, 0, .2, 'steel')]
        out += [bar([(s * .95, y, .62), (s * 1.12, y, .62)], .05, sides=6) for y in (-.6, .6)]
    for q in ((-.5, -.8, .25), (.2, .5, -.3), (.4, -.9, .1)): out.append(plate(-.06, .06, -.9, .9, 0, .07, 'timber', T((q[0], q[1], 1.28)) @ hk.turned(x=9 * q[2] * 4, z=60 * q[2])))
    return finish('skip', out, reach=1.5, rays=32)


def skip_far(): return finish('skip_far', [prism(SKIP, -.94, .94, 'painted', 0), plate(-.98, .98, -1.95, 1.95, 1.27, 1.4, 'painted')], reach=1.5, rays=32)


def pallets():
    out = []
    for k in range(5):
        m = T((.02 * math.sin(k * 5), .02 * math.cos(k * 3), .145 * k)) @ hk.turned(z=2.5 * math.sin(k * 7))
        out += [plate(-.6, .6, y - .06, y + .06, .122, .144, 'timber', m) for y in (-.44, -.15, .15, .44)]
        out += [plate(x - .05, x + .05, -.5, .5, .0, .122, 'timber', m) for x in (-.55, 0, .55)]
    return finish('pallet_stack', out, reach=1, rays=24)


def cable_drum():
    m = T((0, 0, .95)) @ hk.turned(y=90)
    out = [hk.lathe([(.5, -.42), (.72, -.4), (.72, .4), (.5, .42)], 16, 'asphalt', m, nowear=True)]
    for s in (-1, 1):
        out.append(hk.lathe([(0, s * .5 - .05), (.95, s * .5 - .05), (.95, s * .5 + .05), (0, s * .5 + .05)], 18, 'timber', m, nowear=True))
        out.append(hk.lathe([(0, s * .56 - .02), (.16, s * .56 - .02), (.16, s * .56 + .02), (0, s * .56 + .02)], 8, 'steel', m, nowear=True))
        out += [plate(-.045, .045, -.85, .85, -.02, .02, 'timber', m @ T((q, 0, s * .565))) for q in (-.4, .4)]
        out.append(plate(-.6, .6, s * .72 - .09, s * .72 + .09, 0, .13, 'timber'))
    return finish('cable_drum', out, reach=1, rays=24)


def sign():
    out = [bar([(x, .04, -.2), (x, .04, 2.6)], .035, sides=5) for x in (-.65, .65)]
    return finish('sign_blank', out + [block(-1.0, 1.0, -.03, 0, 1.25, 2.5, 'painted', .01), plate(-.95, .95, 0, .035, 1.5, 1.56), plate(-.95, .95, 0, .035, 2.2, 2.26)], reach=1, rays=24)


def facets():
    """Six mirrors on their long edge, leaning on an A-frame of square tube, timber under them."""
    out = []
    for x in (-1.1, 1.1): out += [beam((x, -.85, .1), (x, .85, .1), .08), beam((x, -.7, .1), (x, 0, 1.75), .07), beam((x, .7, .1), (x, 0, 1.75), .07), plate(x - .1, x + .1, -.85, .85, .14, .2, 'timber')]
    out.append(beam((-1.2, 0, 1.75), (1.2, 0, 1.75), .08))
    for s in (-1, 1):
        for k in range(3):
            m = T((.03 * k * s, s * (.72 + .09 * k - .06), .2)) @ hk.turned(x=s * 22)
            out += [plate(-1.125, 1.125, -.012 if s > 0 else -.02, .02 if s > 0 else .012, 0, 1.47, 'steel', m), plate(-1.11, 1.11, *((.02, .03) if s > 0 else (-.03, -.02)), .015, 1.455, 'painted', m)]
    return finish('spare_facets', out, reach=1, rays=24)


def loo():
    out = [block(-.56, .56, -.56, .56, .1, 2.12, 'painted', .04, (0, 0, .7)), plate(-.6, .6, -.6, .6, 0, .12, 'asphalt'), prism([(-.6, 2.1), (.6, 2.1), (.6, 2.16), (0, 2.4), (-.6, 2.16)], -.6, .6, 'steel', 0)]
    out += [plate(-.42, .42, -.6, -.55, .2, 2.0, 'painted'), plate(-.42, .42, -.615, -.6, 1.72, 1.86, 'asphalt'), plate(.3, .36, -.65, -.6, 1.0, 1.2, 'steel')]
    out += [plate(min(s * .56, s * .6), max(s * .56, s * .6), -.35, .35, z, z + .05, 'asphalt') for s in (-1, 1) for z in (1.7, 1.8, 1.9)]
    out.append(hk.lathe([(.05, 2.1), (.05, 2.65), (0, 2.66)], 6, 'asphalt', T((.4, .4, 0)), nowear=True))
    return finish('portable_loo', out, reach=1.2, rays=32)


# ---- two trucks, nose to Blender -y ---------------------------------------------------------------------------------------------------------------------

def pickup():
    """A plain crew-cab pickup, 5.4 m."""
    low = [(-2.62, .62), (-2.62, .98), (-2.5, 1.12), (-1.15, 1.2), (.95, 1.2), (.95, .5), (-2.5, .5)][::-1]
    cab = [(-1.35, 1.18), (-.62, 1.78), (.6, 1.8), (.92, 1.18)][::-1]
    out = [prism(low, -.93, .93), prism(cab, -.82, .82, 'painted', .05)]
    # the bed: floor, sides, tailgate
    out += [plate(-.93, .93, .95, 2.68, .5, .78, 'painted'), plate(-.93, -.84, .95, 2.68, .78, 1.2, 'painted'), plate(.84, .93, .95, 2.68, .78, 1.2, 'painted'), plate(-.93, .93, 2.62, 2.72, .62, 1.2, 'painted'), plate(-.85, .85, .97, 2.62, .78, .8, 'asphalt')]
    # glass: a dark skin a hair outside the cab
    g = lambda pts: hk.mesh(pts, [(0, 1, 2, 3)], 'asphalt', nowear=True)
    out += [g([(-.74, -1.29, 1.25), (.74, -1.29, 1.25), (.7, -.7, 1.73), (-.7, -.7, 1.73)]), g([(.74, .905, 1.25), (-.74, .905, 1.25), (-.7, .64, 1.74), (.7, .64, 1.74)])]
    for s in (-1, 1):
        for a, b, c, d in (((-1.05, 1.25), (-.2, 1.25), (-.2, 1.7), (-.55, 1.7)), ((-.1, 1.25), (.75, 1.25), (.55, 1.7), (-.1, 1.7))):
            q = [(s * .83, *p) for p in (a, b, c, d)]
            out.append(g(q if s > 0 else q[::-1]))
        out += [plate(s * .98 - .1, s * .98 + .1, -.98, -.86, 1.2, 1.38, 'asphalt'), plate(min(s * .93, s * .95), max(s * .93, s * .95), -2.3, -1.3, .42, .86, 'asphalt'), plate(min(s * .93, s * .95), max(s * .93, s * .95), 1.25, 2.2, .42, .86, 'asphalt')]
        out += wheel(s * .86, -1.8, .39, .25) + wheel(s * .86, 1.72, .39, .25)
        out += [plate(s * .68 - .18, s * .68 + .18, -2.66, -2.55, .84, .98, 'steel'), plate(s * .82 - .08, s * .82 + .08, 2.7, 2.74, .85, 1.1, 'steel')]
        out.append(plate(min(s * .85, s * 1.0), max(s * .85, s * 1.0), -1.2, 1.15, .38, .46, 'asphalt'))
    out += [plate(-.93, .93, -2.74, -2.58, .46, .68, 'steel'), plate(-.93, .93, 2.7, 2.84, .5, .66, 'steel'), plate(-.48, .48, -2.65, -2.6, .72, .98, 'asphalt'), plate(-.7, .7, -2.4, 2.5, .3, .5, 'asphalt')]
    out += [beam((-.88, 1.05, 1.2), (-.88, 1.05, 1.95), .06), beam((.88, 1.05, 1.2), (.88, 1.05, 1.95), .06), beam((-.9, 1.05, 1.93), (.9, 1.05, 1.93), .06), plate(-.8, .8, 1.2, 1.7, .8, 1.25, 'steel')]
    return finish('pickup', out, reach=1.5, rays=32)


def pickup_far():
    out = [prism([(-2.65, .5), (2.7, .5), (2.7, 1.2), (-1.15, 1.2), (-2.6, 1.05)], -.93, .93, 'painted', 0), prism([(.92, 1.18), (.6, 1.8), (-.62, 1.78), (-1.35, 1.18)], -.8, .8, 'asphalt', 0), plate(-.75, .75, -.6, .58, 1.76, 1.83, 'painted')]
    return finish('pickup_far', out + [plate(s * .86 - .13, s * .86 + .13, y - .36, y + .36, 0, .74, 'asphalt') for s in (-1, 1) for y in (-1.8, 1.72)], reach=1.5, rays=32)


def truck():
    """A plain water tanker, 9.4 m, with a spray boom folded up its side, reaching out to -x over the mirrors' edge."""
    cab = [(-4.5, .75), (-2.55, .75), (-2.55, 2.85), (-3.9, 2.9), (-4.35, 1.95), (-4.55, 1.85)]
    out = [prism(cab, -1.18, 1.18, 'painted', .06)]
    g = lambda pts: hk.mesh(pts, [(0, 1, 2, 3)], 'asphalt', nowear=True)
    out.append(g([(-1.05, -4.38, 1.98), (1.05, -4.38, 1.98), (1.0, -3.97, 2.78), (-1.0, -3.97, 2.78)]))
    for s in (-1, 1):
        q = [(s * 1.19, *p) for p in ((-4.15, 1.95), (-3.0, 1.95), (-3.0, 2.65), (-3.82, 2.65))]
        out.append(g(q if s > 0 else q[::-1]))
        out += [plate(s * 1.4 - .1, s * 1.4 + .1, -4.3, -4.2, 1.8, 2.5, 'asphalt'), bar([(s * 1.18, -4.2, 2.5), (s * 1.4, -4.25, 2.5)], .02), plate(s * .85 - .22, s * .85 + .22, -4.66, -4.5, .8, 1.02, 'steel')]
        out += wheel(s * 1.05, -3.55, .52, .3) + wheel(s * 1.05, 1.9, .52, .28, True) + wheel(s * 1.05, 3.2, .52, .28, True)
        out += [beam((s * .45, -4.3, .82), (s * .45, 4.5, .82), .1, .26, cap=True), plate(min(s * .8, s * 1.2), max(s * .8, s * 1.2), 1.2, 3.9, 1.12, 1.17, 'steel'), plate(s * .95 - .22, s * .95 + .22, -1.9, .7, .6, 1.05, 'steel'), plate(s * 1.0 - .12, s * 1.0 + .12, 4.5, 4.6, .9, 1.05, 'steel')]
    out += [plate(-1.18, 1.18, -4.75, -4.5, .5, .8, 'steel'), plate(-.7, .7, -4.6, -4.53, 1.1, 1.65, 'asphalt'), plate(-1.15, 1.15, 4.45, 4.55, .7, .9, 'steel')]
    # the tank: an oval barrel on saddles, a walk and hatches along the top
    m = T((0, 0, 2.12)) @ Matrix.Diagonal((1.0, 1, .86, 1))
    body = drum((0, -2.35, 0), (0, 4.4, 0), 1.17, 'painted', 20, .16, step=2.2, bands=3)
    for o in body: o.data.transform(m); hk.uv_box(o)
    out += body + [plate(-.95, .95, y - .1, y + .1, .95, 1.4, 'steel') for y in (-1.4, 1.0, 3.4)] + [plate(-.3, .3, -1.8, 3.9, 3.1, 3.16, 'steel')]
    out += [hk.lathe([(.27, 3.05), (.27, 3.3), (0, 3.34)], 10, 'steel', T((0, y, 0)), nowear=True) for y in (-.6, 2.2)]
    out += [plate(-.6, .6, 4.45, 5.0, .95, 1.75, 'steel'), hk.lathe([(0, -.3), (.24, -.3), (.24, .3), (0, .3)], 10, 'painted', T((.1, 4.75, 1.95)) @ hk.turned(y=90), nowear=True)]
    # the boom: a mast behind the cab, an arm out and up, the spray bar with its nozzles
    out += [beam((-.9, -2.42, .9), (-.9, -2.42, 3.6), .2), beam((-.9, -2.42, 3.5), (-3.1, -2.42, 5.6), .14, .2), beam((-1.0, -2.42, 2.7), (-2.0, -2.42, 4.45), .08), beam((-3.1, -2.42, 5.7), (-3.1, -2.42, 2.2), .1, .12), bar([(-3.2, -2.42, 5.6), (-3.2, -2.42, 2.25)], .035, sides=5)]
    out += [plate(-3.42, -3.2, -2.45, -2.39, 2.4 + .4 * k, 2.45 + .4 * k, 'steel') for k in range(8)]
    out += [bar([(.35, 4.5, 1.2 + .28 * k), (.75, 4.5, 1.2 + .28 * k)], .018) for k in range(7)] + [bar([(x, 4.5, .9), (x, 4.5, 3.2), (x, 4.0, 3.2)], .025) for x in (.35, .75)]
    return finish('wash_truck', out, reach=2, rays=32)


def truck_far():
    out = [prism([(-4.55, .6), (-2.55, .6), (-2.55, 2.85), (-3.9, 2.9), (-4.4, 1.9)], -1.18, 1.18, 'painted', 0), plate(-1.1, 1.1, -4.42, -3.95, 1.95, 2.7, 'asphalt'), plate(-1.0, 1.0, -2.6, 4.5, .55, 1.1, 'asphalt')]
    body = hk.lathe([(0, -2.4), (1.1, -2.3), (1.17, -2.1), (1.17, 4.2), (1.1, 4.4), (0, 4.45)], 10, 'painted', hk.turned(x=-90), nowear=True)
    body.data.transform(T((0, 0, 2.12)) @ Matrix.Diagonal((1.0, 1, .86, 1)))
    out += [body] + [plate(s * 1.0 - .2, s * 1.0 + .2, y - .5, y + .5, 0, 1.02, 'asphalt') for s in (-1, 1) for y in (-3.55, 1.9, 3.2)]
    out += [beam((-.9, -2.42, 3.4), (-3.1, -2.42, 5.6), .2), beam((-3.1, -2.42, 5.7), (-3.1, -2.42, 2.2), .16), beam((-.9, -2.42, .9), (-.9, -2.42, 3.6), .22)]
    return finish('wash_truck_far', out, reach=2, rays=32)


if __name__ == '__main__':
    folder = hk.args()[0]
    hk.reset()
    export([f() for f in (lamp, fence, gate, bollard, skip, skip_far, pallets, truck, truck_far, pickup, pickup_far, sign, cable_drum, facets, loo)], folder + '/smalls.glb')

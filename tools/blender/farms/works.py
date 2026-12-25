# tools/blender/farms/works.py: THE TERRACED FARMS' CLOSE-UP PROPS, one file: pump house, tool shed, sluice, round tank, a bay of solar shade, field crates.
#   node tools/hub-assets.cjs farms        (or: blender -b --factory-startup -P works.py -- <out> <downloads> [shed tank ...] for some of them)
# Nodes: pumphouse, shed, sluice, tank, tank_water (its surface alone, 2.75 m up), shade, crates; each with its _far. Blender's frame: the front is -Y.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dam'))
sys.dont_write_bytecode = True
from _parts import *

P = 'painted'
Q = lambda f: [f(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]


# ---- from afar: a few big shapes, true to size -------------------------------------------------------------------------------------------------------

def pumphouse_far():
    f = [slab((-4.5, 4.5), (-3.25, 3.25), (2.2, 4.5), 'concrete', 0), slab((-4.55, 4.55), (-3.3, 3.3), (-.4, 2.2), 'sandstone', 0), slab((-5.2, 5.2), (-3.95, 3.95), (4.5, 4.8), 'concrete', 0),
         slab((-3.4, -1.0), (-3.33, -3.2), (0, 2.7), P, 0), hk.hollow(slab((.4, 3.6), (-3.27, -3.2), (3.2, 3.75), P, 0), .85)]
    f += [hk.tube([(4.5, y, .9), (x, y, .9)], .2, 6, P) for y, x in ((-1.3, 6.9), (1.3, 6.0))] + [hk.tube([(5.9, 1.3, 1.0), (5.9, 1.3, 0)], .2, 6, P)]
    f += [hk.hollow(hk.box((1.9, 1.05, .05), 0, P, T((-2.9 + k * 1.96, .6, 5.15)) @ RX(22)), .7) for k in range(4)]
    return f


def shed_far():
    f = [building((-1.5, 1.5, -2, 2), (-.3, 2.15), [dict(side='f', u=(-.55, .4), z=(0, 1.8), deep=.6, dark=.9)], 'sandstone', 5, 3, (), None, 0), slab((-1.62, 1.62), (-2.12, 2.12), (2.1, 2.4), 'adobe', 0), slab((-.6, -.55), (-2.8, -2), (.02, 1.78), 'timber', 0)]
    return f + [slab((-1.85, 1.85), (y - .07, y + .07), (1.98, 2.12), 'timber', 0) for y in (-1.6, -.8, 0, .8, 1.6)]


def sluice_far():
    return [slab(sorted((s * .7, s * .45)), (-.25, .25), (-.6, 1.0), 'concrete', 0) for s in (-1, 1)] + [slab((-.7, .7), (-.2, .2), (.88, 1.05), 'concrete', 0), slab((-.45, .45), (-.03, .03), (-.25, .6), P, 0),
        slab((-.03, .03), (-.03, .03), (.5, 1.6), P, 0), hk.lathe([(.2, 1.6), (.2, 1.64), (0, 1.64)], 8, P)]


def tank_far():
    return [hk.lathe([(4.5, -.4), (4.5, 2.9), (4.62, 2.9), (4.62, 3.2), (4.2, 3.2), (4.2, .3), (0, .3)], 28, 'concrete', uv_radius=4.5), slab((-.25, .25), (-4.95, -4.75), (.3, 3.9), P, 0), hk.tube([(4.9, 0, 0), (4.9, 0, 3.6), (4.0, 0, 3.6)], .1, 5, P)]


def shade_far():
    f = [slab((x - .04, x + .04), (y - .04, y + .04), (0, 2.8), P, 0) for x in (-1.35, 1.35) for y in (-1.35, 1.35)] + [slab((-2, 2), (y - .04, y + .04), (2.66, 2.8), P, 0) for y in (-1.35, 1.35)]
    return f + [hk.hollow(hk.box((3.9, .4, .04), 0, P, T((0, -2 + 4 / 7 * (k + .5), 3.0)) @ RX(24)), .75) for k in range(7)]


def crates_far():
    return [slab((-1.0, -.4), (-.2, .2), (0, .3), 'timber', 0), slab((-.95, -.35), (-.18, .22), (.3, .6), 'timber', 0), slab((-.3, .3), (-.25, .15), (0, .3), 'timber', 0),
            slab((-.25, .25), (.4, .75), (0, .5), 'adobe', 0), slab((.7, 1.5), (-.7, .5), (.4, .7), 'timber', 0), hk.lathe([(.4, 0), (.4, .16), (0, .16)], 8, P, T((-.1, -.8, 0)))]


# ---- up close ----------------------------------------------------------------------------------------------------------------------------------------

def gate_valve(m, r, sides=24):
    """A gate valve on a pipe of radius r: the pipe runs along local X through the origin, the stem and its wheel stand on local Z."""
    o = [hk.lathe([(r, -.26), (r + .06, -.2), (r + .06, .2), (r, .26)], sides, P, m @ RY(90))]
    o += [hk.lathe([(r * .85, .02), (r * .85, r + .16), (r * 1.15, r + .165), (r * 1.15, r + .22), (r * .75, r + .225), (r * .55, r + .42), (r * .3, r + .44), (r * .3, r + .52), (0, r + .52)], 18, P, m)]
    o += ring(r * 1.0, 6, lambda p: nut(m @ p @ T((0, 0, r + .22)), .022, 'steel'))
    o.append(hk.tube([(0, 0, r + .5), (0, 0, r + .78)], .02, 8, 'steel', matrix=m))
    return o + wheel(m @ T((0, 0, r + .72)), .24, .014, 5, P, 22)


def quoins(box, z, out, rnd, high=.3, long=.56, short=.36):
    """Bigger dressed stones at the corners, long side and short side by turns."""
    o, n = [], round((z[1] - z[0]) / high); h = (z[1] - z[0]) / n
    for i, (x, sx) in enumerate(((box[0], -1), (box[1], 1))):
        for j, (y, sy) in enumerate(((box[2], -1), (box[3], 1))):
            for k in range(n):
                a, b = (long, short) if (k + i + j) % 2 else (short, long)
                q = rnd.uniform(-.008, .012)
                s = slab(sorted((x - sx * a, x + sx * (out + q))), sorted((y - sy * b, y + sy * (out + q))), (z[0] + k * h + .004, z[0] + (k + 1) * h - .004), 'sandstone', .016)
                o.append(shift(hk.roughen(s, .02, .35), (x, y, k), 9))
    return o


def pumphouse():
    B = (-4.5, 4.5, -3.25, 3.25); rnd = random.Random(7)
    door = dict(side='f', u=(-3.4, -1.0), z=(0, 2.75), deep=.3)
    W = [('f', u) for u in (.75, 2.0, 3.25)] + [('b', u) for u in (-2.5, 0, 2.5)]
    H = [door] + [dict(side=s, u=(u - .5, u + .5), z=(3.15, 3.8), deep=.24, dark=.2) for s, u in W] + [dict(side='l', u=(-.9, .9), z=(2.9, 3.8), deep=.1), dict(side='r', u=(-.7, .7), z=(3.0, 3.7), deep=.1)]
    spouts = [('f', -4.0), ('f', 0), ('f', 4.05), ('b', -3.8), ('b', 3.8)]
    marks = {s: [u + d for q, u in spouts if q == s for d in (-.28, 0, .28)] for s in 'fb'}
    o = [hk.roughen(building(B, (-.4, 4.55), H, 'concrete', 1.1, .8, (2.9,), marks, levels=(2.0, 2.23, 2.5)), .005, .8)]
    for s, n in (('f', 9), ('b', 9), ('r', 6), ('l', 6)):
        a = B[1] if s in 'fb' else B[3]; o += plugs(B, s, [-a + 2 * a * (k + .5) / n for k in range(n)], (2.55, 4.0), H)
    # the lower half, coursed red stone, with a concrete drip course on it
    o += [masonry(B, s, (0, 2.1), [dict(door, u=(-3.56, -.84))], (.52, .3), .055, .006, rnd=rnd, ends=.37, rough=.008) for s in 'fbrl'] + quoins(B, (0, 2.1), .06, rnd, .35)
    for x in ((-4.6, -3.56), (-.84, 4.6)): o.append(slab(x, (-3.36, -3.2), (2.1, 2.22), 'concrete', .012, 4))
    o += [slab((-4.6, 4.6), (3.2, 3.36), (2.1, 2.22), 'concrete', .012, 6)] + [slab(sorted((s * 4.45, s * 4.6)), (-3.18, 3.18), (2.1, 2.22), 'concrete', .012, 5) for s in (-1, 1)]
    o += [slab((-4.68, 4.68), (-3.43, 3.43), (-.4, .05), 'concrete', .02, 5)]
    # the door: a concrete surround, two steel leaves with pressed panels
    o += [slab((x - .08, x + .08), (-3.35, -3.1), (.0, 2.75), 'concrete', .012, 3) for x in (-3.48, -.92)] + [slab((-3.62, -.78), (-3.37, -3.1), (2.75, 2.97), 'concrete', .012, 3), slab((-3.7, -.7), (-3.95, -3.2), (-.2, .09), 'concrete', .02, 2)]
    m = T((-2.2, -2.95, 1.42)) @ FRONT
    o.append(border(m, 2.4, 2.66, .07, .09))
    for s in (-1, 1):
        o.append(hk.box((1.12, 2.5, .05), .006, P, m @ T((s * .565, 0, .04))))
        for y, h in ((-.62, .95), (.55, 1.05)): o += [hk.box((.8, h, .014), 0, P, m @ T((s * .565, y, .07))), border(m @ T((s * .565, y, .064)), .92, h + .12, .035, .022, P, True)]
        o += [hk.lathe([(.02, -.08), (.02, .08), (0, .08)], 8, 'steel', m @ T((s * 1.135, y, .075)) @ RX(-90)) for y in (-.9, 0, .9)]
        o.append(hk.tube(hk.fillet([(s * .08, -.16, .06), (s * .08, -.16, .12), (s * .08, .1, .12), (s * .08, .1, .06)], .02, 2), .011, 6, 'steel', matrix=m))
    o += [hk.box((.05, 2.5, .02), 0, P, m @ T((0, 0, .072))), hk.box((.3, .06, .025), 0, 'steel', m @ T((0, .2, .085))), hk.box((.07, .09, .035), .008, 'steel', m @ T((0, .11, .1)))]
    for s, u in W: o += window(T(on(B, s, u, 3.475, .24)) @ TO[s], .98, .63)
    o += louvre(T(on(B, 'l', 0, 3.35, .095)) @ TO['l'], 1.72, .82, 6) + louvre(T(on(B, 'r', 0, 3.35, .095)) @ TO['r'], 1.32, .62, 5)
    # the roof slab, its kerb and the panels on their frames
    o += [slab((-5.2, 5.2), (-3.95, 3.95), (4.5, 4.74), 'concrete', .018, 6), slab((-5.12, 5.12), (-3.87, 3.87), (4.74, 4.8), 'concrete', 0)]
    for k in range(4):
        x = -3.05 + k * 2.03; m = T((x, .5, 5.2)) @ RX(22)
        o += [border(m @ T((0, 0, -.02)), 1.96, 1.12, .035, .04, P, True), hk.mesh([(-.98, -.56, -.02), (.98, -.56, -.02), (.98, .56, -.02), (-.98, .56, -.02)], [(3, 2, 1, 0)], P, None, m)]
        o += [hk.hollow(hk.mesh([(a, -.53, .008), (a + .3, -.53, .008), (a + .3, .53, .008), (a, .53, .008)], [(0, 1, 2, 3)], P, None, m), .9) for a in [-.93 + j * .312 for j in range(6)]]
        for sx in (-.7, .7):
            o += [beam((x + sx, -.02, 4.8), (x + sx, -.02, 4.97), .04, .04), beam((x + sx, 1.0, 4.8), (x + sx, 1.0, 5.38), .04, .04), beam((x + sx, -.02, 4.82), (x + sx, 1.0, 5.33), .03, .03), slab((x + sx - .12, x + sx + .12), (-.2, 1.2), (4.8, 4.88), 'concrete', 0)]
        o.append(beam((x - .9, -.0, 4.97), (x + .9, -.0, 4.97), .04, .04)); o.append(beam((x - .9, .98, 5.36), (x + .9, .98, 5.36), .04, .04))
    # out of the +x end: the delivery pipe with its valve, and the suction pipe turning down into its sump
    for y in (-1.3, 1.3): o += [slab((4.45, 4.62), (y - .36, y + .36), (.54, 1.26), 'concrete', .02), hk.lathe([(.32, .02), (.3, .045), (.2, .05)], 20, P, T((4.6, y, .9)) @ RY(90))]
    o += [hk.tube([(4.4, -1.3, .9), (6.88, -1.3, .9)], .2, 20, P, cap=False), hk.tube(hk.fillet([(4.4, 1.3, .9), (5.9, 1.3, .9), (5.9, 1.3, -.4)], .34, 6), .2, 20, P, cap=False)]
    for x, y in ((5.05, -1.3), (6.02, -1.3), (5.05, 1.3)): o += flange(T((x, y, .9)) @ RY(90), .2, .09, .028, 6, .028, 18)
    o += flange(T((5.9, 1.3, .32)), .2, .09, .028, 6, .028, 18)
    o += [hk.lathe([(.2, -.03), (.29, -.03), (.29, 0), (.185, 0), (.185, -.5), (0, -.5)], 22, P, T((6.9, -1.3, .9)) @ RY(90)), *ring(.25, 8, lambda p: hk.hollow(hk.lathe([(.016, .002), (0, .002)], 6, P, T((6.9, -1.3, .9)) @ RY(90) @ p), .9))]
    o += gate_valve(T((5.53, -1.3, .9)), .2)
    for x, y in ((6.45, -1.3), (5.4, 1.3)): o += [slab((x - .16, x + .16), (y - .3, y + .3), (-.3, .74), 'concrete', .025, 3), flat([(x, y + .21 * math.cos(a), .9 + .21 * math.sin(a)) for a in [math.pi * k / 10 for k in range(11)]], .05, .008, P, up=(1, 0, 0))]
    o += [slab((5.45, 6.35), (.85, 1.75), (-.4, .12), 'concrete', .03, 2), slab((4.66, 7.05), (-1.75, -.85), (-.4, .04), 'concrete', .03, 2)]
    g = T((6.28, -1.3, 1.1)); o += [hk.tube([(0, 0, -.02), (0, 0, .14)], .012, 6, 'steel', matrix=g), hk.lathe([(.06, -.02), (.06, .025), (0, .026)], 14, P, g @ T((0, 0, .2)) @ FRONT)]   # a pressure gauge
    # the cabinet with its conduit, the bench, the lamp over the door, the spouts
    o += [slab((-.45, .2), (-3.58, -3.3), (.85, 1.95), P, .012), slab((-.41, .16), (-3.595, -3.58), (.89, 1.91), P, 0), slab((.08, .11), (-3.62, -3.595), (1.35, 1.5), 'steel', 0), slab((-.5, .25), (-3.62, -3.28), (1.95, 1.99), P, 0)]
    o += [hk.tube(hk.fillet([(-.25, -3.45, 1.9), (-.25, -3.45, 2.5), (-.25, -3.28, 2.5), (-.25, -3.28, 4.5)], .06, 3), .02, 6, P), hk.tube([(-.05, -3.45, .9), (-.05, -3.45, 0)], .02, 6, P)]
    o += [slab((1.0, 3.3), (-3.93, -3.48), (.42, .52), 'concrete', .015, 4)] + [shift(hk.roughen(slab((x - .17, x + .17), (-3.88, -3.52), (-.1, .42), 'sandstone', .025, 1), .02, .3), (x,), 5) for x in (1.4, 2.9)]
    o += [slab((-2.4, -2.0), (-3.5, -3.25), (3.2, 3.3), P, 0), hk.hollow(slab((-2.36, -2.04), (-3.48, -3.3), (3.18, 3.2), P, 0), .3)]
    for s, u in spouts:
        m = T(on(B, s, u, 4.28)) @ TO[s]; o += [hk.lathe([(.055, -.02), (.055, .3), (.045, .3), (.045, .05), (0, .05)], 10, P, m @ RX(6)), hk.lathe([(.11, 0), (.11, .012), (.055, .012)], 10, P, m)]
    st = [down(on(B, s, u, 4.22), .16, 3.8) for s, u in spouts] + [down(on(B, s, u + d, 3.16), .09, 1.0, .6) for s, u in W for d in (-.46, .46)] + [down((x, -3.32, 2.8), .12, 1.2, .5) for x in (-3.5, -.9)]
    st += [down((4.6, y, .7), .22, .8, .8) for y in (-1.3, 1.3)] + [down((x, y, .72), .2, .7, .7) for x, y in ((6.45, -1.3), (5.4, 1.3))] + [down((x, y, 4.72), .2, .25, .6) for y in (-3.95, 3.95) for x in (-4, -1.5, 1, 3.4)]
    return o, st


def lean(p):
    """The shed's walls draw in a little as they rise, and bulge where they have settled."""
    n = noise3(p)
    return Vector((p.x * (1 - .032 * p.z) + n.x * .03, p.y * (1 - .026 * p.z) + n.y * .03, p.z + n.z * .012))


def noise3(p): return hk.noise.noise_vector(Vector(p) / 1.1)


def shed():
    B = (-1.5, 1.5, -2, 2); rnd = random.Random(21)
    door, win = dict(side='f', u=(-.55, .4), z=(0, 1.78), deep=1.1, dark=.93), dict(side='r', u=(.35, .8), z=(1.15, 1.55), deep=.35, dark=.9)
    skin = building(B, (-.3, 2.2), [door, win], 'adobe', .3, .22, (), None, .03)
    # above a ragged line the wall is plastered, and the plaster stands proud of the stones' beds
    for v in skin.data.vertices:
        p = v.co.copy(); edge = 1.5 + .28 * hk.noise.noise((p.x * 1.1, p.y * 1.1, 4))
        if p.z > edge:
            for i, w in ((0, 1.5), (1, 2.0)):
                if abs(abs(p[i]) - w) < .035: v.co[i] = math.copysign(abs(p[i]) + .052 * min(1, (p.z - edge) / .12), p[i])
        v.co = lean(v.co) + hk.noise.noise_vector(p / .35) * .012
    o = [skin]
    H = [dict(door, u=(-.68, .53), z=(0, 1.95)), dict(win, u=(.27, .88), z=(1.07, 1.63))]
    for s in 'fbrl':
        c = masonry(B, s, (0, 1.78), H, (.32, .2), .055, .005, rnd, 'sandstone', None, .25, .015)
        for v in c.data.vertices: v.co = lean(v.co)
        o.append(c)
    q = quoins(B, (0, 1.75), .045, rnd, .22, .42, .27)
    for b in q: hk.roughen(b, .05, .2)
    for b in q:
        for v in b.data.vertices: v.co = lean(v.co)
    o += q
    # timber: the door's frame, its lintel, the window's
    o += [beam((x, -1.99, .0), (x + .015, -1.95, 1.8), .12, .16, 'timber', .012, (0, 1, 0)) for x in (-.6, .455)] + [beam((-.95, -1.98, 1.87), (.8, -1.97, 1.88), .22, .16, 'timber', .02), beam((1.47, .2, 1.61), (1.46, .95, 1.61), .16, .1, 'timber', 0)]
    # the door stands ajar on strap hinges
    m = T((-.54, -2.06, .05)) @ RZ(-52); widths = (.2, .17, .19, .16, .2); x = 0
    for k, w in enumerate(widths):
        o.append(shift(hk.box((w - .008, .03, 1.68 - .02 * (k % 3)), .004, 'timber', m @ T((x + w / 2, 0, .84))), (k, 1), 4)); x += w
    for z in (.3, 1.38):
        o.append(shift(hk.box((.13, .028, .88), 0, 'timber', m @ T((.46, .028, z)) @ RY(90)), (z,), 4)); o.append(hk.box((.6, .008, .045), 0, 'steel', m @ T((.27, -.02, z))))
        o += [nut(m @ T((q, -.022, z)) @ FRONT, .014) for q in (.12, .3, .48)]
    o.append(beam(m @ Vector((.08, .045, .36)), m @ Vector((.84, .045, 1.3)), .1, .026, 'timber', 0, (0, 0, 1)))
    o.append(hk.tube(hk.fillet([m @ Vector((.82, -.015, .78)), m @ Vector((.82, -.07, .78)), m @ Vector((.82, -.07, .95)), m @ Vector((.82, -.015, .95))], .02, 2), .009, 6, 'steel'))
    # the roof: poles across, sticks over them, flat stones along the edge, a skin of mud
    for k in range(7):
        y = -1.72 + k * .575 + rnd.uniform(-.05, .05); r = rnd.uniform(.062, .085); e = [rnd.uniform(.27, .48) for _ in range(2)]
        p = [(-1.5 - e[0], y, 2.1), (-.5, y + rnd.uniform(-.03, .03), 2.12), (.6, y, 2.11), (1.5 + e[1], y + rnd.uniform(-.04, .04), 2.1)]
        t = hk.tube(p, r, 9, 'timber'); o.append(shift(hk.roughen(t, .014, .3), (k, 9), 4))
    for k in range(27):
        x = -1.6 + k * .123; o.append(shift(hk.tube([(x, -2.2 - rnd.uniform(0, .09), 2.195), (x + rnd.uniform(-.03, .03), 2.2 + rnd.uniform(0, .09), 2.195)], rnd.uniform(.016, .026), 5, 'timber'), (k, 3), 4))
    for a, b in (((-1.68, -2.16), (1.68, -2.16)), ((1.68, -2.0), (1.68, 2.0)), ((1.68, 2.16), (-1.68, 2.16)), ((-1.68, 2.0), (-1.68, -2.0))):
        a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b - a).length; u = 0
        while u < L - .1:
            w = min(rnd.uniform(.22, .46), L - u); c = a.lerp(b, (u + w / 2) / L); ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
            o.append(shift(hk.roughen(hk.box((w - .015, rnd.uniform(.28, .4), rnd.uniform(.035, .055)), 0, 'sandstone', T((c.x, c.y, 2.24)) @ RZ(ang + rnd.uniform(-4, 4))), .03, .2), (u, c.x, c.y), 9)); u += w
    o.append(hk.roughen(hk.box((3.36, 4.3, .15), .05, 'adobe', T((0, 0, 2.325)), 2, 11), .035, .4))
    # what leans on the wall: a spade, a hoe, a rake; a bucket
    for k, (x, tilt) in enumerate(((.78, .05), (1.02, -.04), (1.28, .07))):
        foot, head = Vector((x, -2.46, .3 if k == 0 else .02)), Vector((x + tilt, -2.09, 1.48 + .06 * k)); o.append(shift(hk.tube([foot, head], .016, 7, 'timber'), (k, 5), 4))
        d = (head - foot).normalized()
        if k == 0:
            f = T(foot) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
            pts = [(-.1, 0), (.1, 0), (.105, -.17), (.06, -.26), (0, -.29), (-.06, -.26), (-.105, -.17)]
            o += [hk.mesh([(a, -.012 + abs(a) * .2, b) for a, b in pts] + [(a, abs(a) * .2, b) for a, b in pts], [tuple(range(6, -1, -1)), tuple(range(7, 14))] + [((i + 1) % 7, 7 + (i + 1) % 7, 7 + i, i) for i in range(7)], 'steel', None, f), hk.lathe([(.024, -.05), (.018, .16), (0, .16)], 8, 'steel', f), hk.box((.15, .025, .025), 0, 'timber', T(head))]
        elif k == 1: o += [hk.box((.17, .15, .008), 0, 'steel', T(foot + Vector((0, -.06, .02))) @ RX(25))]
        else: o += [hk.box((.36, .025, .025), 0, 'steel', T(foot + Vector((0, 0, .06))))] + [hk.box((.008, .01, .09), 0, 'steel', T(foot + Vector((-.16 + j * .04, -.03, .03))) @ RX(-25)) for j in range(9)]
    o.append(hk.lathe([(0, .02), (.105, .02), (.11, 0), (.15, .29), (.157, .3), (.15, .305), (.143, .29), (.105, .06), (0, .06)], 18, P, T((-1.08, -2.36, 0))))
    o.append(hk.tube([(.15 * math.cos(a), .15 * math.sin(a) * .5, .3 - .11 * math.sin(a)) for a in [math.pi * k / 8 for k in range(9)]], .005, 4, 'steel', matrix=T((-1.08, -2.36, 0)) @ RZ(25)))
    return o, [down((x, -2.02, 2.2), .22, 1.3, .7) for x in (-1.1, 1.2)] + [down((1.52, y, 2.2), .25, 1.5, .7) for y in (-1.2, 1.4)] + [down((-1.52, y, 2.2), .25, 1.4, .6) for y in (-.4, 1.1)]


def sluice():
    o = []
    for s in (-1, 1):
        c = [(s * .7, -.25), (s * .43, -.25), (s * .43, -.05), (s * .5, -.05), (s * .5, .05), (s * .43, .05), (s * .43, .25), (s * .7, .25)]
        if s > 0: c = c[::-1]
        z = [-.6, -.2, .2, .55, .98]; n = 8
        pier = hk.mesh([(x, y, h) for h in z for x, y in c], [(n * j + i, n * j + (i + 1) % n, n * j + n + (i + 1) % n, n * j + n + i) for j in range(4) for i in range(n)] + [tuple(range(4 * n, 5 * n))], 'concrete')
        o.append(hk.roughen(hk.bevel(pier, .014, 1, 60), .006, .3))
        # the steel guide in its groove, bolted on
        for y in (-.055, .055): o.append(slab(sorted((s * .43, s * .475)), (y - .006, y + .006), (-.36, 1.0), 'steel', 0))
        o.append(slab(sorted((s * .39, s * .43)), (.05, .07), (-.36, .98), 'steel', 0)); o.append(slab(sorted((s * .39, s * .43)), (-.07, -.05), (-.36, .98), 'steel', 0))
        o += [slab(sorted((s * .5, s * .56)), (-.045, .045), (.98, 1.44), P, .006), slab(sorted((s * .44, s * .64)), (-.11, .11), (.98, 1.0), P, 0)] + [nut(T((s * .6, y, 1.0)), .018, 'steel', .02) for y in (-.075, .075)]
    o += [hk.roughen(slab((-.44, .44), (-.25, .25), (-.6, -.36), 'concrete', .012, 2), .004, .3)]
    # the gate: a plate with ribs and a lifting eye, standing a hand's breadth open
    z0, z1 = -.24, .56
    o += [slab((-.465, .465), (-.012, .012), (z0, z1), P, 0)] + [slab((-.42, .42), (-.05, -.012), (z - .02, z + .02), P, 0) for z in (z0 + .06, .12, z1 - .04)] + [slab((x - .012, x + .012), (-.05, -.012), (z0 + .06, z1 - .04), P, 0) for x in (-.2, .2)]
    o += [slab((-.05, .05), (-.05, .05), (z1 - .06, z1 + .1), P, .008), hk.lathe([(.022, -.07), (.022, .07), (0, .07)], 8, 'steel', T((0, 0, z1 + .05)) @ FRONT)]
    # the yoke, the nut's housing, the threaded stem and the wheel
    o += [slab((-.62, .62), sorted((y * .05, y * .085)), (1.38, 1.48), P, .005) for y in (-1, 1)] + [slab((-.14, .14), (-.1, .1), (1.48, 1.495), P, 0)]
    o += [nut(T((x, y, 1.495)), .016) for x in (-.11, .11) for y in (-.07, .07)] + [nut(T((s * .53, -.085, 1.43)) @ FRONT, .018) for s in (-1, 1)]
    o.append(hk.lathe([(.075, 1.495), (.075, 1.53, .004), (.05, 1.54), (.05, 1.6), (0, 1.6)], 16, P))
    th = [(.0165 + (.0045 if k % 2 else 0), z1 + .1 + k * .021) for k in range(50)]
    o.append(hk.lathe(th + [(0, th[-1][1] + .004)], 8, 'steel', nowear=True)); o += wheel(T((0, 0, 1.635)), .21, .013, 5, P, 24)
    return o, [down((s * .55, y, .98), .09, 1.1, .9) for s in (-1, 1) for y in (-.25, .25)] + [down((s * .43, 0, .9), .1, 1.2, .8) for s in (-1, 1)] + [down((x, -.02, .5), .1, .6, .6) for x in (-.3, 0, .3)]


def tank():
    R = 4.5; g = .016
    prof = [(R + .28, -.4), (R + .28, .1, .03), (R, .13)] + [q for z in (1.15, 2.2) for q in ((R, z - .022), (R - g, z), (R, z + .022))] + [(R, 2.9), (R + .13, 2.92, .012), (R + .13, 3.2, .03), (4.17, 3.2, .03), (4.17, 2.9), (4.2, 2.88), (4.2, 1.6), (4.2, .3), (0, .3)]
    ang = sorted({round(math.tau * k / 60, 5) for k in range(61)} | {round(math.radians(a), 5) for d in OVER for a in (360 - d - 1.2, 360 - d + 1.2)}); ang[-1] = math.tau
    shell = hk.lathe(prof, mat='concrete', angles=ang, uv_radius=R, step=.8, segments=1)
    o = [hk.roughen(shell, .008, .9)]
    for z in (.7, 1.7, 2.65): o += [hk.hollow(hk.lathe([(.028, .003), (0, .003)], 6, 'concrete', hk.at(a * 22.5 + z * 5, R + .004, z) @ RY(90), nowear=True), .8) for a in range(16)]
    # the ladder, up over the coping and down inside
    a = hk.at(LAD, R + .13) @ RZ(90); o += ladder(a @ T((0, -.24, 0)), .12, 3.2, None, over=.95, stand=.24, stands=[3.05]) + [hk.box((.05, .37, .012), 0, P, a @ T((s * .225, -.055, z))) for s in (-1, 1) for z in (.6, 1.7)]
    for s in (-.225, .225): o.append(hk.tube(hk.fillet([(s, -.24, 4.13), (s, .55, 4.13), (s, .55, 3.18)], .2, 5), .02, 7, P, matrix=a))
    # the inlet: up the wall, a valve at hand height, over the coping and down to the water
    q = hk.at(INLET); r = .1
    o.append(hk.tube(hk.fillet([(R + .42, 0, -.4), (R + .42, 0, 3.62), (R - .75, 0, 3.62), (R - .75, 0, 2.95)], .22, 5), r, 14, P, cap=False, matrix=q))
    o.append(hk.lathe([(r, 2.95), (r + .012, 2.95), (r + .012, 3.05), (r, 3.05)], 14, P, q @ T((R - .75, 0, 0))))
    for z in (.62, 1.38, 3.3): o += flange(q @ T((R + .42, 0, z)), r, .07, .02, 5, .02, 12)
    o += gate_valve(q @ T((R + .42, 0, 1.0)) @ RZ(0) @ RY(90), r, 18)
    for z in (1.75, 2.75): o += [hk.box((.44, .05, .06), 0, P, q @ T((R + .2, 0, z))), hk.lathe([(r + .001, -.03), (r + .014, -.03), (r + .014, .03), (r + .001, .03)], 14, P, q @ T((R + .42, 0, z)))]
    o.append(hk.box((.6, .6, .3), .02, 'concrete', q @ T((R + .45, 0, 0))))
    # the overflow: a stub through the wall that has run for years, and a splash slab under it
    m = hk.at(OVER[0], R, 2.72) @ RY(94)
    o += [hk.lathe([(.09, -.05), (.09, .5), (.078, .5), (.078, .05), (0, .05)], 16, P, m), hk.lathe([(.16, 0), (.16, .014), (.09, .014)], 16, P, m), hk.roughen(hk.box((1.1, 1.0, .16), .03, 'concrete', hk.at(OVER[0], R + .75, .04), 1, 2), .01, .3)]
    o += ring(.13, 6, lambda p: nut(m @ p @ T((0, 0, .014)), .014, 'steel'))
    o += [hk.box((.06, .35, .5), .004, P, hk.at(LAD + 9, R + .03, 1.55)), hk.box((.012, .1, 2.2), 0, P, hk.at(LAD - 8, R + .012, 1.7))]   # a small box, and the gauge board
    pt = lambda d, r, z: tuple(hk.at(d, r, z).translation)
    st = [down(pt(OVER[0], R, 2.62), .2, 2.7), down(pt(OVER[0], R + .02, 2.7), .32, 1.8, .6)] + [down(pt(d, R + .13, 3.15), .2, l, .55) for d, l in ((12, 1.6), (47, 2.4), (150, 2.0), (190, 1.4), (228, 2.5), (263, 1.8), (330, 2.2))]
    st += [down(pt(d, R, z), .16, 1.0, .6) for d, z in ((70, 2.2), (120, 1.15), (175, 2.2), (240, 1.15), (300, 2.2), (345, 1.15))] + [down(pt(d, 4.2, 2.85), .5, 1.1, .8) for d in range(0, 360, 12)]
    return o, st


LAD, INLET, OVER = 90, 20, (128,)          # file angles: the ladder faces the front, the inlet the +x side


def shade():
    o = []; h = 2.8; X, Y = 1.35, 1.35
    for x in (-X, X):
        for y in (-Y, Y):
            o += [slab((x - .04, x + .04), (y - .04, y + .04), (0, h - .14), P, .006), slab((x - .1, x + .1), (y - .1, y + .1), (.05, .065), P, 0), hk.roughen(slab((x - .19, x + .19), (y - .19, y + .19), (-.35, .05), 'concrete', .02), .01, .2)]
            o += [nut(T((x + a, y + b, .065)), .014, 'steel') for a in (-.07, .07) for b in (-.07, .07)] + [slab((x - .1, x + .1), (y - .035, y + .035), (h - .155, h - .14), P, 0)]
    for y in (-Y, Y): o.append(slab((-2, 2), (y - .035, y + .035), (h - .14, h), P, .005))
    for x in (-X, X): o.append(slab((x - .03, x + .03), (-1.97, 1.97), (h, h + .08), P, .005))
    for k in range(7):
        y = -2 + 4 / 7 * (k + .5); m = T((0, y, h + .235)) @ RX(24); w, d = 3.9, .4
        o += [hk.mesh([(a, b, c) for c in (-.018, .018) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], P, None, m)]
        up = .024                                    # the cells lie 6 mm over the panel's own face: at 1.5 the two flickered
        for j in range(4):
            a = -w / 2 + .025 + j * (w - .03) / 4
            o.append(hk.hollow(hk.mesh([(a, -d / 2 + .02, up), (a + (w - .03) / 4 - .02, -d / 2 + .02, up), (a + (w - .03) / 4 - .02, d / 2 - .02, up), (a, d / 2 - .02, up)], [(0, 1, 2, 3)], P, None, m), .9))
        for x in (-X, X): o += [slab((x - .02, x + .02), (y - .13, y - .115), (h + .08, h + .17), P, 0), slab((x - .02, x + .02), (y + .11, y + .125), (h + .08, h + .27), P, 0)]
    # the cables: crossed under the frame, and from each post to its beam's end
    wire = lambda a, b: [hk.tube([a, b], .006, 4, 'steel', cap=False), hk.tube([Vector(a).lerp(Vector(b), .12), Vector(a).lerp(Vector(b), .17)], .014, 6, 'steel')]
    z = h - .06
    o += wire((-X, -Y, z), (X, Y, z)) + wire((-X, Y, z - .02), (X, -Y, z - .02))
    for x in (-X, X):
        for y in (-Y, Y): o += wire((x, y, 2.05), (math.copysign(1.93, x), y, h - .14)) + wire((x, y, 2.05), (x, y * .3, h))
        for z_ in (2.05,): o += [hk.box((.1, .1, .03), 0, P, T((x, y, z_))) for y in (-Y, Y)]
    return o, [down((x, y - .04, h - .15), .05, .8, .8) for x in (-X, X) for y in (-Y, Y)] + [down((x, y - .04, .4), .05, .35, .9) for x in (-X, X) for y in (-Y, Y)]


def crate(m, rnd, w=.6, d=.4, h=.3, load=False):
    o = []; b = lambda s, p, up=False: o.append(shift(hk.box(s, 0, 'timber', m @ T(p) @ (RY(90) if not up else Matrix())), (rnd.random(),), 4))
    for x in (-1, 1):
        for y in (-1, 1): b((.035, .035, h), (x * (w / 2 - .03), y * (d / 2 - .03), h / 2), True)
    for k in range(3):
        z = .055 + k * .095
        for s in (-1, 1): b((.075, .011, w - rnd.uniform(0, .012)), (rnd.uniform(-.004, .004), s * (d / 2 - .006), z))
        for s in (-1, 1): o.append(shift(hk.box((.075, .011, d - .026), 0, 'timber', m @ T((s * (w / 2 - .006), 0, z)) @ RZ(90) @ RY(90)), (rnd.random(),), 4))
    for k in range(4): b((.011, .088, w - .02), (0, -d / 2 + .055 + k * .097, .02))
    if load:
        for k in range(12): o.append(shift(hk.lathe([(0, -.05), (.04, -.033), (.053, 0), (.04, .035), (.012, .045), (.017, .062)], 7, 'sandstone', m @ T((-.21 + (k % 4) * .14 + rnd.uniform(-.02, .02), -.115 + (k // 4) * .115, .23 + rnd.uniform(-.012, .02))) @ hk.turned(rnd.uniform(-60, 60), rnd.uniform(-60, 60)), segments=1), (rnd.random(),), 9))
        o.append(hk.hollow(hk.box((w - .04, d - .04, .01), 0, 'timber', m @ T((0, 0, .2))), .7))
    return o


def sack(m, seed):
    """A tied sack, sat down under its own weight."""
    ob = hk.lathe([(0, 0), (.2, .0), (.255, .05), (.27, .16), (.255, .3), (.215, .42), (.13, .5), (.045, .535), (.04, .56), (.085, .61), (.07, .625), (0, .6)], 18, 'adobe', uv_radius=.27, step=.1)
    for v in ob.data.vertices:
        p = v.co; a = math.atan2(p.y, p.x); r = math.hypot(p.x, p.y)
        if p.z > .44: k = 1 + .16 * math.sin(a * 9); v.co = Vector((p.x * k, p.y * k, p.z))
        elif p.z > .02: k = 1 + .035 * math.sin(a * 5 + seed + p.z * 6) + .03 * math.sin(a * 3 - p.z * 14); v.co = Vector((p.x * k, p.y * k * .8, p.z))
        else: v.co.y *= .8
    hk.roughen(ob, .03, .22); ob.data.transform(m); return [ob, hk.tube([m @ Vector((.05 * math.cos(math.tau * k / 9), .05 * math.sin(math.tau * k / 9), .545)) for k in range(9)], .008, 4, 'timber', closed=True)]


def crates():
    rnd = random.Random(3); o = []
    o += crate(T((-.72, 0, 0)) @ RZ(4), rnd, load=False) + crate(T((-.68, .02, .305)) @ RZ(-7), rnd, load=True) + crate(T((-.02, -.05, 0)) @ RZ(12), rnd, load=True) + crate(T((-.98, -.5, .19)) @ RZ(80) @ RX(68), rnd)
    o += sack(T((-.12, .5, 0)) @ RZ(20), 1) + sack(T((.38, .47, .0)) @ RZ(-30) @ RX(-7), 4)
    path = []
    for k in range(4 * 20 + 1):
        q = k / 20; a = math.tau * q; r = .37 - .045 * math.sin(q * 2.3)
        path.append((-.12 + r * math.cos(a), -.78 + r * math.sin(a), .018 + .029 * q + .006 * math.sin(a * 1.7)))
    path += hk.fillet([(.25, -.68, .125), (.29, -.5, .06), (.44, -.36, .018), (.42, -.08, .016), (.56, .12, .016)], .12, 4)
    o.append(hk.hollow(hk.tube(path, .0165, 6, P), .55)); o.append(hk.tube([(.56, .12, .016), (.585, .165, .016)], .02, 7, 'steel'))
    # the hand cart: a plank bed on two spoked wheels, its handles to the front, resting on its legs
    c = T((1.12, .1, 0)); z = .46
    for s in (-1, 1): o += [beam(c @ Vector((s * .3, .62, z)), c @ Vector((s * .27, -1.05, z + .1)), .055, .07, 'timber', .008), beam(c @ Vector((s * .29, -.42, .0)), c @ Vector((s * .29, -.42, z + .02)), .05, .05, 'timber', 0, (0, 1, 0))]
    for k in range(7): o.append(shift(hk.box((.15, .022, .72), 0, 'timber', c @ T((0, -.4 + k * .157, z + .09 - .009 * k)) @ RY(90) @ RZ(90)), (k, 7), 4))
    for s in (-1, 1):
        for j in range(2): o.append(shift(hk.box((.11, .02, 1.08), 0, 'timber', c @ T((s * .36, .07, z + .17 + j * .12)) @ RX(90) @ RZ(90)), (s, j), 4))
        for y in (-.4, .08, .54): o.append(hk.box((.03, .04, .34), 0, 'timber', c @ T((s * .335, y, z + .21))))
        w = c @ T((s * .46, .2, .3)) @ RY(90)
        o += [hk.lathe([(.27, -.018), (.3, -.02), (.3, .02), (.27, .018), (.27, -.018)], 20, 'steel', w), hk.lathe([(0, -.05), (.04, -.05), (.04, .05), (0, .05)], 10, 'steel', w)] + [hk.tube([w @ Vector((.03 * math.cos(a), .03 * math.sin(a), 0)), w @ Vector((.28 * math.cos(a), .28 * math.sin(a), 0))], .008, 5, 'steel', cap=False) for a in [math.tau * k / 8 for k in range(8)]]
    for j in range(2): o.append(shift(hk.box((.11, .02, .7), 0, 'timber', c @ T((0, .62, z + .17 + j * .12)) @ RY(90)), (j, 8), 4))
    o.append(hk.tube([c @ Vector((-.5, .2, .3)), c @ Vector((.5, .2, .3))], .016, 8, 'steel')); o += [slab((1.12 + s * .29 - .025, 1.12 + s * .29 + .025), (.26, .34), (.3, z), 'timber', 0) for s in (-1, 1)]
    return o, []


NEAR = dict(pumphouse=pumphouse, shed=shed, sluice=sluice, tank=tank, shade=shade, crates=crates)


FAR = dict(pumphouse=pumphouse_far, shed=shed_far, sluice=sluice_far, tank=tank_far, shade=shade_far, crates=crates_far)


def water(name, sides): return finish(name, [hk.lathe([(4.2, 2.75), (0, 2.75)], sides, P)], ground=False)


def pair(name, extra=()):
    parts, stains = NEAR[name]()
    return [finish(name, parts, stains), finish(name + '_far', FAR[name](), stains, rays=64), *extra]


MAKE = {n: (lambda n=n: pair(n)) for n in FAR}
MAKE['tank'] = lambda: pair('tank', extra=(water('tank_water', 64), water('tank_water_far', 16)))
if __name__ == '__main__': main(MAKE, 'works.glb')

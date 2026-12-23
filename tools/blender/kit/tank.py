# tools/blender/kit/tank.py: THE WATER TANK. Board-marked concrete, 8 m across, on a plinth, with its ladder, rail, hatch, inlet pipe, overflow and valve box.
#   blender -b --factory-startup -P tools/blender/kit/tank.py -- app/home/world/assets/kit
# Writes tank.glb: nodes `tank` and `tank_far`; what the file carries is told in hubkit.py. Angles are the file's, atan2(z, x).
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Matrix, Vector

R, PLINTH_R, PLINTH, TOP = 4.0, 4.6, .35, 5.95       # the wall, the plinth, and the rim (0.35 of plinth + 5.6 of wall)
BEAM_R = R + .18
LADDER, PIPE, SPOUT = 200, 250, 300
JOINTS = (PLINTH + 1.72, PLINTH + 3.44)              # the lines between the three lifts
CAP_R, CAP_Z, RISE = 3.82, TOP + .015, .685          # the roof: a cap of a sphere
ORB = (CAP_R ** 2 + RISE ** 2) / (2 * RISE)
PIPE_R, PIPE_OUT, PIPE_IN = .2, 4.95, 4.45           # the inlet stands clear of the plinth, then leans in to pass the beam
T = Matrix.Translation


def roof(r):
    return CAP_Z + RISE - ORB + math.sqrt(ORB ** 2 - r * r)


def point(deg, r, z):
    return tuple(hk.at(deg, r, z).translation)


def columns(n, close):
    """Angles for a full turn from the seam behind the pipe: n even columns, and more where the stains run."""
    even = [360 * i / n for i in range(n)]
    more = [(d + o - PIPE) % 360 for d in (LADDER, PIPE, SPOUT) for o in close]
    out = []
    for a in sorted(set(even + more)):
        if out and a - out[-1] < (.7 if n > 60 else 3) and a in even and a: continue
        if out and a - out[-1] < .3: continue
        out.append(a)
    return [math.radians(-PIPE + a) for a in out] + [math.radians(-PIPE + 360)]


def shell():
    v = .02
    joints = [p for z in JOINTS for p in ((R, z - .022), (R - v, z), (R, z + .022))]
    dome = [(CAP_R * (1 - (k / 7) ** .85), roof(CAP_R * (1 - (k / 7) ** .85))) for k in range(8)]
    prof = [(PLINTH_R, -.4), (PLINTH_R, 0), (PLINTH_R, PLINTH, .03), (R + .03, PLINTH + .012, .012), (R, PLINTH + .04), *joints,
            (R, TOP - .45, .015), (R + .09, TOP - .43, .02), (R + .09, TOP - .3, .012), (BEAM_R, TOP - .28, .02), (BEAM_R, TOP, .025),
            (CAP_R + .06, TOP + .01, .01), *dome[:-1], (0, CAP_Z + RISE)]
    ob = hk.lathe(prof, mat='concrete', angles=columns(96, (-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2)), uv_radius=R, step=.33)
    edges = (PLINTH, TOP, TOP - .29, TOP - .44)
    hk.roughen(ob, .006, .9)
    return hk.roughen(ob, .012, .16, lambda p: max(0, 1 - min(abs(p.z - z) for z in edges) / .05) if math.hypot(p.x, p.y) > CAP_R + .1 else 0)


def plugs():
    """The holes where the shutter ties went through, drawn as dark patches a few mm proud: two rows to a lift."""
    out, floor = [], PLINTH
    for i, z in enumerate((*JOINTS, TOP - .45)):
        for h in (floor + .42, z - .38):
            for k in range(20):
                a = k * 18 + 5 + i * 2.3
                if min(abs((a - d + 180) % 360 - 180) for d in (LADDER, PIPE)) < 4: continue
                p = hk.lathe([(.027, -.01), (.027, .003), (0, .003)], 8, 'concrete', hk.at(a, R, h) @ hk.turned(y=90), nowear=True)
                out.append(hk.hollow(hk.roughen(p, .006, .9)))
        floor = z
    return out


def rail():
    """Two arcs of galvanised rail, open at the ladder and where the pipe comes over."""
    out = []
    r, z0 = 4.02, TOP + .005
    for a0, a1 in ((LADDER + 4.2, PIPE - 5), (PIPE + 5, LADDER + 360 - 4.2)):
        n = round((a1 - a0) / 5)
        arc = lambda h, q=r: [point(a0 + (a1 - a0) * k / n, q, z0 + h + .004 * math.sin(k * 1.7)) for k in range(n + 1)]
        out.append(hk.tube(arc(1.071), .0242, 8, 'painted'))
        out.append(hk.tube(arc(.56), .019, 8, 'painted'))
        out.append(hk.strip(arc(.075, r + .035), .1, .006, 'painted'))
        posts = max(3, round((a1 - a0) / 21.5) + 1)
        for k in range(posts):
            m = hk.at(a0 + (a1 - a0) * k / (posts - 1), r, z0)
            out.append(hk.tube([(0, 0, .004), (0, 0, 1.07)], .0242, 8, 'painted', matrix=m))
            out.append(hk.box((.14, .14, .012), .002, 'painted', m @ T((0, 0, .008))))
            out += [hk.bolt(m @ T((x, y, .014)), .014, 'painted') for x in (-.05, .05) for y in (-.05, .05)]
    return out


def ladder():
    out = []
    r, half, top = 4.42, .225, TOP + 1.12
    m = hk.at(LADDER)
    for s in (-half, half):
        out.append(hk.strip([(r, s, PLINTH + .01), (r, s, 2.2), (r, s, 4), (r, s, top)], .065, .012, up=(1, 0, 0), matrix=m))
        out.append(hk.box((.12, .09, .012), .002, 'steel', m @ T((r, s, PLINTH + .012))))
        out.append(hk.bolt(m @ T((r + .035, s * 1.12, PLINTH + .018)), .016))
        # over the rim: two bars back to the rail's end posts
        for h in (1.076, .565):
            out.append(hk.tube([(r, s, TOP + h), (4.02 * math.cos(math.radians(4.2)), math.copysign(4.02 * math.sin(math.radians(4.2)), s), TOP + h)], .017, 8, matrix=m))
        for z in BRACKETS:
            face = BEAM_R if z > TOP - .28 else R
            out.append(hk.box((r - face + .03, .008, .05), .002, 'steel', m @ T(((r + face) / 2 + .01, s * 1.045, z))))
            out.append(hk.box((.01, .11, .15), .002, 'steel', m @ T((face + .003, s * 1.2, z))))
            out += [hk.bolt(m @ T((face + .008, s * 1.33, z + dz)) @ hk.turned(y=90), .016, length=.012) for dz in (-.045, .045)]
    z = PLINTH + .3
    while z < TOP + .1:
        out.append(hk.tube([(r, -half, z), (r, half, z)], .0115, 8, cap=False, matrix=m)); z += .28
    # the cage: hoops of flat bar and five straps
    depth, wide = .72, .36
    hoops = [2.2 + (top - .03 - 2.2) * k / 6 for k in range(7)]
    def hoop(q, w, d):
        pts = [Vector((r, -half, q))]
        c, rad = Vector((r + d - w, 0, q)), w
        pts += [Vector((r + .16, -w * .97, q))] + [c + Vector((math.sin(t) * rad, -math.cos(t) * rad, 0)) for t in [math.pi * k / 14 for k in range(1, 14)]] + [Vector((r + .16, w * .97, q))]
        return pts + [Vector((r, half, q))]
    for k, q in enumerate(hoops): out.append(hk.strip(hoop(q, wide * (1.12 if not k else 1), depth * (1.06 if not k else 1)), .05, .007, matrix=m))
    for t in (18, 54, 90, 126, 162):
        a = math.radians(t)
        x, y = r + depth - wide + math.sin(a) * (wide - .008), -math.cos(a) * (wide - .008)
        out.append(hk.strip([(x + .02 * math.sin(a), y * 1.1, hoops[0]), (x, y, hoops[1]), (x, y, hoops[-1])], .04, .006, up=(math.cos(a), math.sin(a), 0), matrix=m))
    return out


BRACKETS = (1.0, 2.35, 3.7, 5.05, TOP - .14)


def flange(z, bolts=12, r=PIPE_R):
    """A pair of bolted flanges round local Z, the joint at z."""
    o = r + .092
    ring = lambda a, b: [(r - .01, a), (o - .003, a), (o, a + .003), (o, b - .003), (o - .003, b), (r - .01, b)]
    out = [hk.lathe(ring(z + .002, z + .028), 28), hk.lathe(ring(z - .028, z - .002), 28)]
    for k in range(bolts):
        a = math.tau * (k + .5) / bolts
        p = T(((r + .056) * math.cos(a), (r + .056) * math.sin(a), 0))
        out += [hk.bolt(p @ T((0, 0, z + .028)), .024), hk.bolt(p @ T((0, 0, z - .028)) @ hk.turned(x=180), .02)]
    return out


def pipe():
    out = []
    m = hk.at(PIPE)
    up = m @ T((PIPE_OUT, 0, 0))
    over = TOP + .42
    path = [(PIPE_OUT, 0, -.4), (PIPE_OUT, 0, 1.75), (PIPE_IN, 0, 2.3), (PIPE_IN, 0, over), (3.35, 0, over), (3.35, 0, roof(3.35) - .05)]
    out.append(hk.tube(hk.fillet(path, .3, 6, .5), PIPE_R, 28, matrix=m, cap=False))
    here = []
    for z in (.36, .78, 1.3): here += flange(z)
    here.append(hk.lathe([(.2, .8), (.2, .85, .02), (.262, .93, .03), (.262, 1.15, .03), (.2, 1.23, .02), (.2, 1.28)], 32))
    # the gate valve's bonnet, its stem and wheel, facing out
    side = T((0, 0, 1.04)) @ hk.turned(y=90)
    here.append(hk.lathe([(.12, .2), (.12, .29, .01), (.165, .295, .004), (.165, .345, .004), (.1, .35, .01), (.075, .47, .015), (.075, .5, .004), (.05, .505, .004), (.05, .55, .004), (0, .55)], 24, matrix=side))
    here += [hk.bolt(side @ T((.14 * math.cos(a), .14 * math.sin(a), .345)), .018, length=.01) for a in [math.tau * k / 8 for k in range(8)]]
    here.append(hk.tube([(0, 0, .54), (0, 0, .74)], .016, 10, matrix=side))
    here.append(hk.tube([(.2 * math.cos(math.tau * k / 32), .2 * math.sin(math.tau * k / 32), .69) for k in range(32)], .0155, 10, 'painted', closed=True, matrix=side))
    here.append(hk.lathe([(.034, .665, .004), (.034, .705, .004), (0, .705)], 14, 'painted', side))
    for k in range(5):
        a = math.tau * k / 5 + .3
        here.append(hk.tube([(.02 * math.cos(a), .02 * math.sin(a), .682), (.11 * math.cos(a), .11 * math.sin(a), .672), (.198 * math.cos(a), .198 * math.sin(a), .69)], .0095, 6, 'painted', cap=False, matrix=side))
    for o in here: o.data.transform(up)
    out += here
    high = m @ T((PIPE_IN, 0, 0))
    for z in (2.62, over - .42):
        f = flange(z)
        for o in f: o.data.transform(high)
        out += f
    f = flange(0)
    for o in f: o.data.transform(m @ T((3.8, 0, over)) @ hk.turned(y=90))
    out += f
    out.append(hk.lathe([(.36, -.2), (.34, .14, .025), (.2, .17)], 32, 'concrete', m @ T((3.35, 0, roof(3.35)))))
    # clamps: a band round the pipe on two arms from the wall
    for z in CLAMPS:
        face = BEAM_R if z > TOP - .28 else R
        band = [((PIPE_R + .006) * math.cos(t), (PIPE_R + .006) * math.sin(t), 0) for t in [math.tau * k / 32 for k in range(32)]]
        out.append(hk.strip(band, .06, .01, 'painted', closed=True, matrix=high @ T((0, 0, z))))
        for s in (-1, 1):
            y = s * (PIPE_R + .03)
            reach = PIPE_IN - face + .06
            out.append(hk.box((reach, .01, .06), .002, 'painted', m @ T((face + reach / 2, y, z))))
            out.append(hk.box((reach, .05, .008), .002, 'painted', m @ T((face + reach / 2, y + s * .025, z - .03))))
            out.append(hk.box((.012, .13, .2), .002, 'painted', m @ T((face + .004, y + s * .05, z))))
            out += [hk.bolt(m @ T((face + .01, y + s * .085, z + dz)) @ hk.turned(y=90), .018, 'painted', .014) for dz in (-.065, .065)]
            out.append(hk.bolt(m @ T((PIPE_IN + .03, y + s * .005, z)) @ hk.turned(x=-90 * s), .018, 'painted', .01))
    return out


CLAMPS = (3.3, 4.65)


def spout():
    m = hk.at(SPOUT)
    z = TOP - .15
    tilt = T((BEAM_R, 0, z)) @ hk.turned(y=96)
    return [hk.lathe([(.098, -.1), (.108, -.1), (.108, .34, .002), (.098, .34, .002), (.098, -.1)], 28, matrix=m @ tilt),
            hk.lathe([(.1, .1), (.09, .1), (0, .1)][1:], 28, matrix=m @ T((BEAM_R - .2, 0, z)) @ hk.turned(y=96)),
            hk.lathe([(.105, 0), (.165, 0), (.165, .012, .003), (.105, .012)], 28, matrix=m @ T((BEAM_R - .004, 0, z)) @ hk.turned(y=90)),
            *[hk.bolt(m @ T((BEAM_R + .008, .138 * math.cos(a), z + .138 * math.sin(a))) @ hk.turned(y=90), .014) for a in [math.tau * (k + .5) / 6 for k in range(6)]]]


HATCH = (LADDER, 2.75)


def hatch():
    r = HATCH[1]
    m = hk.at(LADDER, r, roof(r))
    out = [hk.lathe([(.56, -.2), (.54, .06, .02), (.42, .075)], 40, 'concrete', m),
           hk.lathe([(.43, -.1), (.43, .2)], 40, matrix=m),
           hk.lathe([(.44, .15), (.478, .15, .002), (.478, .205, .008), (.3, .238), (0, .25)], 40, matrix=m)]
    out += [hk.box((.12, .05, .02), .003, 'steel', m @ T((-.47, s, .21))) for s in (-.12, .12)]
    out.append(hk.tube([(-.52, -.17, .2), (-.52, .17, .2)], .013, 8, matrix=m))
    out.append(hk.tube(hk.fillet([(.25, -.09, .23), (.25, -.09, .3), (.25, .09, .3), (.25, .09, .23)], .025, 3), .009, 8, matrix=m))
    out.append(hk.box((.05, .06, .11), .003, 'steel', m @ T((.482, 0, .15))))
    return out


def valve_box():
    m = hk.at(PIPE + 15, 5.95) @ hk.turned(z=4)
    out = [hk.roughen(hk.box((.9, 1.2, .86), .02, 'concrete', m @ T((0, 0, .03)), 2, 4), .006, .2)]
    for s in (-1, 1):
        lid = m @ T((0, s * .287, .474))
        out.append(hk.box((.8, .565, .012), .003, 'steel', lid))
        out.append(hk.tube(hk.fillet([(-.06, s * .16, 0), (-.06, s * .16, .05), (.06, s * .16, .05), (.06, s * .16, 0)], .02, 3), .008, 8, matrix=lid))
        out += [hk.box((.07, .05, .016), .003, 'steel', lid @ T((x, s * .27, .008))) for x in (-.26, .26)]
    return out


def stains():
    down = lambda d, r, z, w, l, k=1: dict(at=point(d, r, z), width=w, length=l, strength=k)
    out = [down(SPOUT, BEAM_R, TOP - .25, .16, 4.6), down(SPOUT, R, TOP - .45, .2, 4.8)]
    for z in BRACKETS[:-1]: out += [down(LADDER + s * 3.7, R, z - .04, .085, 1.5, .9) for s in (-1, 1)]
    out += [down(LADDER + s * 3.6, BEAM_R, TOP - .2, .1, 2.2, .9) for s in (-1, 1)]
    for z in CLAMPS: out += [down(PIPE + s * 3.9, R, z - .06, .1, 2.2) for s in (-1, 1)]
    out += [down(PIPE, PIPE_OUT, z, .24, .5, .7) for z in (.75, 1.27)] + [down(PIPE, PIPE_IN, z, .24, .8, .7) for z in (TOP, 2.6)]
    # the odd weep at a joint and off the rim, where the pour was poor
    out += [down(a, R, z, w, l, k) for a, z, w, l, k in ((22, JOINTS[1], .2, 1.5, .55), (68, JOINTS[0], .25, 1.5, .6), (118, JOINTS[1], .2, 2.1, .5), (222, JOINTS[1], .22, 1.7, .6),
        (277, JOINTS[0], .22, 1.4, .55), (322, JOINTS[1], .25, 1.6, .6), (341, JOINTS[0], .2, 1.2, .5))]
    out += [down(a, R + .1, TOP - .05, .22, l, k) for a, l, k in ((8, 1.6, .45), (47, 2.4, .6), (92, 1.8, .5), (150, 2.6, .55), (232, 2, .5), (270, 1.6, .45), (331, 2.2, .55))]
    # off the hatch, down the roof
    d = Vector(point(LADDER, 1, 0)); r = HATCH[1]
    d.z = -r / ORB
    out.append(dict(at=point(LADDER, r + .35, roof(r + .35)), width=.3, length=1.3, dir=tuple(d)))
    return out


def far():
    """The silhouette and the masks, no bar finer than 5 cm."""
    prof = [(PLINTH_R, -.4), (PLINTH_R, PLINTH), (R, PLINTH + .01), (R, 2.9), (R, TOP - .45), (BEAM_R, TOP - .28), (BEAM_R, TOP), (CAP_R, TOP + .02), (2.2, roof(2.2)), (0, CAP_Z + RISE)]
    over = TOP + .42
    m = hk.at(PIPE)
    path = [(PIPE_OUT, 0, -.1), (PIPE_OUT, 0, 1.8), (PIPE_IN, 0, 2.25), (PIPE_IN, 0, over - .1), (PIPE_IN - .15, 0, over), (3.45, 0, over), (3.35, 0, 6)]
    parts = [hk.lathe(prof, mat='concrete', angles=columns(24, (0,)), uv_radius=R), hk.tube(path, PIPE_R, 6, matrix=m, cap=False),
             hk.box((.9, 1.2, .86), 0, 'concrete', hk.at(PIPE + 15, 5.95) @ hk.turned(z=4) @ T((0, 0, .04))),
             hk.lathe([(.478, 0), (.478, .22), (0, .25)], 8, matrix=hk.at(LADDER, HATCH[1], roof(HATCH[1])))]
    return hk.join('tank_far', parts)


def main():
    out = hk.args()[0]
    hk.reset()
    parts = [f() for f in (lambda: [shell()], plugs, valve_box, pipe, spout, ladder, hatch, rail)]
    print('TANK triangles', [sum(map(hk.triangles, p)) for p in parts])
    near = hk.join('tank', sum(parts, []))
    low = far()
    for o in (near, low):
        hk.shade(o)
        hk.bake_masks(o, stains=stains())
    hk.export_glb([near, low], os.path.join(out, 'tank.glb'))


if __name__ == '__main__': main()

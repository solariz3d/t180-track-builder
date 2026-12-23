# tools/blender/dam/works.py: THE DAM'S CLOSE-UP PROPS, one file: the crest's gantry crane, its lamp, the valve house, the outlet valve, a bay of guardrail.
#   node tools/hub-assets.cjs dam        (or: blender -b --factory-startup -P works.py -- <out> <downloads> [gantry lamp ...] for some of them)
# Nodes: gantry, crane_rail (6 m of the track it stands on, 0.14 m high), lamp, lamp_glass, valvehouse, jetvalve, railing; each with its _far.
# Blender's frame: the front is -Y (the file's +z), so the gantry's overhang, upstream, is +Y.
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from _parts import *

P = 'painted'


def taper(a, b, s0, s1, mat=P, rows=8, bevel=.02, y=(0, 1, 0)):
    """A four-sided leg from a to b, (across, along y) at its foot and head."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); y = Vector(y); x = y.cross(d).normalized(); y = d.cross(x)
    vs, fs = [], []
    for k in range(rows + 1):
        t = k / rows; c = a.lerp(b, t); w, h = (s0[0] + (s1[0] - s0[0]) * t) / 2, (s0[1] + (s1[1] - s0[1]) * t) / 2
        vs += [c + x * sx * w + y * sy * h for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        if k: fs += [(4 * k - 4 + i, 4 * k - 4 + (i + 1) % 4, 4 * k + (i + 1) % 4, 4 * k + i) for i in range(4)]
    ob = hk.mesh(vs, fs, mat)
    return hk.bevel(ob, bevel, 1, 60) if bevel else ob


def thick(path, radii, sides=10, mat=P, matrix=None):
    """A bar whose thickness changes along it."""
    ob = hk.tube(path, 1, sides, mat)
    pts = [Vector(p) for p in path]
    for i, v in enumerate(ob.data.vertices): c = pts[i // sides]; v.co = c + (v.co - c) * radii[i // sides]
    if matrix is not None: ob.data.transform(matrix)
    return ob


def plate(points, t, mat=P, matrix=None, bevel=.004):
    """A flat plate cut to an outline in local XY, `t` thick, centred on its plane."""
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) < 0: points = points[::-1]
    n = len(points)
    vs = [(x, y, -t / 2) for x, y in points] + [(x, y, t / 2) for x, y in points]
    fs = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    ob = hk.mesh(vs, fs, mat, None, None)
    if bevel and t > .05: hk.bevel(ob, bevel, 1, 60)
    if matrix is not None: ob.data.transform(matrix)
    return ob


# ---- the travelling crane ----------------------------------------------------------------------------------------------------------------------------

GY, FOOT, HEAD = 3.6, 2.9, 1.15            # half the rail gauge; half the wheelbase; half the girders' spacing
SILL, UNDER, OVER = 1.62, 7.3, 8.3         # top of the sill beam; the girders' underside and top
YEND = (-4.2, 7.6)                         # the girders' ends: 4 m past the upstream rail
HOOK = 5.4


def bogie(x, y, drive):
    out, s = [], math.copysign(1, y)
    for sx in (-1, 1):
        m = T((x + sx * .48, y, .3)) @ RX(90)
        out.append(hk.lathe([(.1, -.055), (.335, -.055), (.335, -.036), (.3, -.03), (.3, .03), (.335, .036), (.335, .055), (.1, .055)], 16, 'steel', m))
        out.append(hk.lathe([(.13, 0), (.13, .05), (.09, .06), (0, .06)], 12, P, T((x + sx * .48, y + s * .15, .3)) @ RX(-90 * s)))
    for k in (-1, 1):   # cheeks, cut away under the middle
        out.append(plate([(-.86, -.1), (-.86, .22), (-.6, .42), (.6, .42), (.86, .22), (.86, -.1), (.7, -.2), (.3, -.2), (.16, .08), (-.16, .08), (-.3, -.2), (-.7, -.2)], .035, P, T((x, y + k * .135, .35)) @ RX(90), .006))
    out.append(slab((x - .6, x + .6), (y - .12, y + .12), (.62, .78), P, .008))
    out.append(slab((x - .26, x + .26), (y - .2, y + .2), (.77, .88), P, .01))
    out.append(hk.lathe([(.16, -.24, .01), (.16, .24, .01), (0, .24)], 18, P, T((x, y, .95)) @ RX(90)))
    for k in (-1, 1): out.append(plate([(-.26, -.1), (-.18, .14), (.18, .14), (.26, -.1)], .03, P, T((x, y + k * .21, .96)) @ RX(90)))
    # the rail sweep, and a clamp for the wind
    sx = math.copysign(1, x)
    out.append(slab((x + sx * .95 - .04, x + sx * .95 + .04), (y - .1, y + .1), (.03, .42), P, .006))
    if drive:
        g = T((x - sx * .48, y + s * .17, .3)) @ RX(-90 * s)
        out.append(slab((x - sx * .48 - .19, x - sx * .48 + .19), sorted((y + s * .17, y + s * .42)), (.12, .56), P, .025))
        q = T((x - sx * .48, y + s * .42, .42)) @ RX(-90 * s)
        out.append(hk.lathe([(.13, 0), (.13, .04), (.115, .05), (.115, .36), (.125, .37), (.125, .45), (.1, .47), (0, .47)], 12, P, q))
    return out


def gantry():
    o = []
    for y in (-GY, GY):
        for x in (-FOOT, FOOT): o += bogie(x, y, x < 0)
        o.append(slab((-3.45, 3.45), (y - .23, y + .23), (1.06, SILL), P, .02, 6))
        for s in (-1, 1):
            o.append(hk.lathe([(.1, 0), (.1, .16), (.13, .165), (.13, .22), (.1, .24), (0, .24)], 12, 'steel', T((s * 3.45, y, 1.34)) @ RY(90 * s)))
            o.append(taper((s * FOOT, y, SILL - .02), (s * HEAD, y, UNDER - .28), (.62, .44), (.4, .38), rows=8))
            o.append(slab((s * FOOT - .42, s * FOOT + .42), (y - .29, y + .29), (SILL, SILL + .035), P, .004))
            for k in (-1, 1): o += [nut(T((s * FOOT + q, y + k * .255, SILL + .035)), .026, 'steel') for q in (-.33, .33)]
        t = (4.2 - SILL) / (UNDER - .3 - SILL); xt = FOOT + (HEAD - FOOT) * t
        o.append(beam((-xt, y, 4.2), (xt, y, 4.2), .24, .26, P, .012))
        for s in (-1, 1):
            for k in (-1, 1): o.append(plate([(-.05, -.42), (-.72, -.13), (-.72, .13), (-.3, .42), (-.12, .42)], .018, P, T((s * xt, y + k * .2, 4.2)) @ RX(90) @ hk.turned(y=0 if s > 0 else 180)))
        o.append(slab((-1.52, 1.52), (y - .25, y + .25), (UNDER - .32, UNDER), P, .015, 2))
        # knees from the legs out to the girders
        for s in (-1, 1):
            for k in (-1, 1):
                if y < 0 and k < 0: continue
                o.append(beam((s * 1.27, y + k * .15, 5.9), (s * HEAD, y + k * 1.5, UNDER - .02), .16, .16, P, 0))
                o.append(slab((s * HEAD - .17, s * HEAD + .17), sorted((y + k * 1.2, y + k * 1.75)), (UNDER - .045, UNDER - .02), P, .004))
    # the two box girders: webs, flanges, stiffeners, a bolted splice
    for s in (-1, 1):
        x = s * HEAD
        o.append(slab((x - .19, x + .19), YEND, (UNDER, OVER), P, 0, 9))
        for z in (UNDER, OVER): o.append(slab((x - .27, x + .27), (YEND[0] - .02, YEND[1] + .02), (z - .015, z + .02), P, 0, 7))
        for k in range(12):
            y = -3.7 + k * 1.0
            for q in (s,): o.append(slab(sorted((x + q * .19, x + q * .255)), (y - .008, y + .008), (UNDER + .02, OVER - .015), P, 0))
        for q in (-1, 1):
            o.append(slab(sorted((x + q * .19, x + q * .206)), (.84, 1.76), (UNDER + .1, OVER - .1), P, .003))
            m = T((x + q * .206, 1.3, 7.8)) @ RY(90 * q)
            if q == s: o += [nut(m @ T((a, b, 0)), .022) for a in (-.32, -.12, .12, .32) for b in (-.36, -.2, .2, .36)]
        o.append(slab((x - .035, x + .035), (YEND[0] + .1, YEND[1] - .1), (OVER + .02, OVER + .1), 'steel', .008))
        for y, d in ((YEND[0] + .18, 1), (YEND[1] - .18, -1)): o.append(slab((x - .1, x + .1), (y - .06, y + .06), (OVER + .02, OVER + .42), P, .012))
    for y in (YEND[0] + .12, YEND[1] - .12): o.append(slab((-HEAD + .19, HEAD - .19), (y - .1, y + .1), (UNDER + .12, OVER - .1), P, .01, 3))
    # the trolley: frame, wheels, drum with its wound rope, gearbox, motor, brake
    y0, zt = HOOK, OVER + .1
    for s in (-1, 1):
        o.append(slab(sorted((s * (HEAD - .14), s * (HEAD + .14))), (y0 - 1.1, y0 + 1.1), (zt + .14, zt + .4), P, .012, 4))
        o.append(slab((-HEAD + .14, HEAD - .14), (y0 + s * 1.0 - .09, y0 + s * 1.0 + .09), (zt + .14, zt + .36), P, .012, 3))
        for k in (-1, 1): o.append(hk.lathe([(.04, -.06), (.17, -.06), (.145, -.04), (.145, .04), (.17, .06), (.04, .06)], 12, 'steel', T((s * HEAD, y0 + k * .8, zt + .145)) @ RY(90)))
        o.append(plate([(-.3, 0), (-.17, .42), (-.09, .5), (.09, .5), (.17, .42), (.3, 0)], .06, P, T((s * .86, y0, zt + .36)) @ RZ(90) @ RX(90), .01))
    zd = zt + .7
    wraps = [(.262 + (.022 if k % 2 else 0), -.62 + k * .0775) for k in range(17)]
    o.append(hk.lathe([(.26, -.8), (.36, -.8, .005), (.36, -.76, .005), (.262, -.755), *wraps, (.262, .755), (.36, .76, .005), (.36, .8, .005), (.26, .8)], 16, 'steel', T((0, y0, zd)) @ RY(90), nowear=True))
    o.append(hk.tube([(-1.02, y0, zd), (1.05, y0, zd)], .06, 12, 'steel'))
    o.append(slab((.98, 1.36), (y0 - .42, y0 + .34), (zt + .4, zt + 1.0), P, .04, 0, 2))
    o.append(hk.lathe([(.2, 0), (.2, .05), (.18, .06), (.18, .62), (.195, .64), (.195, .74), (.17, .77), (0, .77)], 14, P, T((1.0, y0 - .62, zt + .62)) @ RY(-90)))
    for k in range(5): o.append(hk.box((.6, .012, .06), 0, P, T((.62, y0 - .62, zt + .62)) @ RX(k * 45 - 90) @ T((0, 0, .2))))
    o.append(slab((.45, .85), (y0 - .82, y0 - .42), (zt + .36, zt + .45), P, .006))
    o.append(slab((-1.28, -.98), (y0 - .75, y0 - .3), (zt + .4, zt + .98), P, .015))
    # rope falls, block and hook
    zb = 3.5
    for x in (-.3, .3):
        for y in (-.17, .17): o.append(hk.tube([(x * 1.5, y0 + y * 1.2, zd), (x, y0 + y, zb + .3)], .013, 5, 'steel', cap=False))
    for x in (-.3, .3): o.append(hk.lathe([(.05, -.05), (.24, -.05), (.19, -.012), (.19, .012), (.24, .05), (.05, .05)], 18, 'steel', T((x, y0, zb + .22)) @ RY(90)))
    for x in (-.42, -.18, .18, .42): o.append(plate([(-.2, -.36), (-.3, -.1), (-.3, .28), (-.18, .46), (.18, .46), (.3, .28), (.3, -.1), (.2, -.36)], .03, P, T((x, y0, zb + .14)) @ RZ(90) @ RX(90), .008))
    o.append(slab((-.46, .46), (y0 - .13, y0 + .13), (zb - .3, zb - .1), P, .02))
    o.append(hk.tube([(-.5, y0, zb + .22), (.5, y0, zb + .22)], .045, 10, 'steel'))
    a = [math.radians(d) for d in range(80, -165, -20)]
    hk_path = [(0, 0, -.28), (0, 0, -.45), (0, 0, -.6)] + [(.21 * math.cos(q), 0, -.84 + .21 * math.sin(q)) for q in a]
    o.append(thick(hk_path, [.055, .06, .07] + [.07 + .035 * math.sin(math.pi * k / (len(a) - 1)) for k in range(len(a) - 1)] + [.025], 10, 'steel', T((-.04, y0, zb))))
    # the cab, hung under the girder where the driver sees the hook
    o += cab()
    # the walkway outside one girder, its end platform and the caged ladder
    zw = 7.86
    o.append(slab((HEAD + .27, HEAD + 1.0), YEND, (zw - .035, zw), P, .004, 12))
    for x in (HEAD + .29, HEAD + .98): o.append(slab((x - .02, x + .02), YEND, (zw - .13, zw - .03), P, .003))
    for k in range(9):
        y = -4.05 + k * 1.44
        o.append(plate([(0, 0), (.8, 0), (.8, -.08), (0, -.42)], .014, P, T((HEAD + .19, y, zw - .035)) @ RX(90), 0))
    o.append(slab((-.22, HEAD + 1.0), (-5.05, YEND[0]), (zw - .035, zw), P, .004, 4))
    for x in (-.2, .9, HEAD + .98): o.append(slab((x - .025, x + .025), (-5.03, YEND[0] + .1), (zw - .15, zw - .03), P, .004))
    o.append(slab((-.22, HEAD + 1.0), (-5.05, -5.0), (zw - .15, zw - .03), P, .004))
    o += rail([(-.2, -5.02, zw), (HEAD + .97, -5.02, zw), (HEAD + .97, YEND[1] - .03, zw), (HEAD + .3, YEND[1] - .03, zw)], feet=False)
    o += ladder(T((-.55, -4.42, 0)), .35, zw, 2.6, stand=.37, stands=[1.36, UNDER - .16, 7.75])
    o.append(slab((-.72, -.38), (-4.02, -3.8), (UNDER - .2, UNDER - .12), P, .004))
    for z in (1.32, UNDER - .18): o += [slab((-.55 + s * .225 - .03, -.55 + s * .225 + .03), (-4.42, -3.82), (z, z + .06), P, .004) for s in (-1, 1)]
    o.append(beam((-.55, -4.05, 4.24), (-.55, -3.7, 4.24), .55, .05)); o += [beam((-.55 + s * .225, -4.44, 4.24), (-.55 + s * .225, -3.7, 4.24), .05, .05) for s in (-1, 1)]
    # the trailing cable in loops, along the other girder; the cable reel; the switch cabinet; floodlights
    xf = -HEAD - .42
    o.append(isection((xf, YEND[0] + .1, UNDER + .42), (xf, YEND[1] - .1, UNDER + .42), .12, .07, .008, .01))
    for k in range(7): o.append(slab((xf, -HEAD - .19), (-3.95 + k * 1.85, -3.9 + k * 1.85), (UNDER + .46, UNDER + .52), P, 0))
    yy = [YEND[0] + .3 + (HOOK - .9 - YEND[0] - .3) * k / 9 for k in range(10)]
    path = [(xf, a + (b - a) * j / 6, UNDER + .33 - .55 * math.sin(math.pi * j / 6) ** .8) for a, b in zip(yy, yy[1:]) for j in range(6)] + [(xf, yy[-1], UNDER + .33)]
    o.append(hk.hollow(hk.tube(path, .024, 5, P, cap=False), .8))
    for y in yy: o.append(slab((xf - .05, xf + .05), (y - .06, y + .06), (UNDER + .3, UNDER + .42), P, 0))
    m = T((1.95, -GY - .52, 2.75)) @ RX(90)
    for z in (-.13, .13):
        o.append(flat([(.86 * math.cos(math.tau * k / 24), .86 * math.sin(math.tau * k / 24), z) for k in range(24)], .05, .03, P, closed=True, matrix=m))
        for k in range(8): o.append(hk.box((.72, .045, .02), 0, P, m @ T((0, 0, z)) @ RZ(k * 45 + 10) @ T((.49, 0, 0))))
    o.append(hk.hollow(hk.lathe([(.36, -.1), (.68, -.1, .03), (.68, .1, .03), (.36, .1)], 20, P, m), .72))
    o.append(hk.lathe([(0, -.2), (.15, -.2, .01), (.15, .17, .01), (0, .17)], 16, P, m))
    o.append(slab((1.8, 2.1), (-GY - .4, -GY - .2), (SILL - .2, 2.95), P, .015))
    o.append(slab((.15, 1.35), (-GY - .2, -GY + .2), (SILL, 3.1), P, .012))
    for x in (.44, 1.04): o.append(slab((x - .27, x + .27), (-GY - .222, -GY - .2), (SILL + .1, 3.02), P, .005)); o.append(slab((x + .2, x + .225), (-GY - .25, -GY - .22), (2.3, 2.46), 'steel', .004))
    o.append(slab((.1, 1.4), (-GY - .27, -GY + .24), (3.1, 3.13), P, .004))
    for x, y in ((-HEAD, 6.9), (HEAD, 3.0), (-HEAD, -1.6)):
        m = T((x, y, UNDER - .3)) @ RX(35 if y > 6 else 0)
        o += [hk.box((.42, .3, .1), 0, P, m), hk.hollow(hk.box((.36, .24, .012), 0, P, m @ T((0, 0, -.052))), .3), hk.box((.05, .05, .3), 0, P, T((x, y, UNDER - .15)))]
    st = [down((s * HEAD + q * .2, y, UNDER + .95), .06, .9, .8) for s in (-1, 1) for q in (-1, 1) for y in (-2.7, -.7, .84, 1.76, 3.3, 6.3)]
    st += [down((s * 1.25, y - .2, 6.95), .2, 2.2, .8) for s in (-1, 1) for y in (-GY, GY)] + [down((x, y - .23, SILL), .12, .55, .9) for x in (-2.6, -1.2, 0, 1.6, 2.5) for y in (-GY, GY)]
    st += [down((s * 2.1, y - .2, 4.05), .15, 1.6, .8) for s in (-1, 1) for y in (-GY, GY)]
    near = finish('gantry', o, st)

    f = []
    for y in (-GY, GY):
        f.append(slab((-3.5, 3.5), (y - .22, y + .22), (1.06, SILL), P, 0))
        for s in (-1, 1): f += [slab((s * FOOT - .85, s * FOOT + .85), (y - .18, y + .18), (0, 1.1), P, 0), taper((s * FOOT, y, SILL), (s * HEAD, y, UNDER), (.62, .44), (.4, .38), rows=2, bevel=0)]
        f.append(slab((-2.1, 2.1), (y - .12, y + .12), (4.07, 4.33), P, 0))
    for s in (-1, 1): f.append(slab((s * HEAD - .23, s * HEAD + .23), YEND, (UNDER, OVER + .1), P, 0))
    f += [slab((-1.35, 1.35), (HOOK - 1.1, HOOK + 1.1), (OVER + .22, OVER + .5), P, 0), hk.lathe([(.32, -.8), (.32, .8), (0, .8)], 8, 'steel', T((0, HOOK, zd)) @ RY(90)),
          slab((.95, 1.38), (HOOK - .7, HOOK + .35), (OVER + .5, OVER + 1.1), P, 0), slab((-.45, .45), (HOOK - .28, HOOK + .28), (zb - .3, zb + .55), P, 0),
          slab((-.05, .05), (HOOK - .03, HOOK + .03), (zb + .5, OVER + .3), 'steel', 0), slab((.5, 2.1), (-2.6, -.75), (4.75, 6.95), P, 0),
          hk.hollow(slab((.48, 2.12), (-2.5, -.73), (5.5, 6.75), P, 0), .9), slab((HEAD + .27, HEAD + 1.0), (-5.05, YEND[1]), (zw - .12, zw), P, 0),
          *[slab((HEAD + .95, HEAD + .99), (-5.05, YEND[1]), (zw + h, zw + h + .05), P, 0) for h in (.55, 1.02)], slab((-.62, -.48), (-4.5, -4.4), (.35, 8.8), P, 0), slab((.15, 1.35), (-GY - .2, -GY + .2), (SILL, 3.1), P, 0)]
    return [near, finish('gantry_far', f, rays=64)] + crane_rail()


def cab():
    """1.6 m wide, its face to the hook, the lower panes leaning in under the driver's feet."""
    x0, x1, yb, yf, z0, z1 = .5, 2.1, -2.6, -.72, 4.7, 6.9
    knee, foot = 5.45, yf - .34
    o = []
    shape = [(yb, z0), (foot, z0), (yf, knee), (yf, z1), (yb, z1)]
    # solid below the sill and at the back; frames; panes
    def skin(pts, mat=P): return hk.mesh(pts, [tuple(range(len(pts)))], mat)
    for x, s in ((x0, -1), (x1, 1)):
        w = [(x, yb, z0), (x, foot, z0), (x, yf, knee), (x, yb, knee)]
        o.append(skin(w if s > 0 else w[::-1]))
        for a, b in ((yb + .06, -1.72), (-1.66, yf - .05)): o.append(glass(T((x - s * .02, (a + b) / 2, (knee + z1) / 2)) @ RZ(90) @ RX(90) @ RY(0 if s > 0 else 180), b - a, z1 - knee - .1))
        o += [beam((x, yb, knee), (x, yf, knee), .06, .06, P, .008), beam((x, -1.69, knee), (x, -1.69, z1), .05, .05, P, 0, (1, 0, 0)), beam((x, yb, z1 - .04), (x, yf, z1 - .04), .06, .08, P, .008),
              beam((x, yb, z0 + .04), (x, foot, z0 + .04), .06, .08, P, .008), beam((x, yf, knee - .02), (x, yf, z1), .07, .07, P, .008, (0, 1, 0)), beam((x, foot, z0), (x, yf, knee), .07, .07, P, .008, (0, 1, 0)), beam((x, yb, z0), (x, yb, z1), .07, .07, P, .008, (0, 1, 0))]
    xm = (x0 + x1) / 2
    o += [glass(T((xm + s * .4, yf - .02, (knee + z1) / 2)) @ RX(-90), .74, z1 - knee - .1) for s in (-1, 1)]
    tilt = math.degrees(math.atan2(yf - foot, knee - z0))
    o += [glass(T((xm + s * .4, (yf + foot) / 2 - .02, (knee + z0) / 2)) @ RX(-90 - tilt), .74, math.hypot(yf - foot, knee - z0) - .1) for s in (-1, 1)]
    o += [beam((xm, yf, knee), (xm, yf, z1), .04, .05, P, 0, (0, 1, 0)), beam((xm, foot, z0), (xm, yf, knee), .04, .05, P, 0, (0, 1, 0))]
    o += [beam((x0, yf, z), (x1, yf, z), .06, .07, P, .008) for z in (knee, z1 - .04)] + [beam((x0, foot, z0 + .03), (x1, foot, z0 + .03), .07, .07, P, .008)]
    o.append(skin([(x1, yb, z0), (x0, yb, z0), (x0, yb, z1), (x1, yb, z1)][::-1]))
    o += [slab((x0 - .02, x1 + .02), (yb - .02, foot + .02), (z0 - .07, z0), P, .008), slab((x0 - .1, x1 + .1), (yb - .1, yf + .32), (z1, z1 + .07), P, .015)]
    # the door at the back, its landing, and a short ladder up to the walkway
    o += [slab((.72, 1.42), (yb - .035, yb), (z0 + .05, z1 - .15), P, .008), glass(T((1.07, yb - .037, 6.2)) @ RX(90), .5, .7), slab((1.33, 1.36), (yb - .09, yb - .035), (5.6, 5.75), 'steel', .004)]
    o.append(slab((x0, x1), (yb - .62, yb - .02), (z0 - .06, z0 - .02), P, .004, 2))
    o += [slab((x - .03, x + .03), (yb - .62, foot), (z0 - .2, z0 - .06), P, .005) for x in (x0 + .05, x1 - .05)]
    o += rail([(x0 + .03, yb - .05, z0 - .02), (x0 + .03, yb - .6, z0 - .02), (x1 - .5, yb - .6, z0 - .02)], feet=False)
    o += ladder(T((x1 - .24, yb - .6, 0)) @ RZ(180), z0 - .02, 7.8, half=.2, over=.95)
    # hangers from the girder, an air conditioner, a wiper, a lamp
    o += [slab((HEAD - .1, HEAD + .1), (y - .1, y + .1), (z1 + .05, UNDER), P, .01) for y in (-2.3, -1.1)] + [slab((HEAD - .18, HEAD + .18), (y - .16, y + .16), (z, z + .025), P, .004) for y in (-2.3, -1.1) for z in (z1 + .07, UNDER - .04)]
    o += [slab((1.5, 2.05), (-1.9, -1.45), (z1 + .07, z1 + .32), P, .02)] + [hk.hollow(slab((2.045, 2.056), (-1.86, -1.49), (z1 + .1 + k * .05, z1 + .13 + k * .05), P, 0)) for k in range(4)]
    o.append(hk.tube([(xm + .1, yf + .03, knee + .1), (xm + .42, yf + .03, knee + .75)], .009, 5, 'steel'))
    return o


def crane_rail():
    """6 m of the crane's rail along x: a crane rail section on sole plates with clips, bedded in the deck. The gantry stands 0.14 above its foot."""
    s = [(-.075, 0), (.075, 0), (.075, .018), (.02, .04), (.02, .095), (.036, .108), (.036, .135), (.03, .14), (-.03, .14), (-.036, .135), (-.036, .108), (-.02, .095), (-.02, .04), (-.075, .018)]
    o = [hk.sweep([(-3 + k, 0, 0) for k in range(7)], [(x, y) for x, y in s], 'steel', up=(0, 0, 1), cap=False)]
    for k in range(8):
        x = -2.625 + k * .75
        o.append(slab((x - .11, x + .11), (-.19, .19), (-.02, .006), 'steel', .003))
        for q in (-1, 1): o += [slab((x - .04, x + .04), sorted((q * .055, q * .125)), (.012, .036), 'steel', .004), nut(T((x, q * .1, .036)), .02)]
    near = finish('crane_rail', o)
    f = [slab((-3, 3), (-.04, .04), (0, .14), 'steel', 0), slab((-3, 3), (-.09, .09), (0, .02), 'steel', 0)]
    return [near, finish('crane_rail_far', f, rays=64)]


# ---- the crest lamp ----------------------------------------------------------------------------------------------------------------------------------

def lamp():
    zt, reach = 5.86, 1.75
    o = [hk.lathe([(.1, .03), (.098, .6), (.094, 1.2), (.08, 2.8), (.066, 4.4), (.054, zt), (.054, zt + .1), (.05, zt + .13), (0, zt + .14)], 12, P, uv_radius=.1, step=.6),
         hk.box((.36, .36, .03), .006, P, T((0, 0, .02))), *[nut(T((x, y, .035)), .026, 'steel', .035) for x in (-.13, .13) for y in (-.13, .13)],
         hk.lathe([(.16, .035), (.102, .16)], 4, P, RZ(45)),
         hk.box((.11, .012, .34), .012, P, T((0, -.094, .85))), hk.box((.016, .012, .016), 0, 'steel', T((0, -.102, .97))),
         hk.lathe([(.062, zt - .16, .004), (.075, zt - .15, .006), (.075, zt + .04, .006), (.056, zt + .05)], 12, P)]
    arm = [(0, 0, zt - .05), (0, -.3, zt), (0, -.8, zt + .06), (0, -reach + .3, zt + .1), (0, -reach, zt + .105)]
    o.append(thick(arm, [.042, .04, .036, .032, .03], 12))
    o.append(thick([(0, -.02, zt - .5), (0, -.3, zt - .16), (0, -.62, zt + .02)], [.016, .016, .016], 8))
    m = T((0, -reach - .28, zt + .105)) @ RX(3)
    o += [hk.box((.34, .74, .05), .02, P, m, 2), hk.box((.2, .3, .05), .015, P, m @ T((0, .18, .045)), 2)]
    o += [hk.box((.012, .3, .035), 0, P, m @ T((-.12 + k * .03, -.17, .04))) for k in range(9)]
    o += [hk.box((.34, .02, .02), .004, P, m @ T((0, s * .35, -.032))) for s in (-1, 1)] + [hk.box((.02, .7, .02), .004, P, m @ T((s * .16, 0, -.032))) for s in (-1, 1)]
    g = hk.box((.29, .67, .014), .003, P, m @ T((0, 0, -.031)))
    near = finish('lamp', o, [down((0, 0, zt - .15), .12, 1.2, .7), down((0, -.1, .7), .07, .6, .9)])
    f = [hk.lathe([(.1, 0), (.054, zt + .1), (0, zt + .12)], 6, P), beam((0, 0, zt), (0, -reach, zt + .1), .07, .07, P, 0), hk.box((.34, .74, .07), 0, P, m)]
    return [near, finish('lamp_glass', [g], ground=False), finish('lamp_far', f, rays=64), finish('lamp_glass_far', [hk.mesh([(-.14, -.33, 0), (.14, -.33, 0), (.14, .33, 0), (-.14, .33, 0)], [(3, 2, 1, 0)], P, None, m @ T((0, 0, -.04)))], ground=False)]


# ---- the valve house ---------------------------------------------------------------------------------------------------------------------------------

def valvehouse():
    B, TOP, ROOF = (-7, 7, -4.5, 4.5), 7.56, 7.9
    W = (5.95, 6.75)
    groups = {'f': [-5.0, -3.75, -2.5, -1.25, 1.35, 2.6, 3.85, 5.1], 'b': [-4.6, -3.35, -2.1, 2.1, 3.35, 4.6], 'r': [-2.2, -.95, .3, 1.55, 2.8], 'l': [-1.25, 0, 1.25]}
    H = [dict(side=s, u=(u - .48, u + .48), z=W, deep=.26, dark=.25) for s, us in groups.items() for u in us]
    door, side = dict(side='f', u=(-5.25, -1.0), z=(0, 4.7), deep=.34), dict(side='r', u=(-3.3, -2.25), z=(.62, 2.78), deep=.2)
    L = [('f', 2.35, 2.2, 2.1, 1.7), ('f', 5.0, 2.2, 2.1, 1.7), ('r', 1.6, 2.6, 2.6, 1.6), ('l', -1.6, 3.6, 2.2, 2.4), ('l', 1.6, 3.6, 2.2, 2.4), ('b', 0, 2.4, 3.2, 1.8)]
    H += [door, side] + [dict(side=s, u=(u - w / 2, u + w / 2), z=(z - h / 2, z + h / 2), deep=.12) for s, u, z, w, h in L]
    spouts = [('f', -6.45), ('f', 0), ('f', 6.4), ('b', -6.3), ('b', 0), ('b', 6.3), ('r', 3.9), ('l', 3.7)]
    marks = {s: [u + d for q, u in spouts if q == s for d in (-.3, 0, .3)] for s in 'fbrl'}
    pours = (2.4, 4.86, 7.2)
    skin = building(B, (-.4, TOP + .05), H, 'concrete', 2.6, 1.4, pours, marks)
    hk.roughen(skin, .006, .8)
    o = [skin]
    rows = [.6, 1.9, 4.36, 5.4]
    for s, n in (('f', 9), ('b', 8), ('r', 6), ('l', 6)):
        a = 7 if s in 'fb' else 4.5
        o += plugs(B, s, [-a + 2 * a * (k + .5) / n for k in range(n)], rows, H)
    # the roof: a thin slab well past the walls, a drip under its edge, a kerb, and what stands on it
    e = .95
    o += [slab((-7 - e, 7 + e), (-4.5 - e, 4.5 + e), (TOP, TOP + .26), 'concrete', .018, 6), slab((-7 - e + .1, 7 + e - .1), (-4.5 - e + .1, 4.5 + e - .1), (TOP + .26, TOP + .31), 'concrete', .01, 0)]
    for y in (-4.5 - e + .16, 4.5 + e - .16): o.append(slab((-7 - e + .16, 7 + e - .16), (y - .07, y + .07), (TOP + .31, ROOF + .1), 'concrete', .015, 0))
    for x in (-7 - e + .16, 7 + e - .16): o.append(slab((x - .07, x + .07), (-4.5 - e + .23, 4.5 + e - .23), (TOP + .31, ROOF + .1), 'concrete', .015, 0))
    for x, y in ((-3.5, 1.2), (-1.7, 1.2), (3.9, -1)):
        o += [slab((x - .45, x + .45), (y - .45, y + .45), (TOP + .3, ROOF + .15), 'concrete', .02), hk.lathe([(.28, ROOF + .1), (.28, ROOF + .55), (.44, ROOF + .5), (.46, ROOF + .62), (.3, ROOF + .8), (0, ROOF + .84)], 16, P, T((x, y, 0)))]
    # plinth
    p = .07
    for x0, x1 in ((-7 - p, -5.34), (-.9, 7 + p)): o.append(slab((x0, x1), (-4.5 - p, -4.45), (-.4, .34), 'concrete', .02, 5))
    o += [slab((-7 - p, 7 + p), (4.45, 4.5 + p), (-.4, .34), 'concrete', .02, 4), slab((-7 - p, -6.95), (-4.47, 4.47), (-.4, .34), 'concrete', .02, 6), slab((6.95, 7 + p), (-4.47, 4.47), (-.4, .34), 'concrete', .02, 6)]
    # the roller door: curved slats between guides, the box its curtain winds into, a bottom bar, a kerb
    x0, x1 = -5.13, -1.12; yd = -4.5 + .26; n = 36; dz = 4.42 / n
    sec = [(yd - .016 * math.sin(math.pi * j / 3), .08 + (k + j / 3) * dz) for k in range(n) for j in range(3)] + [(yd, .08 + n * dz)]
    vs = [(x, y, z) for y, z in sec for x in (x0, (x0 + x1) / 2, x1)]
    o.append(hk.mesh(vs, [(3 * j + i, 3 * j + i + 1, 3 * j + i + 4, 3 * j + i + 3) for j in range(len(sec) - 1) for i in range(2)], P, None, None, True))
    for x in (x0 - .05, x1 + .05): o += [slab((x - .08, x + .08), (yd - .09, yd + .06), (0, 4.55), P, .008, 5)]
    o += [slab((x0 - .1, x1 + .1), (yd - .2, yd + .07), (4.3, 4.69), P, .015, 3), slab((x0, x1), (yd - .035, yd + .03), (.015, .13), P, .006, 3)]
    o += [slab((-5.6, -.65), (-5.5, -4.15), (-.3, .03), 'concrete', .03, 3)]
    # a thin concrete hood over it
    o += [slab((-5.75, -.5), (-5.85, -4.47), (5.08, 5.22), 'concrete', .015, 4)] + [plate([(0, 0), (-1.2, .0), (-1.2, .06), (0, .5)][::-1], .14, 'concrete', T((x, -4.5, 5.2)) @ RZ(90) @ RX(90), .01) for x in (-5.55, -.7)]
    for x in (-5.9, -.42):   # bollards
        o += [hk.lathe([(.11, 0), (.11, .95, .02), (.09, 1.02, .04), (0, 1.04)], 12, P, T((x, -5.15, 0))), slab((x - .17, x + .17), (-5.32, -4.98), (-.2, .05), 'concrete', .02)]
    # windows and louvres
    for s, us in groups.items(): o += [q for u in us for q in window(T(on(B, s, u, (W[0] + W[1]) / 2, .26)) @ TO[s], .94, W[1] - W[0] - .02)]
    for s, u, z, w, h in L: o += louvre(T(on(B, s, u, z, .115)) @ TO[s], w - .1, h - .1, round(h / .17))
    # the side door, its steps and rail
    m = T(on(B, 'r', -2.775, 1.7, .2)) @ TO['r']
    o += [hk.box((1.04, 2.14, .03), .004, P, m @ T((0, 0, .012))), hk.box((.92, 2.02, .045), .008, P, m @ T((0, -.03, .04))), hk.box((.66, .5, .012), .004, P, m @ T((0, -.62, .066)))]
    o += [glass(m @ T((0, .55, .064)), .42, .5)] + [hk.box((.03, .16, .02), .003, 'steel', m @ T((-.38, -.05, .085))), hk.tube(hk.fillet([(-.38, 0, .08), (-.38, 0, .13), (-.25, 0, .13)], .02, 2), .011, 7, 'steel', matrix=m)]
    o += [hk.lathe([(.016, -.06), (.016, .06), (0, .06)], 8, 'steel', m @ T((.47, y, .06)) @ RX(-90)) for y in (-.75, 0, .75)]
    o += [slab((6.95, 8.35), (-3.6, -1.95), (-.4, .6), 'concrete', .025, 2)] + [slab((6.95, 8.35), (-1.95 + .3 * k, -1.62 + .3 * k), (-.4, .45 - .15 * k), 'concrete', .02, 0) for k in range(3)]
    o += rail([(8.28, -1.99, .6), (8.28, -3.53, .6), (7.08, -3.53, .6)], posts=1.2)
    o += [hk.tube([(8.28, -1.05, .02), (8.28, -1.05, 1.0)], .022, 8, P), hk.tube([(8.28, -1.99, 1.64), (8.28, -1.05, .98)], .024, 8, P), hk.tube([(8.28, -1.99, 1.16), (8.28, -1.05, .52)], .019, 8, P)]
    o.append(slab((6.95, 7.75), (-3.55, -2.0), (3.05, 3.13), 'concrete', .012, 3))
    # the service pipe on its brackets, the conduit, junction boxes, wall lamps
    zp = 3.82
    o.append(hk.tube(hk.fillet([(.55, -4.4, 1.0), (.55, -4.86, 1.0), (.55, -4.86, zp), (6.6, -4.86, zp), (6.6, -4.4, zp)], .2, 5, 1.0), .11, 16, P, cap=False))
    for m in (T((.55, -4.86, 2.4)), T((3.7, -4.86, zp)) @ RY(90)): o += flange(m, .11, .07, .02, 6, .02, 14)
    for p_ in ((.55, 1.0), (6.6, zp)): o.append(hk.lathe([(.11, 0), (.2, 0), (.2, .02, .004), (.11, .02)], 18, P, T((p_[0], -4.5, p_[1])) @ FRONT))
    for x in (1.3, 2.9, 4.5, 6.05):
        o += [slab((x - .03, x + .03), (-5.02, -4.5), (zp - .165, zp - .11), P, .005), beam((x, -4.98, zp - .16), (x, -4.52, zp - .5), .05, .04), slab((x - .07, x + .07), (-4.515, -4.5), (zp - .6, zp + .02), P, .004)]
        o += [nut(T((x + q, -4.515, z)) @ FRONT, .02) for q in (-.045, .045) for z in (zp - .56, zp - .02)]
        o.append(flat([(x, -4.86 + .118 * math.cos(a), zp + .118 * math.sin(a)) for a in [math.pi * k / 8 for k in range(9)]], .04, .008, P, up=(1, 0, 0)))
    yc = -4.545
    o += [hk.tube(hk.fillet([(-.35, yc, 1.75), (-.35, yc, 5.55), (6.55, yc, 5.55)], .12, 4), .019, 7, P), hk.tube(hk.fillet([(-.27, yc, 1.75), (-.27, yc, 5.42), (3.6, yc, 5.42), (3.6, yc, 5.2)], .12, 4), .019, 7, P)]
    o += [slab((-.4 + 0, -.22), (-4.56, -4.5), (z - .015, z + .015), P, .003) for z in (2.3, 3.2, 4.1, 5.0)] + [slab((x - .015, x + .015), (-4.56, -4.5), (5.39, 5.59), P, .003) for x in (.8, 2.0, 4.6, 5.8)]
    o += [slab((-.55, -.05), (-4.72, -4.5), (1.0, 1.75), P, .012), slab((-.52, -.08), (-4.735, -4.72), (1.04, 1.71), P, .004), slab((-.14, -.115), (-4.75, -4.735), (1.33, 1.43), 'steel', .003)]
    for x, z in ((3.6, 5.1), (-3.1, 5.0)):
        y = -4.5 if x > 0 else -5.3
        o += [slab((x - .2, x + .2), (y - .16, y), (z - .1, z + .04), P, .02), hk.hollow(slab((x - .16, x + .16), (y - .14, y - .02), (z - .112, z - .098), P, 0), .3)]
    # the drain spouts, the downpipe, the ladder
    for s, u in spouts:
        m = T(on(B, s, u, 7.02)) @ TO[s]
        o += [hk.lathe([(.065, -.02), (.065, .36), (.053, .36), (.053, .05), (0, .05)], 8, P, m @ RX(5)), hk.lathe([(.12, 0), (.12, .014), (.06, .014)], 8, P, m)]
    o += ladder(T((3.55, 4.5 + e + .2, 0)) @ RZ(180), .3, ROOF + .1, 2.5, stand=e + .2, stands=[1.0, 3.2, 5.4, 7.4])
    st = [down(on(B, s, u, 6.96), .15, 5.6) for s, u in spouts] + [down(on(B, s, u, 6.9), .1, 3.4, .7) for s, u in spouts]
    st += [down(on(B, s, u + d, W[0] + .02), .1, 1.5 + .5 * math.sin(u * 7), .55) for s, us in groups.items() for u in us for d in (-.44, .44)]
    st += [down((x, -4.5, zp - .5), .1, 1.7, .9) for x in (1.3, 2.9, 4.5, 6.05)] + [down(on(B, s, u + d * w / 2, z - h / 2), .12, 1.3, .7) for s, u, z, w, h in L for d in (-1, 1)]
    st += [down((x, -5.85, 5.22), .2, .3, .8) for x in (-5, -3.6, -2.2, -1)] + [down((x, 4.5, z), .12, 1.4, .8) for x in (3.32, 3.78) for z in (1.0, 3.2, 5.4)]
    st += [down((x, y, TOP + .25), .25, .5, .6) for y in (-4.5 - e, 4.5 + e) for x in (-6, -4.1, -2, .7, 3, 5.4)]
    near = finish('valvehouse', o, st)
    # the roller door's own paint is kept: no wear and no stain on its curtain, or the kit's rust gathers there
    me = near.data; col = me.color_attributes[hk.MASKS]
    for l, c in zip(me.loops, col.data):
        q = me.vertices[l.vertex_index].co
        if x0 - .2 < q.x < x1 + .2 and yd - .25 < q.y < yd + .1 and 0 < q.z < 4.72: c.color = (c.color[0], 0, 0, 1)

    f = [building(B, (-.4, TOP), [dict(side='f', u=door['u'], z=door['z'], deep=.3)], 'concrete', 5, 2.6, (), None, 0), slab((-7 - e, 7 + e), (-4.5 - e, 4.5 + e), (TOP, ROOF + .02), 'concrete', 0),
         slab((-5.2, -1.05), (-4.3, -4.2), (0, 4.7), P, 0), slab((-5.75, -.5), (-5.85, -4.4), (5.08, 5.22), 'concrete', 0), slab((6.95, 8.35), (-3.6, -1.4), (-.4, .6), 'concrete', 0), slab((6.98, 7.02), (-3.3, -2.25), (.6, 2.75), P, 0), slab((.55, 6.7), (-4.97, -4.75), (zp - .1, zp + .1), P, 0)]
    for s, us in groups.items():
        for g in (us[:len(us) // 2], us[len(us) // 2:]) if len(us) > 5 else (us,): f.append(hk.hollow(hk.box((g[-1] - g[0] + .9, .78, .04), 0, P, T(on(B, s, (g[0] + g[-1]) / 2, 6.35)) @ TO[s]), .85))
    for s, u, z, w, h in L: f.append(hk.hollow(hk.box((w, h, .06), 0, P, T(on(B, s, u, z)) @ TO[s]), .5))
    return [near, finish('valvehouse_far', f, [down(on(B, s, u, 6.96), .3, 5.6) for s, u in spouts], rays=64)]


# ---- the outlet valve --------------------------------------------------------------------------------------------------------------------------------

def jetvalve():
    """The pipe comes out of its block at y=+3 and throws at y=-3; its axis is 2.35 m up. The bore is open, with the closing cone on its ribs inside."""
    ax, R = 2.35, 1.2
    M = T((0, 0, ax)) @ FRONT                     # local Z runs down the pipe to the mouth: z = -y
    o = []
    block = hk.box((4.4, 2.2, 4.7), .06, 'concrete', T((0, 2.1, 1.95)), 1, 6); hk.uv_box(block); hk.roughen(block, .008, .5)
    o += [block, slab((-2.6, 2.6), (.9, 3.4), (-.4, .22), 'concrete', .04, 2)]
    for x in (-1.75, 1.75): o += [hk.hollow(hk.lathe([(.03, .004), (0, .004)], 8, 'concrete', T((x, 1.0, z)) @ FRONT), .8) for z in (.8, 2.0, 3.2, 3.95)]
    # the shell, turned in one piece: pipe, the swelling body, the mouth's ring, then back in as the bore
    out = [(R, -1.05), (R, -.3), (R, .35), (R + .04, .5, .05), (R + .3, 1.0, .12), (R + .33, 1.5), (R + .3, 1.9, .12), (R + .1, 2.45, .08), (R + .06, 2.86), (R + .16, 2.88, .008), (R + .16, 3.0, .012), (R - .02, 3.0, .01)]
    bore = [(R - .05, 2.8), (R + .02, 2.3), (R + .2, 1.8), (R + .2, 1.1), (R - .04, .5), (R - .05, -.4)]
    o.append(hk.lathe(out + bore, 44, P, M, step=.7, segments=1))
    o.append(hk.hollow(hk.lathe([(R, -.4), (0, -.4)], 28, P, M), .95))
    # the cone on eight ribs
    o.append(hk.lathe([(0, .55), (.5, .62), (.86, 1.0, .1), (.9, 1.5, .08), (.8, 2.05, .1), (.42, 2.6, .08), (.1, 2.82), (0, 2.84)], 32, P, M, segments=1))
    for k in range(8): o.append(hk.box((.56, .03, .8), 0, P, M @ RZ(22.5 + 45 * k) @ T((1.12, 0, 1.45))))
    # flanges
    for z, n in ((-.42, 32), (.28, 32)): o += flange(M @ T((0, 0, z)), R, .17, .05, 18, .05, 34)
    o += flange(M @ T((0, 0, 2.12)), R + .2, .15, .045, 18, .046, 34)
    o.append(hk.lathe([(R + .3, -1.0), (R + .3, -.92), (R - .01, -.92)], 34, P, M))
    o += ring(R + .2, 16, lambda p: nut(M @ p @ T((0, 0, -.92)), .036, 'steel'))
    o += [hk.box((.2, .018, .3), 0, P, M @ RZ(45 * k + 7.5) @ T((R + .36, 0, 1.45))) for k in range(8)]
    # eyes to lift it by
    for z in (.75, 2.62): o.append(hk.tube([(.09 * math.cos(math.tau * k / 14), 0, .09 * math.sin(math.tau * k / 14)) for k in range(14)], .022, 5, P, closed=True, matrix=T((0, -z, ax + R + (.33 if z < 1 else .16)))))
    # the cradle under the body: a concrete saddle and a steel shoe
    n = 12; arc = [(1.62 * math.sin(a), ax - 1.62 * math.cos(a)) for a in [math.radians(-52 + 104 * k / n) for k in range(n + 1)]]
    pts = [(-1.6, -.4), (1.6, -.4), (1.6, 1.2)] + [p for p in arc[::-1] if abs(p[0]) < 1.5] + [(-1.6, 1.2)]
    o.append(hk.bevel(plate(pts, 1.0, 'concrete', T((0, -1.45, 0)) @ RX(90), 0), .03, 2, 40))
    o.append(slab((-2.1, 2.1), (-2.35, .92), (-.4, .12), 'concrete', .03, 3))
    shoe = [(1.585 * math.sin(math.radians(-60 + 120 * k / 16)), -1.45, ax - 1.585 * math.cos(math.radians(-60 + 120 * k / 16))) for k in range(17)]
    o.append(hk.strip(shoe, .8, .05, P, up=(0, 1, 0)))
    # the drive: a gearbox on the body's flank, its shaft down to a second box and the hand-wheel over the platform
    gx, gy, pz = 1.62, -1.45, 1.05
    o += [hk.lathe([(.34, -.1), (.34, .02, .01), (.3, .03), (.3, .2), (.24, .24), (.24, .34), (0, .35)], 20, P, T((gx - .08, gy, ax)) @ RY(90)), *ring(.29, 6, lambda p: nut(T((gx - .06, gy, ax)) @ RY(90) @ p, .024, 'steel'))]
    o += [slab((gx + .2, gx + .62), (gy - .26, gy + .26), (ax - .24, ax + .3), P, .035, 0, 2), slab((gx + .24, gx + .58), (gy - .22, gy + .22), (ax + .3, ax + .33), P, .006)]
    o += [nut(T((gx + .41 + x, gy + y, ax + .33)), .016, 'steel') for x in (-.13, .13) for y in (-.18, .18)]
    o.append(hk.lathe([(.12, 0), (.12, .06, .008), (.08, .07), (.08, .2), (0, .2)], 16, P, T((gx + .41, gy - .26, ax + .03)) @ FRONT))
    o.append(hk.tube([(gx + .41, gy - .4, ax + .03), (gx + .41, gy - .72, ax + .03)], .028, 10, 'steel'))
    o += wheel(T((gx + .41, gy - .74, ax + .03)) @ FRONT, .36, .018, 5, P, 22)
    o += [hk.tube([(gx + .41, gy, ax + .3), (gx + .41, gy, ax + .62)], .05, 12, P), hk.lathe([(.09, 0), (.09, .12, .01), (.05, .14), (0, .14)], 14, P, T((gx + .41, gy, ax + .62)))]
    # the platform, its legs, rail and steps
    a, b, c, d = 1.72, 3.25, -3.2, .55
    o.append(slab((a, b), (c, d), (pz - .04, pz), P, .005, 6))
    for x in (a + .04, b - .04): o.append(slab((x - .03, x + .03), (c, d), (pz - .18, pz - .04), P, .005, 4))
    for y in (c + .03, d - .03, (c + d) / 2): o.append(slab((a, b), (y - .03, y + .03), (pz - .16, pz - .04), P, .005))
    for x in (a + .1, b - .06):
        for y in (c + .06, d - .06): o += [slab((x - .045, x + .045), (y - .045, y + .045), (.0, pz - .1), P, .006), slab((x - .12, x + .12), (y - .12, y + .12), (-.05, .02), P, .004)]
    o += rail([(a + .04, c + .04, pz), (b - .04, c + .04, pz), (b - .04, d - .04, pz)], posts=1.3)
    for s in (0, 1): o.append(beam((a + .12 + s * .78, d + .95, .02), (a + .12 + s * .78, d - .02, pz - .06), .05, .2, P, .005))
    for k in range(4): o.append(slab((a + .14, a + .88), (d + .12 + k * .21, d + .36 + k * .21), (pz - .235 - k * .22, pz - .205 - k * .22), P, .004))
    o.append(hk.tube([(a + .92, d, pz + 1.0), (a + .92, d + .95, .98), (a + .92, d + .95, .02)], .022, 8, P))
    st = [down((x, -1.0 + 2.1 - .1, ax - 1.25), .3, 1.0, .9) for x in (-.6, 0, .5)] + [down((x, 1.0, z), .16, l, .8) for x, z, l in ((-1.7, 4.2, 2.8), (-.9, 4.25, 1.2), (1.2, 4.2, 1.9), (1.9, 4.2, 2.6))]
    st += [down((s * 1.55, -1.95, 1.2), .25, 1.2, .8) for s in (-1, 1)] + [down((x, -2.99, ax - 1.15), .3, .4) for x in (-.3, 0, .3)] + [down((s * 1.34, -y, ax - .3), .09, 1.1, .8) for s in (-1, 1) for y in (-.42, .28, 2.12)]
    near = finish('jetvalve', o, st)

    f = [slab((-2.2, 2.2), (1.0, 3.2), (-.4, 4.3), 'concrete', 0), slab((-1.6, 1.6), (-1.95, -.95), (-.4, 1.1), 'concrete', 0),
         hk.lathe([(R, -1), (R, .5), (R + .33, 1.0), (R + .33, 1.9), (R + .08, 2.4), (R + .14, 3), (R - .04, 3), (R + .1, 1.7), (.86, 1.7), (0, 2.8)], 16, P, M), hk.lathe([(R, .2), (R + .17, .2), (R + .17, .36), (R, .36)], 16, P, M),
         slab((gx, gx + .62), (gy - .26, gy + .26), (ax - .24, ax + .3), P, 0), slab((a, b), (c, d), (pz - .16, pz), P, 0), slab((b - .06, b - .02), (c, d), (pz + .5, pz + 1.07), P, 0)]
    return [near, finish('jetvalve_far', f, rays=64)]


# ---- the guardrail -----------------------------------------------------------------------------------------------------------------------------------

def railing():
    """3 m along x, its posts 0.75 m in from either end: set end to end they stand every 1.5 m and no two share a place."""
    r = .0242; o = [hk.tube([(x, 0, z) for x in (-1.5, 0, 1.5)], q, 10, P, cap=False) for z, q in ((1.07 - r, r), (.57, .02))]
    o.append(hk.strip([(x, -.032, .075) for x in (-1.5, -.75, 0, .75, 1.5)], .12, .008, P, cap=False))
    for x in (-.75, .75):
        o += [hk.tube([(x, 0, .01), (x, 0, 1.05)], r, 10, P, cap=False), hk.box((.15, .15, .014), .003, P, T((x, 0, .008))), hk.lathe([(.036, .015), (.026, .035)], 10, P, T((x, 0, 0)))]
        o += [nut(T((x + a, b, .015)), .018, P, .014) for a in (-.05, .05) for b in (-.05, .05)] + [nut(T((x, -.037, .075)) @ FRONT, .012, P)]
        o += [hk.lathe([(r + .001, -.03), (r + .006, -.025), (r + .006, .025), (r + .001, .03)], 10, P, T((x + s * .04, 0, z)) @ RY(90)) for s in (-1, 1) for z in (.57,)]
    near = finish('railing', o, [down((x, 0, .35), .05, .35) for x in (-.75, .75)])
    f = [slab((-1.5, 1.5), (-.02, .02), z, P, 0) for z in ((1.03, 1.07), (.55, .59))] + [slab((-1.5, 1.5), (-.04, -.03), (.015, .135), P, 0)] + [slab((x - .022, x + .022), (-.022, .022), (0, 1.04), P, 0) for x in (-.75, .75)]
    return [near, finish('railing_far', f, rays=64)]


if __name__ == '__main__': main(dict(gantry=gantry, lamp=lamp, valvehouse=valvehouse, jetvalve=jetvalve, railing=railing), 'works.glb')

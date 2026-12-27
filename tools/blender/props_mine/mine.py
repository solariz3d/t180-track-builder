# tools/blender/props_mine/mine.py: THE MINE'S LITTLE TRAIN AND WHAT ITS PLACES ARE BUILT OF, near and far, on one sheet of pictures, after photographs of old workings. app/home/world/areas/mine/ stands them.
#   node tools/hub-assets.cjs props_mine        writes mine.glb, mine_c.dds, mine_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye; HUB_ONLY="engine van" makes only those)
# The rails' top at 0 under what rolls, its nose to +z. baulk, board, sleeper and tin are stuff to build with: a place draws them out to the length it needs (areas/mine/line.js beam, plank).
# Forty years in the sun: iron gone to rust from every seam, paint left where a hand never came, timber grey and split.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'mine'); ONLY = os.environ.get('HUB_ONLY', '').split()
G, INK, RED, CREAM, IRON = .45, (.05, .03, .02), (.32, .055, .035), (.56, .48, .36), (.075, .058, .050)


def iron(name, rust=1.0, base=IRON, oil=0.0, foot=.3): return coat(name, rust, base, .62, foot, .7, 0.0, .5, oil=oil)
def old(name, rust=1.05, foot=.4, marks=(), base=None): return coat(name, rust, base, .55, foot, .7, 0.0, 1.3, marks=marks)
def beam(a, b, size, mat, r=.006):
    p, q = P(*a), P(*b); v = q - p; return hk.box((size[0], v.length, size[1]), min(r, min(size) * .4), mat, T((p + q) / 2) @ v.to_track_quat('Y', 'Z').to_matrix().to_4x4(), 1)
def rivets(a, b, n, mat, r=.012, axis='x', out=1):
    """A row of round heads from a to b, standing out along the axis."""
    return [turned([(0, 0), (r, 0), (r * .8, r * .55), (0, r * .8)], tuple(a[k] + (b[k] - a[k]) * i / max(1, n - 1) for k in (0, 1, 2)), mat, 5, axis, None if out > 0 else R(180, 'Y' if axis == 'z' else 'Z')) for i in range(n)]
def wheels(z, r, mat, axle, spokes=0, wide=.09):
    q = [rod(.05, .98, (0, r, z), axle, 8, 'x')]
    for s in sides:
        rim = [(r - .055, -.045), (r + .032, -.045), (r + .032, -.018), (r, -.010), (r - .004, .045), (r - .055, .045)]; prof = rim if s < 0 else [(a, -b) for a, b in rim][::-1]
        q.append(turned([*prof, prof[0]], (s * G, r, z), mat, 24, 'x')); q.append(rod(.075, .13, (s * G, r, z), mat, 10, 'x'))
        if spokes: q += [box((.035, (r - .05) * 2, .045), (s * G, r, z), mat, .006, R(180 * i / spokes, 'X')) for i in range(spokes)] + [rod(.10, .05, (s * (G + .03), r - .14, z), mat, 9, 'x')]
        else: q.append(turned([(.05, 0), (r - .04, .012), (r - .04, -.012), (.05, -.02)][::-1], (s * G, r, z), mat, 18, 'x'))
    return q
def buffer(z, s, mat): return [rod(.05, .20, (0, .55, z + s * .10), mat, 8, 'z'), rod(.14, .045, (0, .55, z + s * .21), mat, 14, 'z', .012), box((.10, .05, .13), (0, .44, z + s * .08), mat, .01), tube([(.0, .44, z + s * .14), (.03, .36, z + s * .16), (0, .30, z + s * .15), (-.03, .36, z + s * .16), (0, .44, z + s * .14)], .013, mat, 5, .03, 2)]


# ---- the engine: a saddle tank over the boiler, four driven wheels, a cab open behind ----
def engine():
    num = words('num', [('2', 0, -.13, .27)], .62, .36, 256); im = lambda k: [(stamp(k, num, (y, 1.48), (.62, .36), 'x'), INK) for y in (1.72, -1.72)]
    c = old('green', 1.15); b, d, w, red, brass = iron('black', .85, (.030, .027, .025), .6), iron('under', 1.2, oil=.7), iron('wheel', 1.1, (.10, .045, .035), .4), old('beam', 1.0, base=RED), coat('brass', .25, (.34, .20, .055), .34, .01, .5, .6, .3); wood = timber('cabfloor', 'z'); plate_ = coat('number', .5, CREAM, .5, .01, .4, marks=im); lens_ = glass('lampglass', (.20, .19, .16), .5); q = []
    for z in (-.75, .75): q += wheels(z, .4, w, d, 5)
    for s in sides:
        q += [box((.06, .36, 4.75), (s * .33, .58, 0), d, .008), box((.50, .035, 4.9), (s * .70, .865, 0), b, .006), box((.03, .10, 4.9), (s * .945, .83, 0), red, .005), *rivets((s * .94, .865 + .02, -2.2), (s * .94, .885, 2.2), 12, b, .010, 'y')]
        q += [rod(.20, .74, (s * .72, .52, 1.95), b, 18, 'z', .02), rod(.215, .05, (s * .72, .52, 2.31), b, 18, 'z', .012), rod(.215, .05, (s * .72, .52, 1.59), b, 18, 'z', .012), box((.26, .42, .60), (s * .60, .60, 1.95), b, .02), rod(.03, .75, (s * .72, .52, 1.28), brass, 8, 'z'), box((.10, .13, .13), (s * .72, .52, .98), d, .012)]
        q += [box((.045, .09, 1.62), (s * .62, .26, 0), d, .010), *(rod(.065, .09, (s * .62, .26, z), d, 10, 'x') for z in (-.75, .75)), beam((s * .70, .50, .98), (s * .70, .27, -.72), (.035, .075), d), box((.05, .62, .10), (s * .68, .72, .62), d, .01)]
        q += [box((.05, .80, .55), (s * .50, .60, -1.75 + i * .0), d, .01) for i in (0,)] + [box((.32, .03, .46), (s * .88, .38, -1.75), b, .005), beam((s * .88, .40, -1.95), (s * .88, .84, -1.95), (.03, .03), b), beam((s * .88, .40, -1.55), (s * .88, .84, -1.55), (.03, .03), b)]
    for z in (-2.6, 2.6): s = 1 if z > 0 else -1; q += [box((1.9, .42, .12), (0, .60, z), red, .015, seg=2), *rivets((-.85, .74, z + s * .06), (.85, .74, z + s * .06), 9, red, .016, 'z', s), *rivets((-.85, .46, z + s * .06), (.85, .46, z + s * .06), 9, red, .016, 'z', s)] + buffer(z + s * .05, s, d)
    q += [turned([(0, -1.65), (.46, -1.65), (.46, 1.05)], (0, 1.42, .75), b, 24, 'z'), turned([(.48, -.38), (.53, -.38), (.53, .36), (.50, .39), (0, .40)], (0, 1.42, 2.1), b, 28, 'z'), turned([(.44, .0), (.44, .035), (.40, .065), (.20, .105), (0, .115)], (0, 1.42, 2.49), b, 26, 'z'), box((.70, .05, .02), (0, 1.42, 2.60), b, .006), box((.05, .30, .03), (.0, 1.42, 2.63), brass, .008, R(25, 'Y')), box((.09, .16, .06), (.42, 1.42, 2.52), b, .008)]
    q += [o for i in range(16) for o in rivets((.505 * math.cos(i * .3927), 1.42 + .505 * math.sin(i * .3927), 2.49), (.505 * math.cos(i * .3927), 1.42, 2.49), 1, b, .013, 'z')]
    n = 16; ring = lambda r, up, i: (r * math.cos(-.12 * math.pi + 1.24 * math.pi * i / n), 1.42 + up + r * math.sin(-.12 * math.pi + 1.24 * math.pi * i / n)); z0, z1 = -.655, 1.695; vs, fs = [], []
    for z in (z0, z1):
        for r, up in ((.72, .08), (.50, 0)): vs += [P(*ring(r, up, i), z) for i in range(n + 1)]
    m = n + 1; a, b_, e, f = 0, m, 2 * m, 3 * m
    for i in range(n): fs += [(a + i, a + i + 1, e + i + 1, e + i), (a + i + 1, a + i, b_ + i, b_ + i + 1), (e + i, e + i + 1, f + i + 1, f + i)]
    fs += [(a, e, f, b_), (a + n, b_ + n, f + n, e + n)]; tank = hk.mesh(vs, fs, c); bm = bmesh.new(); bm.from_mesh(tank.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(tank.data); bm.free(); hk.uv_box(tank); q.append(hk.bevel(tank, .018, 2, 50))
    for z in (-.62, .10, .94, 1.66): q += [o for i in range(1, 14) for o in [turned([(0, 0), (.011, 0), (0, .009)], (.725 * math.cos(t), 1.50 + .725 * math.sin(t), z), c, 5, 'y', R(math.degrees(math.pi / 2 - t), 'Y')) for t in (-.12 * math.pi + 1.24 * math.pi * i / 14,)]]
    for z in (-.45, 1.5): q.append(tube([(.735 * math.cos(t), 1.50 + .735 * math.sin(t), z) for t in [-.10 * math.pi + 1.20 * math.pi * i / 12 for i in range(13)]], .018, b, 5))
    q += [turned([(0, 0), (.17, 0), (.17, .10), (.14, .13), (0, .14)], (0, 2.19, .9), b, 16), box((.05, .04, .34), (0, 2.35, .9), b, .01), turned([(.24, 1.90), (.17, 2.0), (.15, 2.08), (.145, 2.66), (.16, 2.70), (.245, 3.02), (.255, 3.03), (.255, 3.07), (.225, 3.07), (.13, 2.72), (0, 2.70)], (0, 0, 2.15), b, 22), turned([(.23, 2.18), (.20, 2.22), (.175, 2.30), (.175, 2.48), (.13, 2.60), (.05, 2.655), (0, 2.66)], (0, 0, -.25), brass, 20), turned([(0, 0), (.022, 0), (.022, .11), (.04, .13), (.03, .19), (0, .20)], (.12, 2.60, -.25), brass, 8)]
    q += [box((.28, .33, .24), (0, 2.13, 2.52), b, .012), turned([(.135, 0), (.135, .05), (.115, .05), (.115, .02)], (0, 2.14, 2.64), brass, 18, 'z'), turned([(.118, .02), (0, .035)], (0, 2.14, 2.64), lens_, 16, 'z'), turned([(.10, 0), (.05, .05), (.05, .10), (0, .11)], (0, 2.295, 2.52), b, 10)]
    for s in sides:   # the cab: a side with its window, front plates, a rail to climb by
        q += [box((.035, 1.05, 1.57), (s * .84, 1.405, -1.72), c, .006), box((.035, .78, .13), (s * .84, 2.32, -1.0), c, .006), box((.035, .78, .13), (s * .84, 2.32, -2.44), c, .006), box((.06, .035, 1.36), (s * .85, 1.945, -1.72), wood, .006), box((.40, 1.80, .035), (s * .63, 1.78, -.93), c, .006), box((.014, .36, .62), (s * .862, 1.48, -1.72), plate_, .003)]
        q += [turned([(.17, 0), (.17, .04), (.14, .04), (.14, .0)], (s * .60, 2.20, -.915), brass, 16, 'z'), turned([(.145, .012), (0, .012)], (s * .60, 2.20, -.905), lens_, 14, 'z'), tube([(s * .92, .95, -.99), (s * .94, 1.05, -.99), (s * .94, 1.85, -.99), (s * .89, 1.92, -.99)], .013, brass, 6, .03, 2), *rivets((s * .858, .94, -2.44), (s * .858, .94, -1.0), 8, c, .010, 'x', s), *rivets((s * .858, 1.88, -2.44), (s * .858, 1.88, -1.0), 8, c, .010, 'x', s)]
    q.append(box((.92, .40, .035), (0, 2.42, -.93), c, .006)); top = [(1.0 * math.sin(t), 2.60 + .30 * math.cos(t * 1.25)) for t in [-1.0 + 2.0 * i / 10 for i in range(11)]]
    q.append(plate([*top, *[(x, y - .035) for x, y in top[::-1]]], 2.0, b, .004, axis='z', at=-1.72)); q += [box((1.6, .05, 1.6), (0, .90, -1.75), wood, .006), box((1.62, .80, .035), (0, 1.30, -2.5), c, .006), box((1.0, .62, .55), (0, 1.22, -2.18), iron('coal', .1, (.018, .016, .016)), .10, R(6, 'X'), 2)]
    q += [turned([(0, 0), (.40, 0), (.40, .05), (0, .07)][::-1], (0, 1.42, -.955), b, 20, 'z', R(180, 'X')), tube([(-.3, 1.6, -1.0), (-.3, 1.95, -1.06), (.3, 1.95, -1.06), (.3, 1.75, -1.0)], .014, brass, 6, .04, 2), box((.40, .035, .05), (.05, 1.72, -1.10), brass, .008, R(20, 'Y'))] + [turned([(0, 0), (.075, 0), (.075, .035), (.06, .045), (0, .045)][::-1], (x, 1.84, -1.0), brass, 12, 'z', R(180, 'X')) for x in (-.2, .05)]
    F.make('engine', q, (0, 0), 1024, 1500, room=dict(number=1.5, under=.8, coal=.4))


# ---- an ore wagon: a tub of plate on a frame of steel, and the ore that heaps in it ----
def tub(m, w0, w1, h, y, z, z1, t=.03):
    """Four leaning plates and a floor."""
    q = [box((2 * w0, t, 2 * z), (0, y, 0), m, .006)]
    for s in sides: q += [plate([(-z, y), (z, y), (z1, y + h), (-z1, y + h)], t, m, .005, axis='x', at=s * w0), plate([(-w0, y), (w0, y), (w1, y + h), (-w1, y + h)], t, m, .005, axis='z', at=s * z)]
    lean, back = math.degrees(math.atan2(w1 - w0, h)), math.degrees(math.atan2(z1 - z, h))
    for i, s in enumerate(sides): q[1 + 2 * i].data.transform(T(P(s * w0, y, 0)) @ R(s * lean, 'Y') @ T(-P(s * w0, y, 0))); q[2 + 2 * i].data.transform(T(P(0, y, s * z)) @ R(s * back, 'X') @ T(-P(0, y, s * z)))
    return q


def wagon():
    m, f, w = old('tub', 1.45, .9), iron('frame', 1.0, oil=.3), iron('wag_wheel', 1.0, oil=.4); wood = timber('headstock', 'x'); y, H, W0, W1, Z = .62, .95, .52, .86, 1.3; q = tub(m, W0, W1, H, y, Z, Z)
    for z in (-.6, .6): q += wheels(z, .24, w, f)
    for s in sides:
        q += [box((.08, .15, 2.8), (s * .38, .50, 0), f, .008), box((1.12, .21, .14), (0, .52, s * 1.41), wood, .012)] + buffer(s * 1.46, s, f) + [box((.10, .14, .20), (s * .45, .30, z), f, .012) for z in (-.6, .6)]
        q += [beam((s * (W0 + .035), y, z), (s * (W1 + .035), y + H, z), (.055, .045), f) for z in (-1.0, -.35, .35, 1.0)] + [box((.075, .06, 2 * Z + .1), (s * (W1 + .012), y + H, 0), f, .010), box((2 * W1 + .10, .06, .075), (0, y + H, s * Z), f, .010)] + [beam((x * W0 * .7, y, s * (Z + .03)), (x * W1 * .7, y + H, s * (Z + .03)), (.05, .04), f) for x in sides]
        for z in (-1.0, -.35, .35, 1.0): q += rivets((s * (W0 + .10), y + .10, z), (s * (W1 + .03), y + H - .10, z), 5, f, .011, 'x', s)
    F.make('wagon', q, (1536, 0), 512, [*tub('tub', W0, W1, H, y, Z, Z), box((.8, .2, 2.7), (0, .42, 0), 'frame', 0)], tight=.003)
    k = Look('ore'); one = k.part(); mid = k.noise(9, 5); c = k.mix(k.mix((.13, .085, .060), (.36, .25, .175), one), (.20, .17, .15), k.step(.55, .7, mid)); c = k.mix(c, (.40, .20, .07), k.mul(k.step(.60, .72, k.noise(4, 4)), .6)); k.out(k.shade(c, k.add(.25, k.mul(k.open(.12), .8))), .92, 0.0, k.mul(k.noise(30, 5), .006), .008)
    def heap(n, top):
        q, nx, nz = [], 8, 12; vs = [P(-1 + 2 * i / nx, .30 * (1 - max(abs(2 * i / nx - 1), abs(2 * j / nz - 1)) ** 2) * top + .03 * math.sin(i * 5 + j * 3.1), -1 + 2 * j / nz) for j in range(nz + 1) for i in range(nx + 1)]; q.append(hk.mesh(vs, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], 'ore')); hk.uv_box(q[0])
        for i in range(n):
            x, z = math.sin(i * 12.99) * .92, math.sin(i * 7.23 + 1) * .92; s = .07 + .10 * abs(math.sin(i * 3.7)); q.append(box((s * 1.5, s * 1.1, s), (x, .28 * (1 - max(abs(x), abs(z)) ** 2) * top + .03, z), 'ore', s * .22, R(i * 47, 'Z') @ R(i * 31, 'X')))
        return q
    F.make('ore', heap(64, 1.0), (1536, 512), 256, 40, ground=False)


# ---- the men's van: boards on a frame, windows without glass, a tin roof, a stove pipe ----
def van():
    c = timber('vanboard', 'y', painted=.62); f, w, t, d = iron('vframe', 1.0, oil=.3), iron('vwheel', 1.0, oil=.4), alloy('vroof', 1.15, .01, .7), iron('vdark', .2, (.020, .018, .016)); wood, dark = timber('vfloor', 'z'), timber('vtrim', 'y', painted=.5); H, W, D = 1.76, 1.62, 3.7; q = []
    for z in (-1.5, 1.5): q += wheels(z, .28, w, f)
    for s in sides:
        q += [box((.09, .17, 5.0), (s * .40, .58, 0), f, .008), box((1.62, .21, .12), (0, .58, s * 2.5), timber('vhead', 'x'), .010), box((.86, .035, .24), (0, .33, s * 2.64), f, .005)] + buffer(s * 2.55, s, f) + [box((.10, .16, .22), (s * .46, .36, z), f, .012) for z in (-1.5, 1.5)]
        n = 26
        for i in range(n):
            z = -D / 2 + (i + .5) * D / n; hole = .45 < abs(z) < 1.15; b = D / n - .005
            for y0, y1 in (((.78, 1.58), (2.28, .78 + H)) if hole else ((.78, .78 + H),)): q.append(box((.030, y1 - y0, b), (s * (W / 2 + .003 * math.sin(i * 7)), (y0 + y1) / 2, z), c, .004))
        for z in (-.8, .8): q += [box((.05, .74, .05), (s * (W / 2 + .012), 1.93, z + a * .36), dark, .006) for a in sides] + [box((.06, .05, .78), (s * (W / 2 + .016), 1.93 + a * .37, z), dark, .006) for a in sides] + [box((.02, .70, .025), (s * W / 2, 1.93, z), dark, .003)]
        q += [box((.05, H, .09), (s * (W / 2 + .010), .78 + H / 2, z), dark, .006) for z in (-D / 2 + .03, D / 2 - .03)] + [box((.036, .08, D), (s * (W / 2 + .018), .84, 0), dark, .006)]
        for x in sides: q += [box((.445 / 4 - .004, H + .12, .03), (x * (.36 + (i + .5) * .445 / 4), .84 + H / 2, s * D / 2), c, .004) for i in range(4)]
        q += [box((.05, H, .06), (x * .37, .78 + H / 2, s * (D / 2 + .008)), dark, .006) for x in sides] + [tube([(x * .78, .74, s * 2.45), (x * .78, 1.68, s * 2.45), (x * .26, 1.68, s * 2.45), (x * .26, .74, s * 2.45)], .018, f, 6, .05, 2) for x in sides]
    q += [box((1.56, .02, 3.6), (0, .80, 0), d, 0), box((1.75, .07, 5.1), (0, .72, 0), wood, .008), box((.72, .02, 3.5), (0, 2.5, 0), d, 0), box((.45, .05, 3.2), (.45, 1.20, 0), wood, .006), box((.45, .05, 3.2), (-.45, 1.20, 0), wood, .006)]
    top = [(1.0 * math.sin(a), 2.52 + .34 * (math.cos(a) - .54) / .46) for a in [-1.0 + 2.0 * i / 12 for i in range(13)]]; q.append(plate([*top, *[(x, y - .045) for x, y in top[::-1]]], 5.0, t, .005, axis='z')); q += [tube([(x * 1.004, y + .008, z) for x, y in top], .012, t, 5) for z in (-2.45, -1.25, 0, 1.25, 2.45)] + [plate([(-.80, 2.50), (.80, 2.50), (.62, 2.66), (.3, 2.80), (-.3, 2.80), (-.62, 2.66)], .03, c, .003, axis='z', at=s * D / 2) for s in sides]
    q += [turned([(.065, 0), (.065, .80), (.055, .80)], (.4, 2.68, -1.1), f, 12), turned([(.05, .82), (.15, .86), (.03, .97), (0, .97)], (.4, 2.68, -1.1), f, 12), turned([(.15, 0), (.08, .05), (.07, .09)], (.4, 2.70, -1.1), f, 12)]
    F.make('van', q, (1024, 0), 512, [box((W + .04, H + .1, D), (0, 1.66, 0), 'vanboard', 0), plate([top[0], top[3], top[6], top[9], top[12]], 5.0, 'vroof', 0, axis='z'), box((1.7, .2, 5.0), (0, .62, 0), 'vframe', 0)], tight=.003)


# ---- small iron: a cart pushed by hand, the wheel of the frame, the cage, the air receiver behind the engine house ----
def small():
    m, f = old('cartub', 1.5, .5), iron('cartiron', 1.0, oil=.2); q = tub(m, .30, .40, .65, .31, .50, .56, .02) + [box((.50, .07, 1.0), (0, .245, 0), f, .008), tube([(-.32, .92, -.60), (-.32, 1.02, -.72), (.32, 1.02, -.72), (.32, .92, -.60)], .018, f, 6, .05, 2)]
    for s in sides: q += [turned([(0, -.028), (.14, -.028), (.14, .02), (.155, .02), (.155, .032), (0, .032)] if s < 0 else [(0, -.032), (.155, -.032), (.155, -.02), (.14, -.02), (.14, .028), (0, .028)], (s * .28, .14, z), f, 14, 'x') for z in (-.28, .28)] + [box((.045, .045, 1.16), (s * .40, .955, 0), f, .008), box((.84, .045, .045), (0, .955, s * .56), f, .008), beam((s * .325, .33, 0), (s * .42, .95, 0), (.045, .03), f)]
    F.make('cart', q, (1280, 512), 256, [*tub('cartub', .30, .40, .65, .31, .50, .56, .02), box((.5, .2, .9), (0, .17, 0), 'cartiron', 0)])
    s_ = iron('sheave', 1.25, (.085, .055, .045), .2, .01); r = 1.55; q = [turned([(r - .10, -.07), (r + .06, -.085), (r + .06, -.055), (r - .02, 0), (r + .06, .055), (r + .06, .085), (r - .10, .07), (r - .10, -.07)], (0, 0, 0), s_, 40, 'x'), rod(.17, .34, (0, 0, 0), s_, 16, 'x', .02), rod(.07, .80, (0, 0, 0), s_, 10, 'x'), *(box((.22, .20, .26), (s * .32, -.02, 0), s_, .02) for s in sides)]
    q += [tube([(s * .07, .12 * math.sin(a), .12 * math.cos(a)), (s * .05, (r - .08) * math.sin(a), (r - .08) * math.cos(a))], .026, s_, 6) for i in range(8) for a in (i * math.pi / 4 + .2,) for s in sides]; F.make('sheave', q, (1024, 512), 256, [turned([(r - .10, -.05), (r + .05, -.05), (r + .05, .05), (r - .10, .05), (r - .10, -.05)], (0, 0, 0), 'sheave', 16, 'x')] + [box((.05, 3, .08), (0, 0, 0), 'sheave', 0, R(60 * i, 'X')) for i in range(3)], ground=False)
    c = old('cage', 1.35, .5, base=(.10, .08, .065)); q = [box((1.5, .06, 1.5), (0, y, 0), c, .008) for y in (.03, 2.17)] + [box((.07, 2.2, .07), (a * .71, 1.1, b * .71), c, .008) for a in sides for b in sides] + [box((1.44, .62, .012), (0, .38, s * .73), c, .003) for s in sides] + [box((.012, 2.0, 1.40), (s * .735, 1.1, 0), c, .003) for s in sides] + [box((.05, .05, 1.42), (s * .745, y, 0), c, .006) for s in sides for y in (.75, 1.45)] + [box((1.42, .05, .05), (0, y, .73), c, .006) for y in (.72, 1.45)] + [beam((-.7, .75, .74), (.7, 1.45, .74), (.04, .03), c)] + [beam((a * .7, 2.2, b * .7), (0, 2.95, 0), (.04, .04), c) for a in sides for b in sides] + [rod(.09, .12, (0, 2.98, 0), c, 10, 'x')]
    F.make('cage', q, (1792, 768), 256, [box((1.5, 2.2, 1.5), (0, 1.1, 0), 'cage', 0)])
    a = old('receiver', 1.4, .5, base=(.17, .13, .095)); q = [turned([(0, -1.62), (.35, -1.58), (.66, -1.50), (.83, -1.38), (.85, -1.28), (.85, 1.28), (.83, 1.38), (.66, 1.50), (.35, 1.58), (0, 1.62)], (0, .85, 0), a, 30, 'x')] + [turned([(.85, -.03), (.872, -.03), (.872, .03), (.85, .03)], (x, .85, 0), a, 30, 'x') for x in (-1.28, -.43, .43, 1.28)] + [turned([(0, 0), (.20, 0), (.20, .06), (.15, .07), (.13, .10), (0, .12)], (-.5, 1.69, 0), a, 14), tube([(.6, 1.66, 0), (.6, 2.05, 0), (.6, 2.15, .3), (.6, 2.15, 1.0)], .05, a, 8, .12, 3), box((.5, .32, .02), (.9, .9, .86), a, .01)]
    F.make('receiver', q, (1792, 512), 256, [turned([(0, -1.6), (.84, -1.3), (.84, 1.3), (0, 1.6)], (0, .85, 0), 'receiver', 9, 'x')])


# ---- stuff to build with ----
def stuff():
    for name, at, s in (('baulk_a', (0, 1024), 0), ('baulk_b', (512, 1024), 4.7)):   # .3 square, 3.6 long, upright, its middle at 0: bolted near its ends, split along
        m, i = timber(name, 'y', ((.105, .078, .056), (.41, .325, .235))), iron(name + '_i', 1.0); q = [box((.30, 3.6, .30), (.003 * s, 0, 0), m, .018, seg=2)]
        q += [turned([(0, 0), (.045, 0), (.045, .012), (.024, .012), (.024, .035), (0, .036)], (0, y + .1 * math.sin(s), f * .15), i, 6, 'z', None if f > 0 else R(180, 'Y')) for y in (-1.5, 1.5) for f in sides]; F.make(name, q, at, 512, [box((.30, 3.6, .30), (0, 0, 0), name, 0)], ground=False)
    for name, at, s in (('board_a', (0, 1536), 1), ('board_b', (256, 1536), 2.3)):   # .28 wide along x, .05 thick, 2.4 long along z, its top at 0
        m, i = timber(name, 'z', ((.115, .086, .062), (.43, .345, .25))), iron(name + '_n', 1.2); q = [box((.28, .05, 2.4), (0, -.025, 0), m, .006)] + [turned([(0, 0), (.011, 0), (.009, .004), (0, .005)], (x * .08 + .01 * math.sin(s * z), 0, z * 1.12), i, 6) for x in sides for z in sides]; F.make(name, q, at, 256, [box((.28, .05, 2.4), (0, -.025, 0), name, 0)], ground=False)
    m, i = timber('sleeper', 'x', ((.085, .062, .045), (.33, .255, .18))), iron('chair', 1.3); q = [box((1.66, .14, .20), (0, .07, 0), m, .014, seg=2)] + [o for s in sides for o in (box((.20, .014, .15), (s * G, .146, 0), i, .004), *(box((.035, .045, .03), (s * G + a * .055, .165, a * .04), i, .006) for a in sides))]; F.make('sleeper', q, (1536, 768), 256, [box((1.66, .14, .20), (0, .07, 0), 'sleeper', 0)])
    for name, at, rust in (('tin_a', (1024, 768), .85), ('tin_b', (1280, 768), 1.9)):   # a corrugated sheet .95 wide, 2.4 high, foot at 0, its face to +z, seen from both sides
        k = alloy(name, rust, .5, .55); n = 26; amp = .010; q = []
        for back in (1, -1):
            vs = [P(-.475 + .95 * i / n, y, (amp if i % 2 else -amp) - (.002 if back < 0 else 0)) for y in (0, .8, 1.6, 2.4) for i in range(n + 1)]; fs = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i)[::back] for j in range(3) for i in range(n)]; o = hk.mesh(vs, fs, k); hk.uv_box(o); q.append(o)
        q += [turned([(0, 0), (.016, 0), (.010, .006), (0, .008)], (-.475 + .95 * i / n, y, amp), k, 6, 'z') for y in (.10, 1.22, 2.30) for i in (1, 9, 17, 25)]; F.make(name, q, at, 256, [box((.95, 2.4, .02), (0, 1.2, 0), name, 0)], ground=False, angle=80)


# ---- names: the bin's board and the dock's, 5.4 by 1; the graveyard's cross, board and stone ----
def names():
    for name, text, at, s in (('patience', 'PATIENCE', (512, 1536), .62), ('dock', 'PATIENCE DOCK', (1024, 1024), .44)):
        im = words(name, [(text, 0, -s / 2, s)], 5.4, 1.0, 2048); m = timber(name, 'x', painted=.0, tones=((.30, .245, .18), (.60, .52, .40)), marks=lambda k: [(k.do('MINIMUM', k.mul(stamp(k, im, (0, .5), (5.4, 1.0)), 1.9), 1.35), (.030, .018, .012))]); i = iron(name + '_i', 1.0); q = [box((5.4 + .03 * math.sin(j * 5), .195, .035), (.02 * math.sin(j * 3), .1 + j * .2, 0), m, .006) for j in range(5)] + [box((.06, 1.0, .02), (x, .5, -.03), i, .004) for x in (-2.4, 0, 2.4)]; F.make(name, q, at, 512, [box((5.4, 1.0, .04), (0, .5, 0), name, 0)], ground=False, tight=.002)
    m = timber('cross', 'y'); mx = timber('crossarm', 'x'); q = [box((.13, 1.45, .055), (0, .375, 0), m, .010), box((.64, .125, .045), (.01, .72, .045), mx, .010, R(2, 'Y')), *(turned([(0, 0), (.010, 0), (0, .006)], (a * .02, .72 + a * .03, .068), 'crossarm', 5, 'z') for a in sides)]; F.make('cross', q, (1536, 1024), 256, 24)
    t = words('rip', [('IN MEMORY', 0, .24, .055), ('A GOOD MAN', 0, .13, .05), ('AND HIS MULE', 0, .05, .05), ('1911', 0, -.08, .07)], .44, .8, 512); m = timber('marker', 'y', painted=.0, tones=((.28, .23, .17), (.56, .48, .37)), marks=lambda k: [(stamp(k, t, (0, .62), (.44, .8)), INK)]); q = [plate([(-.24, -.35), (.24, -.35), (.24, .86), *[(.24 * math.cos(a), .86 + .17 * math.sin(a)) for a in (.5, 1.0, 1.57, 2.14, 2.64)], (-.24, .86)], .045, m, .008, axis='z')]; F.make('marker', q, (1792, 1024), 256, 24)
    k = Look('stone'); mid, fine = k.noise(5, 6), k.noise(45, 4); c = k.mix((.26, .19, .135), (.50, .39, .28), mid); c = k.mix(c, (.16, .13, .10), k.mul(k.step(.62, .7, k.noise(8, 5)), .7)); k.out(k.shade(c, k.add(.35, k.mul(k.open(.1), .65))), .93, 0.0, k.add(k.mul(mid, .02), k.mul(fine, .004)), .015)
    q = [plate([(-.28, -.3), (.28, -.3), (.27, .42), *[(.27 * math.cos(a), .42 + .25 * math.sin(a)) for a in (.5, 1.0, 1.57, 2.14, 2.64)], (-.27, .42)], .15, 'stone', .025, 2, axis='z'), box((.72, .22, .34), (0, -.03, 0), 'stone', .04, seg=2)]; F.make('stone', q, (1536, 1280), 256, 30)
    r = hk.box((.34, .28, .22), .085, 'stone', T((0, 0, .06)), 2); F.make('pebble', [r], (1792, 1280), 128, 12)


# ---- the car park at the top of the mountain road: rough stones for its wall, the log before a car's wheels, a glass on a post for a coin, a board that names what one sees ----
def lookout():
    k = Look('rubble'); one = k.part(); mid, fine = k.noise(3.5, 6), k.noise(38, 5); z = k.xyz()[2]; c = k.mix((.21, .115, .065), (.52, .345, .215), k.add(k.mul(mid, .75), k.mul(one, .3))); c = k.mix(c, k.shade(c, .6), k.step(.5, .62, k.do('SINE', k.add(k.mul(z, 70), k.mul(mid, 9))))); c = k.mix(c, (.12, .085, .06), k.mul(k.step(.62, .70, k.noise(7, 5)), .6)); c = k.mix(c, k.shade(c, 1.35), k.mul(k.edge(.03), .5)); k.out(k.shade(c, k.add(.32, k.mul(k.open(.15), .68))), .94, 0.0, k.add(k.mul(mid, .03), k.mul(fine, .006)), .02)
    for name, at, s in (('block_a', (1024, 1536), 1.0), ('block_b', (1280, 1536), 3.0), ('block_c', (1536, 1536), 5.2)):   # 1 long, .3 high, .5 deep, its foot at 0
        o = hk.box((1.0, .5, .3), .035, 'rubble', T((0, 0, .15)), 2, 4)
        for v in o.data.vertices: x, y, z = v.co; v.co = (x * (1 + .07 * math.sin(z * 17 + s * 3 + y * 5)) + .02 * math.sin(y * 21 + s), y * (1 + .13 * math.sin(x * 6.1 + s * 2 + z * 9)) + .015 * math.sin(x * 23 + s), z * (1 + .10 * math.sin(x * 4.7 + s)) + .012 * math.sin(x * 19 + y * 13 + s))
        hk.uv_box(o); F.make(name, [o], at, 256, [box((1.0, .3, .5), (0, .15, 0), 'rubble', 0)], angle=35)
    m, e = timber('log', 'x', ((.10, .072, .05), (.40, .31, .215))), black('strap', .3, rust=1.2); o = turned([(0, -1.25), (.095, -1.25), (.105, -1.22), (.100, -.4), (.108, .3), (.098, 1.22), (.09, 1.25), (0, 1.25)], (0, .095, 0), m, 12, 'x'); q = [o] + [rod(.014, .30, (x, .09, 0), e, 6, 'y') for x in (-.95, .95)]; F.make('log', q, (1792, 1536), 256, [rod(.10, 2.5, (0, .095, 0), 'log', 6, 'x')])
    p, d, g = coat('viewer', .5, (.105, .20, .215), .42, .4), black('viewer_d', .2, rust=.5), glass('viewer_g', (.03, .04, .05)); st = chrome('viewer_c', .2); t = words('coin', [('25', 0, 0, .05), ('TURN TO CLEAR', 0, -.035, .014)], .16, .14, 256)
    q = [turned([(0, 0), (.20, 0), (.20, .02), (.10, .05), (.055, .10), (.05, 1.05), (.075, 1.09), (.075, 1.15), (0, 1.16)], (0, 0, 0), p, 18), box((.10, .16, .10), (0, 1.22, 0), p, .015), box((.27, .24, .34), (0, 1.42, 0), p, .06, seg=4), box((.17, .15, .012), (0, 1.40, -.168), coat('coinplate', .1, (.55, .52, .45), .4, .01, marks=lambda k: [(stamp(k, t, (0, 1.40), (.16, .14)), INK)]), .004)]
    for s in sides: q += [turned([(.052, 0), (.066, .02), (.070, .10), (.060, .10), (.055, .03)], (s * .068, 1.44, .16), p, 14, 'z'), turned([(.058, .06), (0, .065)], (s * .068, 1.44, .16), g, 14, 'z'), turned([(.030, 0), (.036, .05), (.024, .05), (.0, .035)], (s * .035, 1.50, -.17), d, 12, 'z', R(180, 'X')), rod(.028, .05, (s * .155, 1.42, 0), st, 10, 'x')]
    F.make('viewer', q, (1024, 1792), 256, 90)
    im = words('view', [('THE LONG VALLEY', 0, .235, .055), (-.60, .205, .60, .211), *((x, -.16, x + w, h) for x, w, h in ((-.60, .16, .02), (-.44, .10, -.05), (-.34, .20, .09), (-.14, .08, -.02), (-.06, .12, .06), (.06, .16, -.06), (.22, .10, .12), (.32, .15, .01), (.47, .13, -.04))), ('THE HUB', -.05, -.215, .032), ('THE DAM', -.45, -.215, .032), ('MOONRISE', .40, -.215, .032)], 1.3, .62, 1024)
    face = coat('viewboard', .35, (.60, .53, .40), .5, .01, .3, marks=lambda k: [(stamp(k, im, (0, .0), (1.3, .62)), (.16, .075, .04))]); leg = timber('viewleg', 'y')
    b = [box((1.36, .68, .03), (0, 0, 0), timber('viewback', 'x'), .006), box((1.3, .62, .012), (0, 0, .020), face, .003)]; F.make('viewboard', b, (1280, 1792), 256, [box((1.36, .68, .04), (0, 0, 0), 'viewboard', 0)], ground=False, room=dict(viewback=.4))


for n, job in dict(lookout=lookout, engine=engine, wagon=wagon, van=van, small=small, stuff=stuff, names=names).items():
    if not ONLY or n in ONLY: job()
F.write()

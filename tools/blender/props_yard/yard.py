# tools/blender/props_yard/yard.py: THE BREAKERS' CRANE AND ITS GATE, near and far, on one sheet of pictures. app/home/world/areas/breakers/index.js stands them.
#   node tools/hub-assets.cjs props_yard        writes yard.glb, yard_c.dds, yard_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye)
# Said in the world's own way: x to the right, y up, z the way it faces; P() turns that into Blender's. A node for each paint, all of the crane's on one origin: the middle of its tracks.
#   track (one of the two) . crane (house, cab, weights) . boom . rigging (gantry, ropes, winch) . magnet (its face at 0) . gate . footing . pole . saddle (what lies on it, turned with it) . gate_leaf (hung at x 0) . sign . letters
# What is long and thin (the boom's bars, ropes, rails) is not baked piece by piece: bars() is eight strips of the sheet, two metres of bar each, and bar() lays any of them along any path.
import math, os, sys, traceback
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from mathutils import Matrix, Vector
import hubkit as hk
from hubkit import Look

out = hk.args()[0]
hk.reset(); sheet = hk.Sheet(2048); nodes = []
T, R = Matrix.Translation, lambda deg, axis: Matrix.Rotation(math.radians(deg), 4, axis)
P = lambda x, y, z: Vector((x, -z, y))
sides = (-1, 1)

# ---- what it is made of ----
RUST = ((.070, .026, .013), (.235, .085, .031)); EARTH = (.30, .185, .115)


def steel(name, rust=.5, paint=1.0, base=(.10, .092, .085), rough=.55, earth=.6, foot=1.0, stripes=False, oil=0.0, bare=0.0, shine=False):
    """Plate that has stood in the sun for thirty years: chalk above, rust from every edge and corner and in runs below them, earth where it is low. paint 0: the sheet's own colours."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(1.3, 6), k.noise(6, 6), k.noise(70, 4); op, near, ed = k.open(.4), k.open(.09), k.edge(.012)
    up = k.step(.35, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); runs = k.step(.50, .74, k.noise(1, 4, k.at((10, 10, .5))))
    much = k.add(k.mul(big, .42), k.mul(mid, .46), k.mul(ed, .13), k.mul(k.less(near), .23), k.mul(runs, .09), k.mul(up, .025), k.mul(k.step(foot, 0, z), .05)); line = .69 - .13 * rust
    red = k.step(line, line + .035, much); halo = k.step(line - .06, line, much); r = k.mix(RUST[0], RUST[1], k.step(.32, .7, k.add(k.mul(mid, .5), k.mul(fine, .5))))
    if paint: g = k.add(.37, k.mul(mid, .12), k.mul(big, .10), k.mul(up, .13), k.mul(k.step(.70, .75, k.noise(1, 3, k.at((40, 40, 7)))), .09)); c = k.grey(k.mul(g, k.less(k.mul(runs, .26))))
    else: c = k.mix(tuple(v * .65 for v in base), tuple(v * 1.3 for v in base), mid); c = k.mix(c, tuple(min(1, v * 2.1) for v in base), k.mul(ed, .55 if shine else .25))
    if stripes: c = k.mix(k.mix((.33, .29, .22), (.27, .045, .022), k.step(-.03, .03, k.do('SINE', k.mul(k.add(x, z), 7.5)))), c, k.do('MAXIMUM', k.step(.49, .57, k.add(k.mul(mid, .55), k.mul(big, .3), k.mul(k.noise(30, 4), .15))), k.step(3.98, 3.94, y)))
    c = k.mix(c, (.20, .10, .055), k.mul(halo, .45)); c = k.mix(c, r, red)
    if oil: c = k.mix(c, (.012, .009, .007), k.mul(k.step(.92, .45, k.add(near, k.mul(k.add(mid, -.5), .8))), oil))
    dust = k.mul(k.add(k.mul(k.step(foot, 0, z), .55), k.mul(up, .30)), k.step(.35, .65, big), earth); c = k.mix(c, EARTH, dust)
    return k.out(k.shade(c, k.add(.22, k.mul(op, .33), k.mul(near, .45))), k.add(rough, k.mul(red, .88 - rough), k.mul(dust, .1)), k.mul(k.less(red), k.less(k.mul(halo, .5)), k.less(dust), paint) if paint else 0.0,
        k.add(k.mul(red, k.add(-.0006, k.mul(fine, .0014))), k.mul(k.noise(2.2, 2), .012)), .008, k.mul(k.less(red), k.less(dust), bare) if bare else 0.0).name


# ---- parts ----
def box(size, at, mat, r=.012, turn=None, seg=1): return hk.box((size[0], size[2], size[1]), r, mat, T(P(*at)) @ (turn or Matrix()), seg)
def disc(prof, at, mat, n=16, axis='x'):   # turned round an axis of the world: prof (radius, along)
    return hk.lathe(prof, n, mat, T(P(*at)) @ {'x': R(90, 'Y'), 'y': Matrix(), 'z': R(90, 'X')}[axis])
def plate(pts, thick, mat, r=.006):
    """A flat cut plate: its outline (world points in one plane), as thick as said, half to each side."""
    q = [P(*p) for p in pts]; n = (q[1] - q[0]).cross(q[2] - q[0]).normalized() * thick / 2; m = len(q); vs = [p + n for p in q] + [p - n for p in q]
    ob = hk.mesh(vs, [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(i, m + i, m + (i + 1) % m, (i + 1) % m) for i in range(m)], mat); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); hk.uv_box(ob)
    return hk.bevel(ob, r, 1) if r else ob
def copy(ob, m): c = ob.copy(); c.data = ob.data.copy(); bpy.context.scene.collection.objects.link(c); c.data.transform(m); return c
def whole(name, parts, angle=40): return hk.shade(hk.join(name, parts), angle)


STRIPS, BARS = 8, ((0, 1280), 512); PAINTED, RUSTY, DARK, ROPE = (0, 1, 2), (3, 4), 5, 6


def bars():
    """Eight bars of two metres, a strip of the sheet each: three painted, two rusted through, one black with grease, a rope, a chain's iron."""
    looks = [steel('bar_a', 1.45, foot=.01), steel('bar_b', 1.7, foot=.01), steel('bar_c', 1.25, foot=.01), steel('bar_d', 1.5, 0, (.075, .042, .029), foot=.01), steel('bar_e', 1.2, 0, (.055, .036, .028), foot=.01), steel('bar_f', .5, 0, (.035, .031, .028), earth=.2, foot=.01, oil=.5)]
    k = Look('rope'); u = k.node('SeparateXYZ', [k.node('UVMap', uv_map='UVMap')]); v = u.node.outputs[1]; lay = k.do('SINE', k.mul(k.add(k.mul(v, 34.0), k.mul(u, 8.0)), math.tau)); looks.append(k.out(k.mix((.016, .012, .010), (.085, .062, .047), k.step(-.8, .9, k.add(lay, k.mul(k.noise(9), .6)))), .62, 0.0, k.mul(lay, .002)).name)
    looks.append(steel('link', .9, 0, (.06, .055, .05), foot=.01, shine=True)); parts = []
    for i, m in enumerate(looks):
        ob = hk.tube([(i * 1.0, 0, h / 4) for h in range(9)], .06, 8, m, cap=False); uv = ob.data.uv_layers['UVMap'].data
        for f in ob.data.polygons:
            s, c = divmod(f.index, 8)
            for li, (a, b) in zip(f.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv[li].uv = ((i + (c + a) / 8) / STRIPS, (s + b) / 8)
        parts.append(ob)
    ob = whole('bars', parts, 60); sheet.bake(ob, *BARS, ground=False, laid=True); bpy.data.objects.remove(ob)


def bar(path, r, strip, n=6, step=2.0, cap=True):
    """A round bar through world points, wearing a strip of the sheet: made after the bakes, joined to what is baked."""
    fine = [Vector(P(*path[0]))]
    for p in path[1:]:
        q, p = fine[-1].copy(), Vector(P(*p)); m = max(1, math.ceil((p - q).length / step - 1e-6)); fine += [q.lerp(p, i / m) for i in range(1, m + 1)]
    ob = hk.tube(fine, r, n, 'sheet', cap=cap); uv = ob.data.uv_layers['UVMap'].data; (bx, by), px = BARS; along = [0.0]
    for a, b in zip(fine, fine[1:]): along.append(along[-1] + (b - a).length / 2.0)
    fold = lambda t: abs((t + 1) % 2 - 1) * .98 + .01; put = lambda u, v: ((bx + (strip + .06 + .88 * u) * px / STRIPS) / 2048, 1 - (by + (1 - v) * px) / 2048)
    for f in ob.data.polygons:
        s, c = divmod(f.index, n)
        if s >= len(fine) - 1:
            for li in f.loop_indices: uv[li].uv = put(.5, .5)
            continue
        a, b = along[s], along[s + 1]; lo = math.floor(a + 1e-6); a, b = fold(a), fold(b) if b - lo <= 1 + 1e-6 else fold(lo + 1)
        for li, (i, j) in zip(f.loop_indices, ((0, a), (1, a), (1, b), (0, b))): uv[li].uv = put((c + i) / n, j)
    return ob


def keep(near, far, angle=40):
    """Both go into the file; the far one's colours do not matter, it wears plain paint."""
    far = hk.join(near.name + '_far', far) if isinstance(far, list) else far; hk.plain_uv(far, near); hk.shade(far, 30); far.name = far.data.name = near.name + '_far'
    hk.shade(near, angle); nodes.extend([near, far])


# ---- the tracks: one of the two, its middle on the origin. The shoes are one shoe ----
def track():
    m, d = steel('shoe', .9, 0, (.095, .085, .075), .5, 1.0, .5, shine=True, bare=.25), steel('frame', .8, 0, (.05, .046, .042), .7, 1.0, 1.1, oil=.7); L, H, r = 2.12, .52, .43
    shoe = whole('shoe', [box((.74, .05, .235), (0, 0, 0), m, .008), box((.72, .045, .03), (0, .04, .085), m, .006), box((.72, .03, .025), (0, .035, -.07), m, .005), box((.10, .06, .20), (-.13, -.05, 0), m, .01), box((.10, .06, .20), (.13, -.05, 0), m, .01)], 40); sheet.bake(shoe, (512, 1280), 256, ground=False)
    parts = [box((.30, .34, 3.7), (0, H, 0), d, .02), box((.46, .10, 3.5), (0, .72, 0), d, .02), box((.50, .06, 3.3), (0, .33, 0), d, .01)]
    for s in sides:
        parts += [disc([(0, -.24), (.30, -.24), (.38, -.20), (.38, -.11), (.31, -.09), (.31, .09), (.38, .11), (.38, .20), (.30, .24), (0, .24)], (0, H, s * L), d, 18), disc([(0, -.30), (.11, -.30), (.13, -.27), (.13, .27), (.11, .30), (0, .30)], (0, H, s * L), d, 10), box((.40, .22, .30), (0, H, s * 1.72), d, .02)]
        for k in range(9): a = k * math.tau / 9; parts.append(box((.40, .10, .06), (0, H + .335 * math.sin(a), s * L + .335 * math.cos(a)), d, .01, R(math.degrees(a), 'X')))
    for i in range(7): parts.append(disc([(0, -.28), (.10, -.28), (.17, -.24), (.17, -.14), (.12, -.12), (.12, .12), (.17, .14), (.17, .24), (.10, .28), (0, .28)], (0, .245, -1.56 + i * .52), d, 12))
    for z in (-.9, 0, .9): parts.append(disc([(0, -.2), (.09, -.2), (.09, .2), (0, .2)], (0, .87, z), d, 10))
    body = whole('track', parts, 40); path = []; straight, turn = 2 * L, math.pi * r; round_ = 2 * (straight + turn); n = 42   # where the shoes ride: along the ground, up over the wheel, back along the top with a little sag
    for i in range(n):
        s = i * round_ / n
        if s < straight: p, a = (0, H - r, -L + s), 180
        elif s < straight + turn: t = (s - straight) / r; p, a = (0, H - r * math.cos(t), L + r * math.sin(t)), 180 - math.degrees(t)
        elif s < 2 * straight + turn: z = L - (s - straight - turn); p, a = (0, H + r - .035 * math.sin(math.pi * (z + L) / straight) * abs(math.sin(z * 3.5)), z), 0
        else: t = (s - 2 * straight - turn) / r; p, a = (0, H + r * math.cos(t), -L - r * math.sin(t)), -math.degrees(t)
        path.append(T(P(*p)) @ R(a, 'X'))
    shoes = [copy(shoe, m4) for m4 in path]; sheet.bake(body, (768, 1280), 512, near=tuple(shoes)); track = hk.join('track', [body, *shoes]); bpy.data.objects.remove(shoe)
    keep(track, [plate([(-.0, .02, -2.1), (0, .02, 2.1), (0, .5, 2.58), (0, 1.0, 2.15), (0, 1.0, -2.15), (0, .5, -2.58)], .74, 'sheet', 0)])


# ---- the house on them: deck, engine house with its doors, the winch bay open to the front, the weights behind, the cab ----
def crane():
    p, d, w, i = steel('house', 1.45, foot=1.9), steel('deck', .9, 0, (.055, .05, .046), .7, .8, 1.5, oil=.4), steel('weight', .55, 0, (.12, .108, .095), .75, .5, 1.0, stripes=True), steel('inside', .8, 0, (.05, .047, .043), .75, .6, 1.0, oil=.6); parts, glass = [], []
    parts += [box((1.9, .42, 2.3), (0, .72, 0), d, .03), box((3.0, .30, .5), (0, .70, .85), d, .03), box((3.0, .30, .5), (0, .70, -.85), d, .03), disc([(0, .0), (1.06, .0), (1.06, .10), (.98, .11), (.98, .20), (1.04, .21), (1.04, .30), (0, .30)], (0, .92, 0), d, 28, 'y'), box((2.96, .24, 5.3), (0, 1.33, -.95), d, .02), box((.10, .32, 5.5), (-1.46, 1.33, -.95), d, .015), box((.10, .32, 5.5), (1.46, 1.33, -.95), d, .015)]
    # the walls stand on the deck: three of them, a roof with a round edge, and nothing in front but the winch
    parts += [box((.05, 1.75, 3.5), (-1.42, 2.33, -1.5), p, .008), box((.05, 1.75, 3.5), (.52, 2.33, -1.5), p, .008), box((1.98, 1.75, .05), (-.45, 2.33, -3.22), p, .008), box((2.06, .16, 3.62), (-.45, 3.27, -1.5), p, .06, seg=3), box((1.9, .03, 3.4), (-.45, 1.47, -1.5), i, .004), box((1.86, 1.7, .04), (-.45, 2.32, -1.15), i, .004), box((1.98, .30, .05), (-.45, 3.06, .24), p, .01)]
    for s, x in ((-1, -1.452), (1, .552)):
        for n, z in enumerate((-2.65, -1.55, -.45)):
            parts += [box((.022, 1.48, 1.0), (x, 2.30, z), p, .006), *(box((.03, .07, .05), (x + s * .012, y, z - .47), p, .006) for y in (1.80, 2.80)), box((.035, .13, .03), (x + s * .02, 2.32, z + .43), d, .006)]
            if n != 1 or s > 0: parts += [box((.03, .012, .70), (x + s * .018, 1.95 + q * .085, z), p, .003, R(s * 32, 'Y')) for q in range(9)]
    parts += [box((2.0, .05, .05), (-.45, 1.52, .27), d, .006), *(box((.06, 1.72, .06), (xx, 2.33, .24), p, .008) for xx in (-1.41, .50))]
    # the winch in its bay
    for z, r, wide in ((-.25, .34, .62), (-.78, .28, .62)): parts += [disc([(0, -wide - .1), (r + .16, -wide - .1), (r + .16, -wide - .06), (r, -wide - .05), *[(r - (.018 if q % 2 else 0), -wide + q * wide / 7) for q in range(1, 14)], (r, wide + .05), (r + .16, wide + .06), (r + .16, wide + .1), (0, wide + .1)], (-.45, 2.02 if z > -.5 else 2.55, z), i, 18), *(box((.07, 1.1, .4), (-.45 + s * (wide + .17), 1.98, z), i, .01) for s in sides)]
    # the weights: slabs of iron hung behind, one on the other
    for n, (y, h, deep) in enumerate(((1.42, .50, .78), (1.95, .50, .84), (2.48, .50, .78))): parts.append(box((3.06 - .05 * (n == 2), h, deep), (.01 * (n - 1), y + .02, -3.68), w, .045, seg=2)); parts += [disc([(0, -.03), (.05, -.03), (.05, .03), (0, .03)], (xx, y, -3.69 - deep / 2), d, 8, 'z') for xx in (-1.2, 1.2)]
    # the exhaust with its flap, a tank, the step and its rail
    parts += [disc([(0, 0), (.13, 0), (.15, .05), (.15, .55), (.13, .6), (.065, .62), (.06, 1.0), (.05, 1.0), (.05, .9), (0, .9)], (-.95, 3.34, -2.3), d, 14, 'y'), box((.13, .012, .13), (-.95, 4.38, -2.34), d, .003, R(-38, 'X')), disc([(0, -.45), (.20, -.45), (.24, -.41), (.24, .41), (.20, .45), (0, .45)], (.98, 1.75, -1.1), d, 14, 'z'), box((.42, .035, 3.5), (-1.72, 1.36, -1.5), d, .005), box((.36, .03, .8), (1.74, 1.36, .7), d, .005)]
    # the cab: panels to the elbow, posts, a roof that stands out over the glass, a seat and two levers
    x0, x1, z0, z1 = .56, 1.50, -.10, 1.60; mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
    parts += [box((x1 - x0, .85, .05), (mx, 1.90, z1), p, .008), box((.05, .85, z1 - z0), (x1, 1.90, mz), p, .008), box((.05, .85, z1 - z0), (x0, 1.90, mz), p, .008), box((x1 - x0, 1.8, .05), (mx, 2.38, z0), p, .008), box((x1 - x0 + .16, .09, z1 - z0 + .22), (mx, 3.36, mz + .04), p, .035, seg=2), box((x1 - x0, .04, z1 - z0), (mx, 1.49, mz), i, .004), box((x1 - x0 + .1, .02, .22), (mx, 3.24, z1 + .13), p, .004, R(-16, 'X'))]
    parts += [box((.055, 1.05, .055), (x, 2.82, z), p, .008) for x in (x0, x1) for z in (z0, z1)] + [box((.045, 1.0, .045), (x1, 2.82, .72), p, .006), box((x1 - x0, .045, .045), (mx, 2.34, z1), p, .006)] + [box((.025, 1.55, .72), (x1 + .03, 2.32, .32), p, .008), box((.03, .03, .14), (x1 + .06, 2.2, .60), d, .006), box((.48, .10, .46), (mx, 1.98, .45), i, .03), box((.48, .55, .10), (mx, 2.28, .24), i, .03, R(8, 'X')), box((.3, .45, .3), (mx, 1.72, .45), i, .01)] + [box((.025, .55, .025), (mx + q, 2.0, 1.05), d, .004, R(6 * k, 'X')) for k, q in ((1, -.22), (-1, .2), (2, .3))]
    body = whole('crane', parts, 40); sheet.bake(body, (0, 0), 1280)
    for size, at in (((x1 - x0 - .05, .88, .012), (mx, 2.83, z1)), ((.012, .88, .80), (x1, 2.83, 1.16)), ((.012, .88, z1 - z0 - .06), (x0, 2.83, mz))): glass.append(box(size, at, 'glasspane', 0))   # the pane of the door is gone
    rail = [bar([(-1.9, 1.36, z), (-1.9, 2.36, z)], .02, 1, 6) for z in (-3.2, -2.05, -.9, .2)] + [bar([(-1.9, y, -3.2), (-1.9, y, .2)], .018, 2, 6) for y in (2.36, 1.88)] + [bar([(1.68, 1.95, .02), (1.62, 2.05, .02), (1.62, 2.85, .02), (1.58, 2.95, .02)], .014, 0, 5)]
    rungs = [bar([(x, .42, z), (x, 1.36, z)], .016, 4, 5) for x in (1.90,) for z in (.45, .85)] + [bar([(1.90, y, .45), (1.90, y, .85)], .014, 4, 5) for y in (.5, .8, 1.1)]
    ob = hk.join('crane', [body, *rail, *rungs, *glass])
    far = [box((2.0, 1.9, 3.6), (-.45, 2.40, -1.5), 'sheet', 0), box((1.0, 1.95, 1.7), (1.03, 2.42, .75), 'sheet', 0), box((3.0, .3, 5.4), (0, 1.33, -.95), 'sheet', 0), box((3.0, 1.56, .8), (0, 1.97, -3.68), 'sheet', 0), box((1.9, .6, 2.3), (0, .8, 0), 'sheet', 0)]; keep(ob, far)


# ---- the boom: four chords that draw together at both ends, laced; three lengths pinned to each other, plated foot and head ----
HEAD, FOOT = (0, 19.0, 17.088), (0, 1.7, .9)   # the head is over the hook: areas/breakers/index.js says how far that is


def on(t, a, b): s = .62 * min(1, .35 + 6 * t, .3 + 3.2 * (1 - t)); return (a * s, FOOT[1] + (HEAD[1] - FOOT[1]) * t + b * s * .6, FOOT[2] + (HEAD[2] - FOOT[2]) * t - b * s * .75)


def boom():
    p, d = steel('headplate', 1.5, foot=.01), steel('sheave', .7, 0, (.07, .062, .055), .5, .1, .01, oil=.8, shine=True); four = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; parts = []
    lean = math.degrees(math.atan2(HEAD[1] - FOOT[1], HEAD[2] - FOOT[2])); up = lambda t, a, b, off=0.0: (a, *[v + off * w for v, w in zip(on(t, 0, b)[1:], (.6247, -.7809))])
    for s in sides: parts += [plate([up(.955, s * .30, -1.35), up(.972, s * .30, 1.35), up(1.012, s * .30, 1.35), up(1.020, s * .30, .2), up(1.012, s * .30, -1.5)], .03, p), plate([up(-.012, s * .30, -.5), up(-.012, s * .30, .6), up(.05, s * .36, 1.0), up(.05, s * .36, -1.0)], .035, p)]
    parts += [box((.62, .05, .40), on(.985, 0, 1.9), p, .008, R(lean, 'X')), disc([(0, -.36), (.055, -.36), (.055, .36), (0, .36)], HEAD, d, 10), disc([(0, -.42), (.08, -.42), (.08, .42), (0, .42)], FOOT, d, 10)]
    for x in (-.16, 0, .16): parts.append(disc([(0, -.05), (.34, -.05), (.42, -.06), (.42, -.045), (.375, -.01), (.375, .01), (.42, .045), (.42, .06), (.34, .05), (0, .05)], (x, HEAD[1], HEAD[2]), d, 20))
    # where two lengths meet: an ear and a pin on each chord
    joints = (.30, .64)
    for t in joints:
        for a, b in four: q = on(t, a, b); parts += [box((.20, .20, .30), q, p, .02, R(lean, 'X')), disc([(0, -.15), (.03, -.15), (.03, .15), (0, .15)], q, d, 7)]
    parts += [disc([(.0, .34), (.10, .34), (.14, .30), (.42, .02), (.42, 0), (.38, 0), (.09, .27), (0, .27)][::-1], (0, HEAD[1] - 1.28, HEAD[2] - .55), p, 16, 'y'), box((.07, .75, .07), (0, HEAD[1] - .72, HEAD[2] - .55), p, .008)]   # the lamp's hood
    ob = whole('boom', parts, 40); sheet.bake(ob, (1280, 1536), 512, ground=False); N = 17; stops = [i / N for i in range(N + 1)]; run = []
    for i, (a, b) in enumerate(four): run.append(bar([on(t, a, b) for t in stops], .068, i % 3, 7))
    for i in range(N):
        for k in range(4): a, b = four[k], four[(k + 1) % 4]; a, b = (a, b) if (i + k) % 2 else (b, a); run.append(bar([on(stops[i], *a), on(stops[i + 1], *b)], .034, (i + k) % 3 if (i * 7 + k * 3) % 11 else 3, 5, cap=False))
    for t in (stops[1], .30 - .012, .30 + .012, .64 - .012, .64 + .012, stops[-2]): run += [bar([on(t, *four[k]), on(t, *four[(k + 1) % 4])], .04, k % 3, 5, cap=False) for k in range(4)]
    ob = hk.join('boom', [ob, *run]); keep(ob, [bar([on(0, a, 0), on(.5, a, 0), on(1, a, 0)], .16, 0, 4, 99) for a in sides])


# ---- what holds the boom up: the gantry behind, its sheaves, a fan of ropes to the spreader, two pendants from there to the head, two back stops ----
def rigging():
    g = steel('gantry', 1.4, 0, (.042, .034, .029), .65, .3, 1.8, oil=.35); top = (0, 6.6, -2.6); parts = []; tilt = lambda a, b: R(math.degrees(math.atan2(b[2] - a[2], b[1] - a[1])), 'X')
    def leg(a, b, size): L = math.dist(a, b); return box((size[0], L, size[1]), [(u + v) / 2 for u, v in zip(a, b)], g, .012, tilt(a, b))
    for s in sides: parts += [leg((s * .62, 1.5, -.35), (s * .62, 6.62, -2.55), (.14, .24)), leg((s * .62, 1.5, -3.35), (s * .62, 6.62, -2.70), (.12, .16)), box((.10, .30, .34), (s * .62, 1.62, -.40), g, .02)]
    for y, z in ((3.0, -1.0), (4.7, -1.73), (6.1, -2.33)): parts.append(box((1.24, .12, .10), (0, y, z), g, .01))
    parts += [box((1.5, .16, .30), (0, 6.70, -2.6), g, .02), disc([(0, -.74), (.06, -.74), (.06, .74), (0, .74)], (0, 6.92, -2.58), g, 10)]
    wheel = [(0, -.035), (.17, -.035), (.23, -.045), (.23, -.03), (.19, 0), (.23, .03), (.23, .045), (.17, .035), (0, .035)]; xs = [-.5 + .2 * q for q in range(6)]; parts += [disc(wheel, (x, 6.92, -2.58), g, 14) for x in xs] + [box((.05, .42, .40), (s * .68, 6.88, -2.58), g, .02) for s in sides]
    far, back = Vector(on(.97, 0, 1.2)), Vector((0, 6.98, -2.50)); way = (far - back).normalized(); mid = back + (far - back) * .42; parts += [box((1.36, .16, .26), mid, g, .02), *(disc(wheel, (x, mid.y - .03, mid.z - .10), g, 12) for x in xs)] + [plate([(s * .66, mid.y - .10, mid.z - .16), (s * .66, mid.y + .14, mid.z - .10), (s * .66, mid.y + .32, mid.z + .42), (s * .66, mid.y + .16, mid.z + .46)], .04, g) for s in sides]
    ob = whole('rigging', parts, 40); sheet.bake(ob, (512, 1536), 256, ground=False); run = []; ear = mid + way * .5
    for x in xs: run.append(bar([(x, back.y + .16, back.z), (x, mid.y + .04, mid.z - .2)], .013, ROPE, 4)); run.append(bar([(x + .03, back.y - .25, back.z + .1), (x + .03, mid.y - .24, mid.z - .02)], .013, ROPE, 4))
    for s in sides:
        e, h = (s * .66, ear.y, ear.z), (s * .30, far.y, far.z); m = [(u * .55 + v * .45) for u, v in zip(e, h)]; m[1] -= .12; run.append(bar([e, m, h], .021, ROPE, 5)); run.append(bar([[u + (v - u) * .492 for u, v in zip(e, h)], [u + (v - u) * .508 for u, v in zip(e, h)]], .05, 3, 6)); run.append(bar([(s * .45, 3.42, -.15), on(.20, s * .9, 1)], .045, 3, 7)); run.append(bar([(s * .45, 3.42, -.15), [u + (v - u) * .55 for u, v in zip((s * .45, 3.42, -.15), on(.20, s * .9, 1))]], .062, 4, 7))
    for x in (-.05, .06): run.append(bar([(-.45 + x * 3, 2.36, -.25), (x, HEAD[1] - .1, HEAD[2] - .42)], .014, ROPE, 4, 4.0))
    for s in (.32, .56): run.append(bar([(s, 1.7, -.22), (s, 6.5, -2.32)], .018, 4, 5))
    run += [bar([(.32, 1.95 + q * .36, -.22 - (.25 + q * .36) * .4375), (.56, 1.95 + q * .36, -.22 - (.25 + q * .36) * .4375)], .013, 4, 5) for q in range(13)]
    ob = hk.join('rigging', [ob, *run]); keep(ob, [bar([(s * .62, 1.5, z), (s * .3, 6.7, -2.6)], .09, 4, 4, 99) for s in sides for z in (-.35, -3.35)] + [bar([tuple(back), tuple(mid)], .06, ROPE, 3, 99), bar([tuple(mid), tuple(far)], .04, ROPE, 3, 99)])


# ---- the magnet: ribbed iron, three chains, the block above it and the cable that feeds it. Its face is at 0, the block's eye at 1.62 ----
def magnet():
    c, b = steel('iron', .7, 0, (.050, .046, .043), .6, .2, .01, shine=True, bare=.2), steel('block', 1.6, foot=.01)
    parts = [disc([(0, 0), (.30, 0), (.30, .03), (.72, .03), (.74, 0), (.86, 0), (.88, .03), (.88, .20), (.84, .25), (.62, .30), (.34, .33), (.30, .42), (0, .42)], (0, 0, 0), c, 30, 'y')]
    for q in range(12): a = q * math.tau / 12; parts.append(box((.05, .10, .46), (math.sin(a) * .58, .29, math.cos(a) * .58), c, .012, R(math.degrees(a), 'Z') @ R(-4, 'X')))
    for q in range(3): a = q * math.tau / 3 + .4; parts.append(plate([(math.sin(a) * r, y, math.cos(a) * r) for r, y in ((.56, .28), (.76, .26), (.74, .42), (.66, .47), (.60, .42))], .05, c, .01))
    parts += [plate([(s * .12, y, z) for z, y in ((-.16, 1.18), (.16, 1.18), (.25, 1.42), (.20, 1.74), (-.20, 1.74), (-.25, 1.42))], .035, b, .01) for s in sides] + [disc([(0, -.05), (.20, -.05), (.24, -.07), (.24, .07), (.20, .05), (0, .05)], (0, 1.55, 0), c, 16), disc([(0, -.16), (.045, -.16), (.045, .16), (0, .16)], (0, 1.55, 0), c, 8), disc([(0, -.15), (.035, -.15), (.035, .15), (0, .15)], (0, 1.27, 0), c, 8), box((.09, .16, .09), (0, 1.14, 0), c, .02)]
    ob = whole('magnet', parts, 40); sheet.bake(ob, (0, 1792), 256, ground=False); run = [bar([(.11 * math.sin(t), 1.0 + .10 * math.cos(t), .02) for t in [q * math.tau / 12 for q in range(13)]], .028, 7, 6, cap=False)]
    for q in range(3):
        a = q * math.tau / 3 + .4; e, h = Vector((math.sin(a) * .67, .40, math.cos(a) * .67)), Vector((math.sin(a) * .06, .94, math.cos(a) * .06)); d = (h - e); n = 9; d1 = d.normalized(); u = d1.cross(Vector((0, 1, 0))).normalized(); v = d1.cross(u)
        for i in range(n):   # a chain's link: long, and each across the last
            m, w = e + d * ((i + .5) / n), (u if i % 2 else v); run.append(bar([m + d1 * (.034 * math.cos(t) + .030 * (1 if math.cos(t) > 0 else -1)) + w * .036 * math.sin(t) for t in [j * math.tau / 8 + .39 for j in range(9)]], .012, 7, 4, cap=False))
    run.append(bar([(.30, .42, .05), (.42, .62, .10), (.40, 1.0, .12), (.22, 1.5, .10), (.16, 2.2, .06), (.15, 3.0, .03)], .02, DARK, 5))
    ob = hk.join('magnet', [ob, *run]); keep(ob, [disc([(0, 0), (.86, 0), (.86, .28), (0, .34)], (0, 0, 0), 'sheet', 10, 'y'), box((.3, .6, .5), (0, 1.45, 0), 'sheet', 0)])


# ---- the gate: two lengths of drill pipe in concrete, a braced head between two pipes, the name on it cut out of plate, and its two leaves ----
WIDE = 9.0; X = WIDE / 2 + .2


def gate():
    r = steel('pipe', 1.6, 0, (.050, .030, .022), .7, .3, .8); parts = []; run = []
    for s in sides:
        parts += [disc([(.165, -.9), (.165, 2.30), (.20, 2.32), (.20, 2.58), (.165, 2.60), (.165, 6.10), (.15, 6.12), (0, 6.12)], (s * X, 0, 0), r, 18, 'y'), box((.44, .025, .44), (s * X, 6.13, 0), r, .004)]
        parts += [plate([(s * (X - .16), 4.90, 0), (s * (X - .62), 4.90, 0), (s * (X - .16), 4.42, 0)], .02, r, .003), plate([(s * (X - .16), 6.14, 0), (s * (X - .5), 6.14, 0), (s * (X - .16), 5.80, 0)], .02, r, .003), *(box((.14, .10, .10), (s * (X - .20), y, -.06), r, .012) for y in (.55, 1.45)), disc([(0, .17), (.05, .17), (.07, .13), (.20, .01), (.20, 0), (.17, 0), (.05, .11), (0, .11)][::-1], (s * 2.2, 6.53, .84), r, 14, 'y')]
    parts += [disc([(0, -X - .66), (.075, -X - .66), (.075, X + .66), (0, X + .66)], (0, 6.215, 0), r, 10), disc([(0, -X - .5), (.085, -X - .5), (.085, X + .5), (0, X + .5)], (0, 4.90, 0), r, 10)]
    ob = whole('gate', parts, 40); hk.roughen(ob, .012, 1.4, lambda p: 1 if p.z > .3 else 0); sheet.bake(ob, (1280, 768), 768)
    xs = [-X, -3.2, -1.6, 0, 1.6, 3.2, X]; run += [bar([(x, 4.9, -.05), (x, 6.2, -.05)], .035, 3 + n % 2, 6) for n, x in enumerate(xs[1:-1])] + [bar([(a, 4.95 if n % 2 else 6.15, -.06), (b, 6.15 if n % 2 else 4.95, -.06)], .028, 4 - n % 2, 6) for n, (a, b) in enumerate(zip(xs, xs[1:]))]
    for s in sides:
        run += [bar([(s * X, 3.55, 0), (s * (X - 1.5), 4.88, 0)], .05, 3, 7)]
        run += [bar([(s * 2.2, 6.25, .02), (s * 2.2, 6.62, .10), (s * 2.2, 6.78, .42), (s * 2.2, 6.70, .82)], .017, 5, 6)]   # the two lamps that lean out over the name
    ob = hk.join('gate', [ob, *run]); keep(ob, [box((.32, 6.7, .32), (s * X, 2.8, 0), 'sheet', 0) for s in sides] + [box((2 * X + 1, .15, .15), (0, y, 0), 'sheet', 0) for y in (4.9, 6.2)])


def footing():
    """The concrete a post stands in, a node of its own: each lies on its own ground. And the pole the racer stands on, 5.3 m of the same pipe."""
    c = steel('footing', .15, 0, (.27, .225, .18), .92, 1.2, .3); ob = whole('footing', [disc([(.46, -.4), (.43, .05), (.38, .085), (.15, .10)], (0, 0, 0), c, 14, 'y')], 40); hk.roughen(ob, .03, .3, lambda p: 1 if p.length > .3 else 0); sheet.bake(ob, (1792, 1792), 256)
    keep(ob, [box((.8, .12, .8), (0, .0, 0), 'sheet', 0)])
    ob = hk.join('pole', [bar([(0, -.8, 0), (0, 1.2, 0), (0, 3.1, 0), (0, 5.33, 0)], .145, 3, 14), bar([(0, 2.0, 0), (0, 2.22, 0)], .175, 4, 14)]); keep(ob, [box((.28, 6.1, .28), (0, 2.3, 0), 'sheet', 0)])
    ob = hk.join('saddle', [bar([(0, .05, -.95), (0, .05, .95)], .06, 4, 8)] + [bar([(-.36, .13, z), (.36, .13, z)], .05, 3, 8) for z in (-.7, .7)] + [bar([(0, -.42, 0), (0, .05, z)], .035, 4, 6) for z in (-.6, .6)]); keep(ob, [box((.12, .12, 1.9), (0, .05, 0), 'sheet', 0)])


def leaf():
    """One leaf, hung at x 0 and shut toward +x: a frame of pipe, uprights between, a strut from its low corner, a chain."""
    L, H = 4.28, 1.85; drop = lambda x: .22 - .10 * x / L; q = lambda x, y: (x, drop(x) + y, 0); f = [bar([q(.1, 0), q(L, 0), q(L, H - .25), q(.1, H), q(.1, 0)], .038, 3, 8), bar([q(.1, .62), q(L, .58)], .026, 4, 6), bar([q(.12, .06), q(L - .05, H - .32)], .022, 3, 6)]
    f += [bar([q(.1 + i * (L - .1) / 15, 0), q(.1 + i * (L - .1) / 15, H - .25 * i / 15)], .013, 3 + i % 2, 5, cap=False) for i in range(1, 15) if i != 9] + [bar([(-.02, y, 0), (.12, y, 0)], .045, 4, 7) for y in (.55, 1.45)]
    f += [bar([(L + .03 + .012 * math.sin(i * 2.1), drop(L) + .95 - i * .055, .05), (L + .03 + .012 * math.sin(i * 2.1 + 2.1), drop(L) + .95 - (i + 1) * .055, .05)], .011, 7, 4) for i in range(11)]
    ob = hk.join('gate_leaf', f); keep(ob, [box((L, .08, .05), (L / 2, y, 0), 'sheet', 0) for y in (.2, .8, 1.9)])


def sign():
    """The board: four sheets on a frame of angle iron, riveted; and the name, burnt out of plate and stood off it on studs."""
    p, r = steel('board', 1.12, foot=.01, earth=.15), steel('angle', 1.1, 0, (.08, .06, .05), .7, .1, .01); parts = []; lp = steel('letter', 1.2, 0, (.024, .017, .014), .7, .1, .01)
    for i in range(4): x = -3 + 2 * i; b = hk.box((1.99, .012, 1.12), .002, p, T(P(x, 5.58, .070 + .004 * (i % 2))), cuts=5); hk.roughen(b, .022, .55, lambda q: 1); parts.append(b)
    parts += [box((8.06, .06, .035), (0, y, .026), r, .004) for y in (5.03, 6.13)] + [box((.05, 1.10, .035), (x, 5.58, .055), r, .004) for x in (-4.0, 4.0)] + [box((.07, 1.10, .012), (x, 5.58, .088), p, .003) for x in (-2, 0, 2)]
    parts += [disc([(.016, 0), (.012, .010), (0, .012)], (x, y, .092), r, 6, 'z') for x in (-3.93, -2.02, -1.98, -.02, .02, 1.98, 2.02, 3.93) for y in (5.08, 5.40, 5.74, 6.08)]
    GLYPH = {'B': [[(0, 0), (0, 6), (2.9, 6), (3.7, 5.2), (3.7, 4), (3, 3.2), (0, 3.2)], [(3, 3.2), (4, 2.3), (4, .9), (3.1, 0), (0, 0)]], 'R': [[(0, 0), (0, 6), (3.1, 6), (4, 5.1), (4, 3.7), (3.1, 2.8), (0, 2.8)], [(2, 2.8), (4.1, 0)]], 'E': [[(3.8, 0), (0, 0), (0, 6), (3.8, 6)], [(0, 3.1), (3.1, 3.1)]], 'A': [[(0, 0), (0, 4.6), (1.3, 6), (2.7, 6), (4, 4.6), (4, 0)], [(0, 2.3), (4, 2.3)]], 'K': [[(0, 0), (0, 6)], [(3.9, 6), (.2, 2.7)], [(1.5, 3.8), (4.1, 0)]], 'S': [[(4, 5), (3.1, 6), (.9, 6), (0, 5.1), (0, 4), (.9, 3.2), (3.1, 2.9), (4, 2.1), (4, .9), (3.1, 0), (.9, 0), (0, 1)]]}
    k = .74 / 6; word = 'BREAKERS'; step = 5.95 * k; x = -(len(word) * step - 1.95 * k) / 2; letters = []; t = .15
    for n, ch in enumerate(word):
        tip = R((.7, -.5, .3, 1.1, -.9, .4, -.3, 2.2)[n], 'Y')
        for j, l in enumerate(GLYPH[ch]):
            pts = [P(x + a * k, 5.2 + b * k, .135 + .0015 * j) for a, b in l]; mid = P(x + 2 * k, 5.58, .135); ends = [(pts[0] - pts[1]).normalized() * t * .35, (pts[-1] - pts[-2]).normalized() * t * .35]; pts[0] += ends[0]; pts[-1] += ends[1]
            letters.append(hk.sweep(pts, [(t / 2, -.012), (t / 2, .012), (-t / 2, .012), (-t / 2, -.012)], lp, up=P(0, 0, 1), matrix=T(mid) @ tip @ T(-mid)))
        x += step
    word = whole('letters', letters, 40); ob = whole('sign', parts, 40); sheet.bake(ob, (1280, 0), 768, near=(word,), ground=False); sheet.bake(word, (256, 1792), 256, near=(ob,), ground=False)
    keep(ob, [box((8.06, 1.14, .06), (0, 5.58, .06), 'sheet', 0)]); f = word.copy(); f.data = word.data.copy(); bpy.context.scene.collection.objects.link(f); keep(word, f)


only = os.environ.get('HUB_ONLY', '').split(); failed = []
bars()
for n, job in dict(track=track, crane=crane, boom=boom, rigging=rigging, magnet=magnet, gate=gate, footing=footing, leaf=leaf, sign=sign).items():
    if only and n not in only: continue
    try: job(); print('MADE', n, flush=True)
    except Exception: failed.append(f'{n}: {traceback.format_exc(limit=-3)}')   # the others are still tried, so one run says all that is wrong
if failed: sys.exit('not made: ' + '\n'.join(failed))
one, pane = hk.material('sheet'), hk.material('glasspane')
for o in nodes:
    names = [m.name for m in o.data.materials]; which = [int(names[f.material_index] == 'glasspane') for f in o.data.polygons]; o.data.materials.clear(); o.data.materials.append(one)
    if any(which): o.data.materials.append(pane)
    o.data.polygons.foreach_set('material_index', which)
sheet.write(os.path.join(out, 'yard'), os.environ.get('HUB_LOOK')); hk.export_glb(nodes, os.path.join(out, 'yard.glb'))

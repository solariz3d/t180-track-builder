# tools/blender/round/round.py: THE TWO BUILDINGS OUT BY THE RIVER ROADS, the hub's kin, near and far, and their two sheets of pictures. app/home/world/areas/round/index.js stands them.
#   node tools/hub-assets.cjs round        writes round.glb, terrace_c.dds, terrace_n.dds, vault_c.dds, vault_n.dds        (with HUB_LOOK=<folder> also the sheets as .png, for the eye)
#   terrace   one bay of ten degrees of a crescent, its middle on the origin, the bay toward -z in the file: three storeys behind flared pillars, each with a planted tray before it. Copies are turned round the origin
#   fin       the wall that ends the crescent on either side, standing in the plane x = 0      rim   thirty degrees of a pool's wall, 18 m from the origin      panel   a leaned table of solar glass, 5.6 x 2.2 m
#   vault     a barrel of concrete on two legs, open to +z, its back wall set in, with a round window
# Every face carries its place on the boards it was cast against in the layer 'Grain', metres: u across the boards, v along them.
import math, os, sys, traceback
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
from mathutils import Matrix, Vector
import hubkit as hk
from hubkit import Look

out = hk.args()[0]; hk.reset(); nodes = []; T = Matrix.Translation
R = lambda deg, axis: Matrix.Rotation(math.radians(deg), 4, axis)


# ---- what they are made of ----
def concrete(name, tone=1.0, boards=.16, lift=1.25, runs=.75, holes=True, warm=None):
    """Pale concrete with the marks of its boards: each a little proud of the next and of a tone of its own, a fin of paste between two, a joint at every pour, the ties' holes, what rain has brought down."""
    k = Look(name); g = k.node('SeparateXYZ', [k.node('UVMap', uv_map='Grain')]).node; u, v = g.outputs[0], g.outputs[1]; x, y, z = k.xyz()
    n = k.do('FLOOR', k.do('DIVIDE', u, boards)); pour = k.do('FLOOR', k.do('DIVIDE', v, lift)); one = k.node('TexWhiteNoise', {'W': k.add(n, k.mul(pour, 17.3))}, noise_dimensions='1D')
    seam = k.step(.010, .002, k.do('PINGPONG', u, boards / 2)); joint = k.step(.022, .008, k.do('PINGPONG', v, lift / 2))
    grain = k.noise(1, 5, k.node('CombineXYZ', [k.mul(u, 38.0), k.mul(v, 1.6), k.mul(one, 40.0)])); big, mid, fine = k.noise(.45, 5), k.noise(2.6, 6), k.noise(42, 4)
    tie = k.do('SQRT', k.add(k.do('POWER', k.do('PINGPONG', k.add(u, .4), .8), 2.0), k.do('POWER', k.do('PINGPONG', k.add(v, .31), lift / 2), 2.0))); hole = k.step(.026, .020, tie) if holes else 0.0
    pits = k.mul(k.step(.17, .10, k.cells(24)), k.step(.55, .72, k.noise(3.7, 3)))
    streak = k.mul(k.step(.52, .78, k.noise(1, 5, k.at((2.6, 2.6, .10)))), k.step(.30, .62, k.noise(.8, 3)), runs); op, ed = k.open(1.6), k.edge(.03)
    face = k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2); up = k.step(.55, .95, face); foot = k.step(.9, 0, k.add(z, k.mul(mid, -.5)))
    lo, hi = tuple(c * tone for c in (.265, .240, .205)), tuple(c * tone for c in (.500, .468, .410))
    c = k.mix(lo, hi, k.step(.18, .84, k.add(k.mul(big, .50), k.mul(mid, .28), k.mul(one, .10), k.mul(grain, .12))))
    if warm: c = k.mix(c, warm, k.mul(k.step(.40, .62, k.add(k.mul(mid, .6), k.mul(grain, .4))), .55))
    c = k.mix(c, (.105, .092, .078), k.mul(streak, k.less(up), .80)); c = k.mix(c, (.60, .58, .53), k.mul(k.step(.62, .74, k.noise(1.3, 6)), .30))
    c = k.mix(c, (.115, .100, .084), k.mul(joint, .42)); c = k.mix(c, (.15, .13, .11), k.mul(seam, .34)); c = k.mix(c, (.04, .035, .03), k.mul(k.add(hole, k.mul(pits, .7)), .9))
    c = k.mix(c, (.43, .29, .185), k.mul(up, k.step(.40, .75, mid), .16)); c = k.mix(c, (.42, .27, .165), k.mul(foot, .55)); c = k.mix(c, (.62, .59, .53), k.mul(ed, .35))
    height = k.add(k.mul(one, .0045), k.mul(grain, .0022), k.mul(seam, .0035), k.mul(joint, -.006), k.mul(hole, -.022), k.mul(pits, -.004), k.mul(fine, .0006))
    return k.out(k.shade(c, k.add(.24, k.mul(op, .76))), k.add(.80, k.mul(fine, .12)), 0.0, height, .02).name


def plain(name, c, rough, metal=0.0, dust=.25, reach=1.2):
    k = Look(name); mid = k.noise(3, 5); face = k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)
    b = k.mix(tuple(v * .75 for v in c), tuple(min(1, v * 1.2) for v in c), mid); b = k.mix(b, (.45, .31, .20), k.mul(k.step(.3, .75, mid), k.step(-.3, .9, face), dust))
    return k.out(k.shade(b, k.add(.25, k.mul(k.open(reach), .75))), k.add(rough, k.mul(k.step(.4, .8, mid), .12)), 0.0, None, .006, metal).name


def glazing(name, blinds=True):
    """Glass with a room behind it that one sees a little of: darker up where the ceiling is, a blind half down here and there."""
    k = Look(name); g = k.node('SeparateXYZ', [k.node('UVMap', uv_map='Grain')]).node; u, v = g.outputs[0], g.outputs[1]
    pane = k.node('TexWhiteNoise', {'W': k.do('FLOOR', k.do('DIVIDE', u, 1.3))}, noise_dimensions='1D'); blind = k.mul(k.step(.62, .64, pane), k.step(1.25, 1.27, v)) if blinds else 0.0; slat = k.step(.012, .02, k.do('PINGPONG', v, .035))
    c = k.mix((.012, .015, .016), (.055, .050, .042), k.step(1.9, .2, v)); c = k.mix(c, k.shade(k.grey(k.add(.13, k.mul(slat, .14))), 1.0), blind); c = k.mix(c, (.36, .25, .16), k.mul(k.step(.5, .85, k.noise(1.2, 6)), .10))
    return k.out(k.shade(c, k.add(.45, k.mul(k.open(1.0), .55))), k.add(.10, k.mul(blind, .25)), 0.0, None, .004).name


def cells(name):
    k = Look(name); g = k.node('SeparateXYZ', [k.node('UVMap', uv_map='Grain')]).node; u, v = g.outputs[0], g.outputs[1]
    a = k.do('MINIMUM', k.do('PINGPONG', u, .078), k.do('PINGPONG', v, .078)); line = k.step(.004, .0015, a); bus = k.step(.0018, .0006, k.do('PINGPONG', u, .026)); d = k.noise(1.4, 6)
    c = k.mix((.010, .017, .040), (.018, .030, .062), k.node('TexWhiteNoise', {'W': k.add(k.do('FLOOR', k.do('DIVIDE', u, .156)), k.mul(k.do('FLOOR', k.do('DIVIDE', v, .156)), 31.0))}, noise_dimensions='1D'))
    c = k.mix(c, (.22, .23, .24), k.mul(k.add(line, k.mul(bus, .4)), .55)); return k.out(k.mix(c, (.40, .28, .19), k.mul(k.step(.45, .8, d), .07)), k.add(.12, k.mul(d, .22)), 0.0, None, .004).name


def soil(name):
    k = Look(name); m = k.noise(9, 6); return k.out(k.shade(k.mix((.030, .021, .014), (.115, .078, .050), m), k.add(.3, k.mul(k.open(.6), .7))), .95, 0.0, k.mul(m, .02), .01).name


WALL, SMOOTH, WARM = concrete('wall'), concrete('smooth', 1.04, .32, 2.5, .95, False), concrete('warm', .98, .14, 2.25, .35, False, (.47, .27, .15))
FRAME, GLASS, PANES, CELLS, SOIL, ALU = plain('frame', (.055, .050, .045), .5, .3), glazing('glazing'), glazing('panes', False), cells('cells'), soil('soil'), plain('alu', (.42, .42, .41), .45, .7)


# ---- shapes, each face knowing its boards ----
def faces(quads, mat, size=1.0):
    """quads: [(four points, their four places on the boards, the way it looks, the island it belongs to)]. size: how much room on the sheet it gets."""
    vs, fs, uv, gr = [], [], [], []
    for p, g, n, island in quads:
        p = [Vector(q) for q in p]; look = (p[1] - p[0]).cross(p[-1] - p[0]) if (p[1] - p[0]).length > 1e-5 else (p[2] - p[1]).cross(p[3] - p[1])
        if look.dot(Vector(n)) < 0: p, g = p[::-1], g[::-1]
        o = len(vs); vs += p; fs.append(tuple(range(o, o + len(p)))); gr += g; uv += [(a * size + island * 100.0, b * size) for a, b in g]
    ob = hk.mesh(vs, fs, mat, uv); ob.data.uv_layers.new(name='Grain').data.foreach_set('uv', [c for q in gr for c in q]); hk.modifier(ob, 'WELD', merge_threshold=.0005); return ob


def swept(poly, at, ts, long, looks, along=False, closed=True):
    """A section carried along: poly [(a, b)] the way round that keeps the solid to its left, at(t, a, b) -> a point, long(t, a) metres along. looks: a material, or one for each edge, or (one, its share of room), None leaves the edge out.
    along: the boards run the way it is carried, else along the section."""
    parts, n, island = {}, len(poly), 0; edges = [(i, (i + 1) % n) for i in range(n if closed else n - 1)]; s = 0.0
    for e, (i, j) in enumerate(edges):
        (a0, b0), (a1, b1) = poly[i], poly[j]; l = math.hypot(a1 - a0, b1 - b0); m = looks[e] if isinstance(looks, list) else looks
        if e and s + l > 3.4: island += 1; s = 0.0
        if m is not None and l > 1e-6:
            m, size = m if isinstance(m, tuple) else (m, 1.0)
            for t0, t1 in zip(ts, ts[1:]):
                p = [at(t0, a0, b0), at(t1, a0, b0), at(t1, a1, b1), at(t0, a1, b1)]; mid = (t0 + t1) / 2; base = Vector(at(mid, (a0 + a1) / 2, (b0 + b1) / 2)); look = Vector(at(mid, (a0 + a1) / 2 + (b1 - b0) * .01 / l, (b0 + b1) / 2 - (a1 - a0) * .01 / l)) - base
                g = [(long(t0, a0), s), (long(t1, a0), s), (long(t1, a1), s + l), (long(t0, a1), s + l)]; g = [(q, w) for w, q in g] if along else g
                parts.setdefault((m, size), []).append((p, g, look, island * 40 + len(parts)))
        s += l
    return [faces(q, m, size) for (m, size), q in parts.items()]


HALF = math.radians(5)
ring = lambda t, r, z: (r * math.sin(t), r * math.cos(t), z)
def sector(poly, looks, steps=4, along=False, half=HALF): return swept(poly, ring, [-half + 2 * half * i / steps for i in range(steps + 1)], lambda t, r: t * 38 + 3, looks, along)


def block(size, at, mat, m=None, room=1.0, upright=True):
    """A plain block. The boards run up it, or along its longest side."""
    q, h = [], [v / 2 for v in size]; M = T(at) @ (m or Matrix())
    for ax in range(3):
        b, c = [i for i in range(3) if i != ax]
        if (c != 2) if upright else (size[b] > size[c]): b, c = c, b
        for s in (-1, 1):
            p = []
            for sb, sc in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v = [0, 0, 0]; v[ax] = s * h[ax]; v[b] = sb * h[b]; v[c] = sc * h[c]; p.append(v)
            n = Vector([s if i == ax else 0 for i in range(3)]); q.append(([M @ Vector(v) for v in p], [(v[b] + 7.3 + ax, v[c] + h[c]) for v in p], M.to_3x3() @ n, ax * 2 + (s > 0)))
    return faces(q, mat, room)


def flared(r, z0, z1, mat, foot=(.62, .95), head=(2.5, 2.1), rows=9, back=.35):
    """The hub's pillar: slim at the foot, opening into what it carries. A chamfered block whose sides curve out; its boards run up it."""
    rings = []
    for i in range(rows + 1):
        t = i / rows; k = max(0, (t - .25) / .75) ** 2.3; w, d = (foot[0] + (head[0] - foot[0]) * k) / 2, (foot[1] + (head[1] - foot[1]) * k) / 2; c = .10 + .1 * k; o = back * k
        rings.append([(x, r + y + o, z0 + (z1 - z0) * t) for x, y in ((-w + c, -d), (w - c, -d), (w, -d + c), (w, d - c), (w - c, d), (-w + c, d), (-w, d - c), (-w, -d + c))])
    q, up = [], 0.0
    for a, b in zip(rings, rings[1:]):
        across = 0.0
        for i in range(8):
            j = (i + 1) % 8; l = math.dist(a[i], a[j]); L = math.dist(b[i], b[j]); mid = across + max(l, L) / 2; h = math.dist(a[i], b[i]); x, y = (a[i][0] + a[j][0]) / 2, (a[i][1] + a[j][1]) / 2 - r
            q.append(([a[i], a[j], b[j], b[i]], [(mid - l / 2, up), (mid + l / 2, up), (mid + L / 2, up + h), (mid - L / 2, up + h)], (x, y, 0), i // 2 if i % 2 else 10 + i)); across += 3.0
        up += math.dist(a[0], b[0])
    return faces(q, mat)


def whole(name, parts, angle=38): return hk.shade(hk.join(name, [p for q in parts for p in (q if isinstance(q, list) else [q])]), angle)


# ---- the terraces: one bay ----
TRAYS, GLASS_AT, BACK, FLOOR = [(33.4, 3.55), (36.3, 7.35), (39.2, 11.15)], [37.0, 39.9, 42.8], 46.6, .28
def tray(L, z, back, fine=True):
    deep = [(L + 2.3, z), (L + 1.35, z + .06), (L + .62, z + .26), (L + .16, z + .62), (L, z + 1.02), (L - .02, z + 1.62)] if fine else [(L + 2.3, z), (L + .5, z + .3), (L, z + 1.0), (L, z + 1.62)]
    poly = [(back, z), *deep, (L + .20, z + 1.66), (L + .24, z + 1.30), (L + 1.45, z + 1.30), (L + 1.48, z + 1.52), (L + 1.70, z + 1.52), (L + 1.72, z + .48), (back, z + .48)]; n = len(deep)
    return poly[::-1], ([(SMOOTH, .7), WALL, WALL, WALL, (SOIL, .5), WALL, WALL] + [WALL] * (n - 1) + [(SMOOTH, .7), None])[:len(poly)]


def bay():
    p = [sector([(BACK + .5, -1.6), (BACK + .5, FLOOR), (32.2, FLOOR), (32.15, FLOOR - .05), (32.15, -1.6)], [None, (SMOOTH, .6), SMOOTH, SMOOTH, None])]
    for n, ((L, z), g) in enumerate(zip(TRAYS, GLASS_AT)):
        last = n == 2; back = BACK + .35 if last else g + .35; poly, looks = tray(L, z, back); p.append(sector(poly, looks)); low = FLOOR if n == 0 else TRAYS[n - 1][1] + .48
        p.append(flared(L + 1.9, low - .02, z + .05, WALL, head=(2.9, 2.0)))
        # the glass, a frame round it, a post every 1.3 m, a rail at the height of a hand
        p.append(sector([(g, z), (g, low), (g + .12, low), (g + .12, z)], [(PANES, .55), None, None, None]))
        for i in range(-2, 3): a = math.degrees(HALF) * i * .4; p.append(block((.07, .20, z - low), (0, 0, 0), FRAME, R(-a, 'Z') @ T((0, g - .02, (z + low) / 2)), .3))
        for h, w in ((low + .07, .14), (low + 1.05, .06), (z - .30, .10)): p.append(sector([(g + .1, h - w / 2), (g + .1, h + w / 2), (g - .10, h + w / 2), (g - .10, h - w / 2)], [None, (FRAME, .3), (FRAME, .3), (FRAME, .3)]))
    # the back: a blind wall with two deep slots in it
    top = TRAYS[2][1] + 1.7; p.append(sector([(BACK + .35, -1.6), (BACK + .85, -1.6), (BACK + .75, top), (BACK + .73, top + .05), (BACK + .37, top + .05), (BACK + .35, top), (BACK + .35, top - 1.3)], [None, (WALL, .6), WALL, WALL, WALL, WALL, None]))
    for a in (-1.9, 1.9):
        for s in (-.34, .34): p.append(block((.12, .5, 6.4), (0, 0, 0), SMOOTH, R(-a, 'Z') @ T((s, BACK + .98, 5.6)), .5))
        p += [block((.8, .5, .12), (0, 0, 0), SMOOTH, R(-a, 'Z') @ T((0, BACK + .98, h)), .5) for h in (2.4, 8.8)]; p.append(block((.58, .08, 6.3), (0, 0, 0), GLASS, R(-a, 'Z') @ T((0, BACK + .84, 5.6)), .5))
    ob = whole('terrace', p); f = [sector([(BACK + .8, -1.6), (BACK + .8, top), (BACK + .35, top), (BACK + .35, TRAYS[2][1] + .5)], [WALL, WALL, WALL, None], 1), sector([(BACK, FLOOR), (32.2, FLOOR), (32.2, -1.6)], [SMOOTH, SMOOTH, None], 1)]
    for n, ((L, z), g) in enumerate(zip(TRAYS, GLASS_AT)): poly, looks = tray(L, z, BACK + .35 if n == 2 else g + .3, False); low = FLOOR if n == 0 else TRAYS[n - 1][1] + .48; f += [sector(poly, looks, 1), sector([(g, z), (g, low), (g + .1, low)], [GLASS, None, None], 1), flared(L + 1.9, low, z, WALL, head=(2.9, 2.0), rows=3)]
    return ob, whole('terrace_far', f)


def profile_wall(name, pts, thick, looks=WALL):
    """A flat wall cut to an outline [(across, up)], standing in the plane x = 0."""
    n = len(pts); q = []
    for s in (-1, 1): q.append(([(s * thick / 2, a, b) for a, b in pts], [(a, b + 1.6) for a, b in pts], (s, 0, 0), 1 + s))
    for i in range(n):
        (a0, b0), (a1, b1) = pts[i], pts[(i + 1) % n]; l = math.hypot(a1 - a0, b1 - b0); q.append(([(-thick / 2, a0, b0), (thick / 2, a0, b0), (thick / 2, a1, b1), (-thick / 2, a1, b1)], [(0, 0), (thick, 0), (thick, l), (0, l)], (0, (b1 - b0), -(a1 - a0)), 4 + i))
    return faces(q, looks)


def fin():
    o = [(31.9, -1.6), (BACK + 1.1, -1.6), (BACK + 1.1, 13.4)]
    for L, z in reversed(TRAYS): o += [(L - .45, z + 2.05), (L - .45, z - .25)]
    o.append((31.9, 2.9))
    return hk.shade(hk.join('fin', [profile_wall('fin', o, .55)]), 30), whole('fin_far', [profile_wall('f', o, .55)])


def rim():
    poly = [(17.4, -1.2), (18.95, -1.2), (18.95, .50), (18.90, .55), (18.05, .55), (18.0, .50), (18.0, -.35), (17.4, -.35)]; look = [None, SMOOTH, SMOOTH, SMOOTH, SMOOTH, SMOOTH, None, None]; h = math.radians(15)
    return whole('rim', [sector(poly, look, 6, True, h)]), whole('rim_far', [sector([(18.95, -1.2), (18.95, .55), (18.0, .55), (18.0, -.2)], [SMOOTH, SMOOTH, SMOOTH, None], 2, True, h)])


def panel():
    m = T((0, 0, 1.55)) @ R(24, 'X'); p = [block((5.6, 2.2, .035), (0, 0, 0), ALU, m, .3, False), block((5.52, 2.12, .012), (0, 0, 0), CELLS, m @ T((0, 0, .022)), 1.0, False)]
    p += [block((.06, 2.0, .10), (0, 0, 0), ALU, m @ T((x, 0, -.07)), .3, False) for x in (-1.9, 1.9)] + [block((.09, .09, 1.55 + s * .30), (x, s * .72, (1.55 + s * .30) / 2 - .06), ALU, None, .3) for x in (-1.9, 1.9) for s in (-1, 1)]
    return whole('panel', p, 30), whole('panel_far', [block((5.6, 2.2, .05), (0, 0, 0), CELLS, m, 1.0, False)], 30)


# ---- the vault ----
RAD, DEEP, SPRING, THICK = 6.6, 10.0, 3.1, .55
def vault():
    """x across, -y the open front. The barrel stands on two legs; a heavier rib along the front edge; the back wall stands 2.6 m in from the far end."""
    N = 28; arc = lambda t, r: (-r * math.cos(t), SPRING + r * math.sin(t)); h = DEEP / 2; p = []
    def shell(r0, r1, y0, y1, inner, outer, edge, n=N):
        P = lambda t, r, y: ((lambda a: (a[0], y, a[1]))(arc(t, r))); ts = [math.pi * i / n for i in range(n + 1)]; q = {}
        for t0, t1 in zip(ts, ts[1:]):
            c = (t0 + t1) / 2; d = Vector((-math.cos(c), 0, math.sin(c))); third = int(c / math.pi * 4)
            if inner: q.setdefault(inner[int(c / math.pi * n) // 2 % len(inner)], []).append(([P(t0, r0, y0), P(t1, r0, y0), P(t1, r0, y1), P(t0, r0, y1)], [(t0 * r0, 0), (t1 * r0, 0), (t1 * r0, y1 - y0), (t0 * r0, y1 - y0)], -d, third))
            if outer: q.setdefault(outer, []).append(([P(t0, r1, y0), P(t1, r1, y0), P(t1, r1, y1), P(t0, r1, y1)], [(t0 * r1, 0), (t1 * r1, 0), (t1 * r1, y1 - y0), (t0 * r1, y1 - y0)], d, 10 + third))
            for s, y in ((-1, y0), (1, y1)):
                if edge[s > 0]: q.setdefault((WALL, 1.0), []).append(([P(t0, r0, y), P(t1, r0, y), P(t1, r1, y), P(t0, r1, y)], [(0, t0 * r1), (0, t1 * r1), (r1 - r0, t1 * r1), (r1 - r0, t0 * r1)], (0, s, 0), 20 + third + (s > 0) * 5))
        return [faces(f, *m) for m, f in q.items()]
    p += shell(RAD, RAD + THICK, -h + .9, h, [(WARM, .8), (SMOOTH, .8)], (SMOOTH, .55), (False, True)); p += shell(RAD - .14, RAD + THICK + .28, -h, -h + .9, [(SMOOTH, .8)], (WALL, .9), (True, True))
    for s in (-1, 1):
        x = s * (RAD + THICK / 2); p += [block((THICK, DEEP - .9, SPRING + 1.6), (x, .45, (SPRING - 1.6) / 2), WALL, None, .8), block((THICK + .42, .9, SPRING + 1.6), (x + s * .07, -h + .45, (SPRING - 1.6) / 2), WALL)]
        # the planted trough along the outside
        X = s * (RAD + THICK + 1.0); p += [block((.22, DEEP - 1.6, 2.35), (X + s * .72, .5, -.42), WALL), block((1.45, .22, 2.35), (X, -h + 1.31, -.42), WALL), block((1.45, .22, 2.35), (X, h - .31, -.42), WALL), block((1.4, DEEP - 1.9, .1), (X, .5, .50), SOIL, None, .4)]
    # the back wall, cut to the barrel, a round window in it and a band of glass under
    yb, hole, cz, M = h - 2.6, 2.35, 5.35, 48; q, g = [], []
    def out_to(a):   # from the window's middle to the barrel, the band's head or a leg
        dx, dz = math.cos(a), math.sin(a); best = 99; b = dz * (cz - SPRING); c = (cz - SPRING) ** 2 - (RAD + .1) ** 2; t = -b + math.sqrt(b * b - c)
        if cz + dz * t >= SPRING: best = t
        if dz < -1e-6: best = min(best, (cz - 2.75) / -dz)
        if abs(dx) > 1e-6: best = min(best, (RAD + .1) / abs(dx))
        return best
    corner = math.atan2(2.75 - cz, RAD + .1); As = sorted([2 * math.pi * i / M - math.pi / 2 for i in range(M)] + [corner, math.pi - corner]); As = [a for i, a in enumerate(As)] + [As[0] + 2 * math.pi]
    for a0, a1 in zip(As, As[1:]):
        P = lambda a, r, y: (r * math.cos(a), y, cz + r * math.sin(a)); G = lambda a, r: (r * math.cos(a) + 9, cz + r * math.sin(a))
        for s, y in ((-1, yb), (1, yb + .35)): q.append(([P(a0, hole, y), P(a1, hole, y), P(a1, out_to(a1), y), P(a0, out_to(a0), y)], [G(a0, hole), G(a1, hole), G(a1, out_to(a1)), G(a0, out_to(a0))], (0, s, 0), 1 + s))
        c = (a0 + a1) / 2; q.append(([P(a0, hole, yb), P(a1, hole, yb), P(a1, hole, yb + .35), P(a0, hole, yb + .35)], [(0, a0 * hole), (0, a1 * hole), (.35, a1 * hole), (.35, a0 * hole)], (-math.cos(c), 0, -math.sin(c)), 5)); g.append(([P(a0, 0, yb + .2), P(a0, hole, yb + .2), P(a1, hole, yb + .2)], [G(a0, 0), G(a0, hole), G(a1, hole)], (0, -1, 0), 0))
    p += [faces(q, WALL), faces(g, GLASS, .6), block((2 * RAD, .5, .32), (0, yb + .12, 2.62), SMOOTH, None, .8, False), block((2 * RAD, .06, 2.4), (0, yb + .22, 1.35), GLASS, None, .6)]
    p += [block((.08, .22, 2.4), (x * 1.3, yb + .14, 1.35), FRAME, None, .3) for x in range(-5, 6)] + [block((2 * RAD, .2, .08), (0, yb + .14, z), FRAME, None, .3, False) for z in (.2, 1.2)]
    p += [block((.09, .16, 2 * hole), (0, yb + .12, cz), FRAME, None, .3), block((2 * hole, .16, .09), (0, yb + .12, cz), FRAME, None, .3, False)]
    # the floor, and a bench of the same before the band of glass
    p += [block((2 * RAD + 2.2, DEEP + 1.2, 1.9), (0, 0, FLOOR - .95), SMOOTH, None, .6, False)] + [block((2 * RAD - .1, .62, .42), (0, yb - .9, FLOOR + .21), WALL, None, .7, False)]
    ob = whole('vault', p, 32); f = shell(RAD, RAD + THICK, -h, h, [(SMOOTH, 1.0)], (SMOOTH, 1.0), (True, True), 10) + [block((THICK, DEEP, SPRING + 1.6), (s * (RAD + THICK / 2), 0, (SPRING - 1.6) / 2), WALL) for s in (-1, 1)]
    f += [block((2 * RAD, .3, 9.4), (0, yb + .15, 4.7), WALL), block((2 * hole * .88, .1, 2 * hole * .88), (0, yb - .04, cz), GLASS), block((2 * RAD, .1, 2.4), (0, yb - .04, 1.35), GLASS), block((2 * RAD + 5.2, DEEP + .6, 1.9), (0, 0, FLOOR - .95), SMOOTH)]
    return ob, whole('vault_far', f, 32)


def cut_back(ob, r):   # what the far wall's square block shows beyond the barrel
    for v in ob.data.vertices:
        if abs(v.co.x) > RAD - .05 and v.co.z > SPRING + 1: v.co.x *= .55
    return ob


def dress(sheet, name, made, at, px):
    near, far = made; sheet.bake(near, at, px, ground=False); hk.plain_uv(far, near); far.name = far.data.name = name + '_far'
    for o in (near, far): nodes.append((o, sheet))
    print('MADE', name, hk.triangles(near), hk.triangles(far), flush=True)


side = 1024 if os.environ.get('HUB_QUICK') else 2048; q = side // 4; terrace, vaults = hk.Sheet(side, 12), hk.Sheet(side, 12); failed = []   # the bay has three quarters of its sheet, the small ones a strip beside it
for job in (lambda: dress(terrace, 'terrace', bay(), (0, 0), 3 * q), lambda: dress(vaults, 'vault', (lambda a, b: (a, cut_back(b, RAD)))(*vault()), (0, 0), side)):
    try: job()
    except Exception: failed.append(traceback.format_exc(limit=-3))
for name, make, at in (('fin', fin, (3 * q, 0)), ('rim', rim, (3 * q, q)), ('panel', panel, (3 * q, 2 * q))):
    try: dress(terrace, name, make(), at, q)
    except Exception: failed.append(traceback.format_exc(limit=-3))
if failed: sys.exit('not made: ' + '\n'.join(failed))
one = hk.material('sheet')
for o, _ in nodes:
    o.data.materials.clear(); o.data.materials.append(one)
    for f in o.data.polygons: f.material_index = 0
    for l in [l.name for l in o.data.uv_layers if l.name != 'UVMap']: o.data.uv_layers.remove(o.data.uv_layers[l])
for s, n in ((terrace, 'terrace'), (vaults, 'vault')): s.write(os.path.join(out, n), os.environ.get('HUB_LOOK'))
hk.export_glb([o for o, _ in nodes], os.path.join(out, 'round.glb'))

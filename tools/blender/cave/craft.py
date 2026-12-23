# tools/blender/cave/craft.py: THE CRASHED CRAFT. A lens 44 m across, its two shells held apart at the rim by a deep channel of vanes, an eye through it, and the wounds of its fall.
#   blender -b --factory-startup -P tools/blender/cave/craft.py -- app/home/world/assets/cave
# Writes craft.glb: nodes `craft`, `craft_far` and the loose plates `plate_a`, `plate_b`, `plate_c`. What the file carries is told in hubkit.py.
# The craft is modelled LEVEL with its centre at the origin; whoever places it tilts it. Blender -y is the raised front rim, +y goes into the rock.
# One rock did all of it, along one line: it crumpled the rim, bit the gash behind it, and dragged its scrapes on from there.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bpy, bmesh
import numpy as np
import hubkit as hk
from mathutils import Matrix, Vector, noise
from mathutils.geometry import delaunay_2d_cdt

R, EDGE = 22.0, .55                            # the rim, and how far each shell's lip stands off the middle plane
RISE = {1: 3.75, -1: 3.15}                     # how much the upper and the lower shell swell above their lips
EYE, EYE_R, EYE_TURN = np.array((-4.4, -3.2)), 4.75, math.radians(196)     # the opening: where, how big, where its narrow end points
ARMS, SWEEP = 22, 1.0                          # the seams: how many arms, and how far (radians) each turns from the eye to the rim
SPINE = 11.05                                  # the arm, in arm numbers, that is a raised spine
GASH, ALONG = np.array((9.25, -8.4)), np.array((-.12, .993))                # the middle of the tear, and the way the rock went
ACROSS = np.array((ALONG[1], -ALONG[0]))
GASH_L, GASH_W = 7.0, 2.35                     # half its length and width
HIT = math.atan2(-19.6, 10.4)                  # the crumpled part of the rim, on the same line
SLOT = HIT + .05                               # the split in it
SLOT_R = (22.0, 21.9, 21.4, 20.9, 20.3, 19.9)
HIDDEN = 11.0                                  # beyond this y it is in the rock: closed, but plain
SKIN, CELL, INNER = .04, .25, .03              # the sandwich: outer skin, honeycomb, inner skin
DEEP = SKIN + CELL + INNER
SEAM_W, SEAM_D = .024, .035


# ---- small tools ------------------------------------------------------------------------------------------------------------------------------------

def smooth(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def tri(x): return np.arcsin(np.sin(x)) * 2 / math.pi


def wave(p, seed, size):
    """Smooth noise -1..1 for rows of (x, y)."""
    return np.array([noise.noise(Vector((x / size, y / size, seed * 7.31))) for x, y in np.atleast_2d(p)[:, :2]])


def seg_dist(p, a, b):
    """The distance of every point to the nearest of the pieces a[i]..b[i]."""
    out = np.full(len(p), 1e9)
    d = b - a; dd = np.maximum((d * d).sum(1), 1e-12)
    for k in range(0, len(p), 2000):
        q = p[k:k + 2000, None, :] - a[None]
        t = np.clip((q * d[None]).sum(2) / dd, 0, 1)
        out[k:k + 2000] = np.sqrt(((q - t[..., None] * d[None]) ** 2).sum(2)).min(1)
    return out


def loop_dist(p, loop): return seg_dist(p, loop, np.roll(loop, -1, 0))


def inside(p, loop):
    x, y = p[:, 0], p[:, 1]; hit = np.zeros(len(p), bool)
    for a, b in zip(loop, np.roll(loop, -1, 0)):
        cut = (a[1] > y) != (b[1] > y)
        if cut.any(): hit[cut] ^= x[cut] < (b[0] - a[0]) * (y[cut] - a[1]) / (b[1] - a[1]) + a[0]
    return hit


def outward(ob):
    """Turn a closed part's faces out."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    return ob


def part(v, f, mat, uv=None, face=None, solid=False, nowear=False):
    """A part from points and faces; `uv` per point (else the plan, in metres); `face(centre)` the side it shows; `solid` lets the shape decide."""
    v = np.asarray(v, float); f = [tuple(int(i) for i in q) for q in f]
    if face is not None:
        keep = []
        for q in f:
            a, b, c = v[q[0]], v[q[1]], v[q[2]]; n = np.cross(b - a, c - a)
            if len(q) > 3: n = n + np.cross(c - a, v[q[3]] - a)
            keep.append(q if n @ np.asarray(face(v[list(q)].mean(0))) >= 0 else q[::-1])
        f = keep
    if uv is None: return (lambda ob: outward(ob) if solid else ob)(hk.mesh(v, f, mat, None, None, nowear))
    uv = np.asarray(uv, float)
    ob = hk.mesh(v, f, mat, [tuple(uv[i]) for q in f for i in q], None, nowear)
    return outward(ob) if solid else ob


def grid(n, m, closed=False):
    """Faces of n rows of m points; `closed` joins the row's ends."""
    return [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m if closed else m - 1)]


# ---- the form ---------------------------------------------------------------------------------------------------------------------------------------

def eye_r(a):
    p = a - EYE_TURN
    return EYE_R * (1 + .15 * np.cos(2 * p) + .06 * np.cos(p) + .02 * np.cos(3 * p))


def on_disc(u, b):
    """The seam frame: u 0 at the eye, 1 at the rim; b the arm's angle at the eye."""
    u, b = np.broadcast_arrays(np.asarray(u, float), np.asarray(b, float))
    a = b + SWEEP * u
    r = (1 - u) * eye_r(a) + u * R
    return np.stack([(1 - u) * EYE[0] + r * np.cos(a), (1 - u) * EYE[1] + r * np.sin(a)], -1)


def arm(k): return math.tau * k / ARMS


def gash_loop(inset, jag, n=130, seed=3):
    """The tear's outline, `inset` metres in from its mean edge (a number or one per point), `jag` metres of teeth."""
    rnd = random.Random(seed); t = np.arange(n) * math.tau / n
    teeth = np.array([rnd.uniform(-1, 1) * (1 if i % 3 else 1.5) for i in range(n)]); teeth = teeth * .75 + np.roll(teeth, 1) * .25
    m = inset + jag * teeth
    slow = np.array([noise.noise(Vector((2.2 * math.cos(x), 2.2 * math.sin(x), 4.4))) for x in t]) * .9
    a, b = (GASH_L - m) * np.cos(t), (GASH_W + slow * np.abs(np.sin(t)) - m) * np.sin(t)
    b += .5 * np.sin(a * .55)                     # it wanders: a tear is not an almond
    return GASH + a[:, None] * ALONG + b[:, None] * ACROSS


TORN = gash_loop(0, .22)
SPINE_LINE = on_disc(np.linspace(.0, .97, 50), arm(SPINE))
_rnd = random.Random(8)
DENTS = {s: [(_rnd.uniform(-15, 15), _rnd.uniform(-16, 8), _rnd.uniform(.7, 2.2), _rnd.uniform(.05, .13)) for _ in range(15)] for s in (1, -1)}
DENTS[-1] += [(-9.5, -14.0, 3.4, .20), (12.5, -9.0, 2.6, .24)]


def skin(side, p):
    """How far the undamaged-to-dented skin of a shell stands off the middle plane, for rows of (x, y)."""
    p = np.atleast_2d(np.asarray(p, float)); r = np.hypot(p[:, 0], p[:, 1])
    z = EDGE + RISE[side] * np.clip(1 - (r / R) ** 2, 0, 1) ** 1.4
    q = p - EYE; d = np.hypot(q[:, 0], q[:, 1]) - eye_r(np.arctan2(q[:, 1], q[:, 0]))
    add = .30 * np.exp(-(np.maximum(d, 0) / 1.25) ** 2)
    s = seg_dist(p, SPINE_LINE[:-1], SPINE_LINE[1:])
    add += (.27 if side > 0 else .22) * np.clip(1 - s / 1.25, 0, 1) ** 1.7 * smooth((R - .6 - r) / 5) * smooth(d / 3.2 + .05)
    for x, y, w, h in DENTS[side]: add -= h * smooth(1.35 - np.hypot(p[:, 0] - x, p[:, 1] - y) / w) * smooth(d - .4)
    if side > 0:
        g = loop_dist(p, TORN); g[inside(p, TORN)] = 0
        add += -.34 * np.exp(-(g / 2.3) ** 2) + np.exp(-g / .55) * (.13 + .22 * wave(p, 2, 1.3))
    return z + add * np.clip((R - r) / 2, 0, 1)


def on(side, p, h=0.0):
    """Points h metres in under a shell's skin."""
    p = np.atleast_2d(np.asarray(p, float))
    return np.column_stack([p, side * (skin(side, p) - h)])


def thick(p): return skin(1, p) + skin(-1, p)


def shade(ob):
    """hk.shade, but the skin's hair seams and the round of a honeycomb cell stay smooth: they read the same and cost half the points."""
    me = ob.data; soft = {i for i, m in enumerate(me.materials) if m.name in ('hull', 'cells')}
    bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        two = e.link_faces
        e.smooth = len(two) == 2 and e.calc_face_angle(0) < math.radians(105 if two[0].material_index == two[1].material_index and me.materials[two[0].material_index].name == 'cells' else 72 if two[0].material_index == two[1].material_index and two[0].material_index in soft else 74)
    bm.to_mesh(me); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def deform(ob):
    """The crumple and the split of the rim, laid on everything that is there: lips, vanes and lights go together."""
    me = ob.data; v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    r, a = np.hypot(v[:, 0], v[:, 1]), np.arctan2(v[:, 1], v[:, 0])
    s = (a - HIT) * R
    w = smooth(1.35 - np.abs(s) / 5.6) * np.clip((r - 17.6) / 4.4, 0, 1.05) ** 1.5
    k = np.nonzero(w > 1e-4)[0]
    if len(k):
        S, W, z = s[k], w[k], v[k, 2]
        n = np.array([noise.noise(Vector((x * .8, y * .5, 3.3))) for x, y in zip(S, r[k])])
        ph = math.tau * S / 2.9 + 1.9 * np.sin(S * .62 + 1) + 1.2 * n
        big = .35 + .65 * np.abs(np.sin(S * .47 + .6)); fold = big * (.55 * tri(ph) + .45 * np.sin(ph))
        z = z * (1 - .62 * np.clip(W, 0, 1) * (.5 + .5 * np.sin(S * 1.15 + .8)))
        z = z + W * (.55 * fold + .45 * n - .30)
        rr = r[k] - W * (1.25 + .55 * big * np.sin(ph + 1.2) + .7 * n)
        b = (S - SLOT * R + HIT * R); far = np.clip((r[k] - 19.4) / 2.6, 0, 1) ** 1.15; near = np.exp(-np.abs(b) / 1.3)
        aa = a[k] + (np.sign(b) * .36 * far * near + .20 * np.sin(r[k] * 3.4) * far * np.exp(-np.abs(b) / .9)) / R
        z = z + np.where(b > 0, .34, -.2) * far * near
        v[k] = np.column_stack([rr * np.cos(aa), rr * np.sin(aa), z])
    me.vertices.foreach_set('co', v.ravel()); me.update()
    return ob


# ---- the shells -------------------------------------------------------------------------------------------------------------------------------------

BAYS = [dict(k=(15, 16), u=(.55, .775)), dict(k=(17, 18), u=(.43, .665)), dict(k=(13, 14), u=(.63, .80))]     # panels off the underside: (arms, how far out)


def bay_loop(b, inset=0.0, step=.3, jag=0.0):
    """The outline of a panel, between two seams and two cross seams."""
    k0, k1 = (arm(x) for x in b['k']); u0, u1 = b['u']
    mid = on_disc((u0 + u1) / 2, (k0 + k1) / 2)
    runs = [(on_disc(np.linspace(u0, u1, 30), k0)), on_disc(u1, np.linspace(k0, k1, 30)), on_disc(np.linspace(u1, u0, 30), k1), on_disc(u0, np.linspace(k1, k0, 30))]
    out = []
    for q in runs:
        n = max(3, round(np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / step))
        i = np.linspace(0, 29, n + 1)[:-1]
        out.append(np.column_stack([np.interp(i, np.arange(30), q[:, c]) for c in (0, 1)]))
    out = np.concatenate(out)
    if inset or jag:
        d = mid - out; l = np.linalg.norm(d, axis=1, keepdims=True)
        out = out + d / l * (inset + jag * wave(out, 5, .5)[:, None])
    return out


def rim_angles(q):
    """The columns of the rim: close where it is crumpled, sparse in the rock, and one either side of the split."""
    out, a = [], SLOT + .0007
    while a < SLOT - .0007 + math.tau - 1e-6:
        out.append(a)
        s = abs((a - HIT + math.pi) % math.tau - math.pi) * R
        step = q['crush'] if s < 7 else q['back'] if R * math.sin(a) > HIDDEN else q['rim']
        a += step / R
    if SLOT - .0007 + math.tau - out[-1] < .3 * q['crush'] / R: out.pop()
    return np.array(out + [SLOT - .0007 + math.tau])


def seam_lines(side, q):
    """The seams, as polylines: spiral arms from the eye to the rim, and short crossings that never line up."""
    rnd = random.Random(20 + side); lines = []
    if not q['seams']: return lines
    cuts = {}
    for b in BAYS if side < 0 else []: cuts.setdefault(b['k'][0], []).extend(b['u'])
    for k in range(ARMS):
        if k != round(SPINE): lines.append(on_disc(np.linspace(.10, .982, 25), arm(k)))
        us = cuts.get(k) or [u + rnd.uniform(-.06, .06) for u in rnd.choice([(.3, .62), (.42, .8), (.24, .52, .84), (.55,)])]
        for u in us:
            r = np.linalg.norm(on_disc(u, arm(k + .5)))
            gap = .045 / r
            lines.append(on_disc(u, np.linspace(arm(k) + gap, arm(k + 1) - gap, 7)))
    return lines


SCRAPES = []
_rnd = random.Random(31)
for _i in range(13):                             # beside and beyond the tear, all one way
    _b = -2.6 + _i * .47 + _rnd.uniform(-.15, .15); _a = _rnd.uniform(5.6, 8.0) if abs(_b) < 2.3 else _rnd.uniform(-1, 4)
    _l = _rnd.uniform(5, 13)
    _t = np.linspace(0, 1, 14)[:, None]
    SCRAPES.append((GASH + (_a + _l * _t) * ALONG + (_b + .10 * _t * _l * .3) * ACROSS, _rnd.uniform(.07, .17), _rnd.uniform(.04, .09)))


def clip_line(line, holes, side):
    """The runs of a polyline that lie on the shell."""
    ok = (np.hypot(line[:, 0], line[:, 1]) < R - .3) & (line[:, 1] < HIDDEN + 1.5)
    ok &= (np.hypot(line[:, 0], line[:, 1]) < 19.2) | (np.abs(np.arctan2(line[:, 1], line[:, 0]) - SLOT) * R > .6)          # a seam that met the split would leave a crack
    q = line - EYE; ok &= np.hypot(q[:, 0], q[:, 1]) > eye_r(np.arctan2(q[:, 1], q[:, 0])) + .25
    for h in holes: ok &= ~inside(line, h) & (loop_dist(line, h) > .2)
    runs, run = [], []
    for p, k in zip(line, ok):
        if k: run.append(p)
        else:
            if len(run) > 1: runs.append(np.array(run))
            run = []
    if len(run) > 1: runs.append(np.array(run))
    return runs


def scatter(size, edge, h_min):
    """Points as close as `size` asks and no closer to the drawn lines than half that: finest first, so the coarse ones make way."""
    taken = {}
    def put(p, h): taken.setdefault((int(p[0] // 1.6), int(p[1] // 1.6)), []).append((p[0], p[1], h))
    for p in edge: put(p, 0)
    levels = [h_min * 1.32 ** i for i in range(14)]; out = []
    rnd = random.Random(4)
    for i, h in enumerate(levels):
        n = int(R / h) + 2
        c = np.array([((x + (y % 2) * .5) * h, y * h * .866) for y in range(-int(n * 1.16), int(n * 1.16)) for x in range(-n, n)])
        c = c[np.hypot(c[:, 0], c[:, 1]) < R - .3 * h]
        s = size(c); lo, hi = h, levels[i + 1] if i + 1 < len(levels) else 1e9
        c = c[(s >= lo * .999) & (s < hi)]
        for p in c:
            p = p + np.array((rnd.uniform(-.1, .1), rnd.uniform(-.1, .1))) * h
            i0, j0 = int(p[0] // 1.6), int(p[1] // 1.6)
            if any((p[0] - x) ** 2 + (p[1] - y) ** 2 < (max(hh, h) * .72 if hh else h * .5) ** 2 for di in (-1, 0, 1) for dj in (-1, 0, 1) for x, y, hh in taken.get((i0 + di, j0 + dj), ())): continue
            put(p, h); out.append(p)
    return np.array(out)


def shell(side, q, ang, eye_a):
    """One skin: the plan is cut into triangles between the drawn lines (rim, eye, holes, seams, scrapes), then lifted to its height."""
    holes = [TORN if q['fine'] else TORN[::4]] if side > 0 else [bay_loop(b, step=q['loop']) for b in BAYS]
    ends = (ang[-1], ang[0] + math.tau)
    rim = [(R * math.cos(a), R * math.sin(a)) for a in ang]
    rim += [(r * math.cos(ends[0]), r * math.sin(ends[0])) for r in q['slot'][1:]] + [(r * math.cos(ends[1]), r * math.sin(ends[1])) for r in q['slot'][:0:-1]]
    rim = np.array(rim)
    eye = EYE + eye_r(eye_a)[:, None] * np.column_stack([np.cos(eye_a), np.sin(eye_a)])
    pts, edges, near = [], [], []
    def draw(line, closed=False, guard=.35):
        k = len(pts); pts.extend(map(tuple, line)); n = len(line)
        edges.extend((k + i, k + (i + 1) % n) for i in range(n if closed else n - 1)); near.append((line, closed))
    for l in (rim, eye, *holes): draw(l, True)
    seams = [r for l in seam_lines(side, q) for r in clip_line(l, holes, side)]
    grooves = [(l, SEAM_W, SEAM_D) for l in seams]
    if side > 0 and q['seams']: grooves += [(r, w, d) for l, w, d in SCRAPES for r in clip_line(l, holes, side)]
    for l, w, _ in grooves:
        t = np.gradient(l, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.column_stack([-t[:, 1], t[:, 0]])
        for o in (-w, 0, w): draw(l + n * o)
    t = np.gradient(SPINE_LINE, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); t = np.column_stack([-t[:, 1], t[:, 0]])
    for o in (-1.27, -.75, -.33, 0, .33, .75, 1.27) if q['fine'] else (0,):         # the spine and the eye's lip get rows of their own, or their light would flicker
        for r in clip_line((SPINE_LINE + t * o)[2 if q['fine'] else 4::2 if q['fine'] else 5], holes, side): draw(r)
    for o in (.4, .9, 1.5, 2.3) if q['fine'] else (1.2,): draw(EYE + (eye_r(eye_a) + o)[:, None] * np.column_stack([np.cos(eye_a), np.sin(eye_a)]), True)
    # in the crumple the skin has its points over those of the lip's underside, or the two would cut through each other in the folds
    own = [(r * math.cos(a), r * math.sin(a)) for a in ang if abs((a - HIT + math.pi) % math.tau - math.pi) * R < 7 for r in (21.4, 20.9, 20.3, 19.9)] if q['fine'] else []
    own = [p for p in own if min(abs((math.atan2(p[1], p[0]) - SLOT + math.pi) % math.tau - math.pi), 9) > .003]
    pts.extend(own)
    # free points stay off the drawn lines: the lines are sampled so that `scatter` sees them
    sample = [np.array(p) for p in own]
    for l, closed in near:
        m = np.vstack([l, l[:1]]) if closed else l
        for a, b in zip(m[:-1], m[1:]):
            c = max(1, int(np.linalg.norm(b - a) / .22)); sample += [a + (b - a) * i / c for i in range(c)]
        sample.append(m[-1])
    def size(p):
        r = np.hypot(p[:, 0], p[:, 1]); s = np.where(p[:, 1] > HIDDEN, q['back'], q['free'])
        if q['fine']:
            for h in holes: s = np.minimum(s, .26 + loop_dist(p, h) * .17)
            e = p - EYE; s = np.minimum(s, .5 + .2 * np.maximum(np.hypot(e[:, 0], e[:, 1]) - eye_r(np.arctan2(e[:, 1], e[:, 0])) - .6, 0))
        c = np.maximum(np.abs((np.arctan2(p[:, 1], p[:, 0]) - HIT) * R) - 6, 0) + np.maximum(18.3 - r, 0)
        return np.minimum(s, q['crush'] * 1.1 + c * .3)
    free = scatter(size, sample, q['crush'] * 1.05)
    for h in holes: free = free[~inside(free, h)]
    free = free[~inside(free, eye)]
    v, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in [*pts, *map(tuple, free)]], edges, [], 0, 1e-5)
    v = np.array([tuple(p) for p in v]); f = np.array([t for t in f if len(t) == 3])
    c = v[f].mean(1)
    ok = inside(c, rim) & ~inside(c, eye)
    for h in holes: ok &= ~inside(c, h)
    a = v[f]; ok &= np.abs(np.cross(np.c_[a[:, 1] - a[:, 0], np.zeros(len(a))], np.c_[a[:, 2] - a[:, 0], np.zeros(len(a))])[:, 2]) > 1e-9
    f = f[ok]
    use = np.unique(f); back = np.zeros(len(v), int); back[use] = np.arange(len(use)); v, f = v[use], back[f]
    deep = np.zeros(len(v))
    for l, w, d in grooves:
        end = np.minimum(np.linalg.norm(v - l[0], axis=1), np.linalg.norm(v - l[-1], axis=1))
        deep = np.maximum(deep, d * (seg_dist(v, l[:-1], l[1:]) < w * .3) * smooth(end / (.06 if w == SEAM_W else 2)))
    return [part(on(side, v, deep), f, 'hull', v, lambda c: (0, 0, side))]


PROFILE = [(22.0, EDGE), (22.06, .5), (22.03, .425), (21.9, .40), (21.4, .392), (20.9, .388), (20.3, .38), (19.9, .37), (19.45, .24), (19.36, .07)]


def rim(q, ang):
    """Both lips and the channel between them, and the sides of the split."""
    prof = PROFILE if q['fine'] else [PROFILE[i] for i in (0, 1, 3, 7, 8)]
    a = np.append(ang, ang[0] + math.tau); m = len(a); out = []
    ring = lambda r, z: np.column_stack([r * np.cos(a), r * np.sin(a), np.full(m, z)])
    lip = next(i for i, p in enumerate(prof) if p[0] < 20.95) if q['fine'] else 2
    for side in (1, -1):
        for lo, hi, mat in ((0, lip, 'hull'), (lip, len(prof) - 1, 'core')):
            v = np.concatenate([ring(r, z * side) for r, z in prof[lo:hi + 1]])
            f = [t for t in grid(hi - lo + 1, m) if not (t[0] % m == m - 2 and prof[lo + t[0] // m + 1][0] > 19.85)]       # the split has no lip
            f = [t[::-1] if side > 0 else t for t in f]
            # the plan again, unrolled past the edge so the skin's grain runs on round it
            run = np.concatenate([[0], np.cumsum([math.dist(prof[i], prof[i + 1]) for i in range(len(prof) - 1)])])
            u = np.concatenate([np.column_stack([(R + run[i]) * np.cos(a), (R + run[i]) * np.sin(a)]) for i in range(lo, hi + 1)])
            out.append(part(v, f, mat, u))
        rs = q['slot']
        under = {r: z for r, z in PROFILE}
        for x, turn in ((a[-2], 1), (a[-1], -1)):
            p = np.array([(r * math.cos(x), r * math.sin(x)) for r in rs])
            sec = [(r, float(z)) for r, z in zip(rs, skin(side, p))] + [(r, under[r]) for r in rs[:0:-1]] + [s for s in prof if s[0] > 22][::-1]
            n = 2 * len(rs) - 2; ring_end = [*range(n, len(sec)), 0]                 # in strips across the lip, so the folds cannot turn a long sliver over
            cut = [t for i in range(1, len(rs) - 1) for t in ((i, i + 1, n - i), (i, n - i, n + 1 - i))] + [(1, b, c) for b, c in zip(ring_end, ring_end[1:])]
            t = np.array((-math.sin(x), math.cos(x), 0)) * turn
            out.append(part([(r * math.cos(x), r * math.sin(x), side * z) for r, z in sec], cut, 'hullburnt', [(r, z) for r, z in sec], lambda c, t=t: t))
        p = np.array([(19.9 * math.cos(x), 19.9 * math.sin(x)) for x in (a[-2], a[-1])])
        out.append(part(np.vstack([on(side, p), np.column_stack([p, [side * .37] * 2])]), [(0, 1, 3, 2)], 'hullburnt', None, lambda c: (c[0], c[1], 0)))
    wall = np.concatenate([ring(prof[-1][0], prof[-1][1]), ring(prof[-1][0], -prof[-1][1])])
    out.append(part(wall, grid(2, m), 'core', np.column_stack([np.tile(a * 19.4, 2), wall[:, 2]]), lambda c: (c[0], c[1], 0)))
    return out


def vanes(q):
    """The blades in the channel: crescents, raked and bowed, a few gone, those in the crumple thrown about."""
    rnd = random.Random(12); out_v, out_f = [], []
    step = q['vane']; n = int(math.tau * R / step)
    zs = (-1, -.55, 0, .55, 1) if q['fine'] else (-1, 0, 1)
    for i in range(n):
        a = math.tau * i / n
        if R * math.sin(a) > HIDDEN: continue
        hit = max(0, 1 - abs((a - HIT + math.pi) % math.tau - math.pi) * R / 6)
        if rnd.random() < .035 + .35 * hit or abs((a - SLOT + math.pi) % math.tau - math.pi) * R < .75: continue
        lean, short = rnd.gauss(0, .012) + min(1, max(-1, rnd.gauss(0, 1))) * .34 * hit, 1 - rnd.random() * .5 * hit
        if rnd.random() < .05: lean += rnd.choice((-1, 1)) * rnd.uniform(.12, .3)
        k = len(out_v)
        for t in zs:
            front = 19.3 + (1.35 + 1.0 * t * t) * short
            row = []
            for r, w in (((19.3, .045), ((front + 19.3) / 2, .04), (front, .012)) if q['fine'] else ((19.3, .06), (front, .03))):
                d = r - 19.3
                y = .10 * d * d + lean * d + .06 * t * d
                row.append((r, y, w))
            for r, y, w in row + row[::-1]:
                s = 1 if len(out_v) - k < (len(zs) * 2 * len(row)) and (len(out_v) - k) % (2 * len(row)) < len(row) else -1
                zz = t * np.interp(r, [19.36, 19.6, 19.9, 21.9], [.30, .345, .38, .41])
                b = a + (y + s * w / 2) / r
                out_v.append((r * math.cos(b), r * math.sin(b), zz))
        m = 2 * len(row)
        for j in range(len(zs) - 1):
            for c in range(m - 1):               # both leaves are cut along the same diagonal, or the thin blade would cross itself
                p, o, u, l = k + j * m + c + 1, k + j * m + c, k + (j + 1) * m + c, k + (j + 1) * m + c + 1
                out_f += [(p, o, u), (p, u, l)] if c < m // 2 else [(p, o, l), (o, u, l)]
    uv = [(math.hypot(x, y), z) for x, y, z in out_v]
    return [part(out_v, out_f, 'ribs', uv)]


def arc_strip(q, spans, r, z, h, out, mat):
    """A slim raised light along the back of a channel."""
    v, f = [], []
    for a0, a1 in spans:
        n = max(2, int((a1 - a0) * r / q['light'])); k = len(v)
        for a in np.linspace(a0, a1, n + 1):
            for d, y in ((0, h), (out, h * .55), (out, -h * .55), (0, -h)): v.append(((r + d) * math.cos(a), (r + d) * math.sin(a), z + y))
        f += [(k + i * 4 + c, k + i * 4 + 4 + c, k + i * 4 + 5 + c, k + i * 4 + 1 + c) for i in range(n) for c in range(3)]
    return part(v, f, mat, None, lambda c: (c[0], c[1], 0))


def rim_lights(q):
    deg = lambda *s: [(math.radians(a), math.radians(b)) for a, b in s]
    return [arc_strip(q, deg((186, 203), (214, 222), (246, 268), (327, 336)), 19.355, 0, .045, .05, 'glow'),
            arc_strip(q, deg((160, 184), (204, 213), (223, 245), (269, 292), (307, 326), (337, 385)), 19.355, 0, .045, .05, 'ribs')]


def throat(q, a):
    """The wall of the eye: the skin rolls over into it, a dark groove with vanes and lights runs round low down, and it rolls out again below."""
    c = np.column_stack([np.cos(a), np.sin(a)]); m = len(a); e = eye_r(a)
    plan = lambda inset: EYE + (e - inset)[:, None] * c
    zt, zb = skin(1, plan(0)), -skin(-1, plan(0)); tall = zt - zb
    n = 6 if q['fine'] else 3
    roll = [(.95 * math.sin(x), .85 * (1 - math.cos(x))) for x in np.linspace(0, math.pi / 2, n)]
    per = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([plan(.9), plan(.9)[:1]]), axis=0), axis=1))]); out = []
    def band(rows, mat, uv=None):
        """rows of (inset, height per column)"""
        v = np.concatenate([np.column_stack([plan(i), z]) for i, z in rows]); f = grid(len(rows), m, True)
        if uv is None:
            v = np.concatenate([np.column_stack([np.vstack([plan(i), plan(i)[:1]]), np.append(z, z[0])]) for i, z in rows]); f = grid(len(rows), m + 1)
            uv = np.concatenate([np.column_stack([per, np.append(z, z[0])]) for i, z in rows])
        out.append(part(v, f, mat, uv))
    run = np.concatenate([[0], np.cumsum([math.dist(roll[i], roll[i + 1]) for i in range(n - 1)])])
    flat = np.concatenate([plan(s) for s in run])
    band([(i, zt - d) for i, d in roll], 'hull', flat)
    g0, g1 = zt - tall * .50, zt - tall * .70
    w = lambda z0, z1, k: [(.95 + .10 * math.sin(math.pi * t / k), z0 + (z1 - z0) * t / k) for t in range(k + 1)]
    k = 4 if q['fine'] else 1
    band(w(zt - .85, g0 + .05, k) + [(.93, g0 + .012), (.86, g0)], 'hull')
    band([(.86, g0), (.2, g0 - .02), (.1, g0 - .2), (.1, g1 + .2), (.2, g1 + .02), (.86, g1)], 'core')
    band([(.86, g1), (.93, g1 - .012)] + w(g1 - .05, zb + .85, max(1, k // 2)), 'hull')
    band([(i, zb + d) for i, d in roll[::-1]], 'hull', np.concatenate([plan(s) for s in run[::-1]]))
    # lights at the back of the groove
    def light(spans, mat):
        v, f = [], []
        for s0, s1 in spans:
            i0, i1 = int(s0 * m), int(s1 * m); k = len(v)
            for i in range(i0, i1 + 1):
                j = i % m; z = g1[j] + .36
                for o, y in ((.09, .05), (.15, .028), (.15, -.028), (.09, -.05)): v.append((*(EYE + (e[j] - o) * c[j]), z + y))
            f += [(k + i * 4 + t, k + i * 4 + 4 + t, k + i * 4 + 5 + t, k + i * 4 + 1 + t) for i in range(i1 - i0) for t in range(3)]
        out.append(part(v, f, mat, None, lambda p: (EYE[0] - p[0], EYE[1] - p[1], 0)))
    light(((.03, .17), (.30, .36), (.58, .78)), 'glow'); light(((.18, .29), (.38, .56), (.80, .98)), 'ribs')
    # and its vanes
    rnd = random.Random(9); v, f = [], []
    for i in range(0, m, q['skip']):
        if rnd.random() < .05: continue
        k = len(v); b = a[i] + .02
        for t in (0, .5, 1):
            z = (g0[i] - .03) * (1 - t) + (g1[i] + .03) * t; front = .80 - .28 * (1 - (2 * t - 1) ** 2)
            for o, s in ((.1, 1), (front, .4), (front, -.4), (.1, -1)):
                r = e[i] - o; x = b + (s * .025 + .15 * (o - .1)) / r; v.append((*(EYE + r * np.array((math.cos(x), math.sin(x)))), z))
        f += [(k + j * 4 + t, k + j * 4 + t + 1, k + j * 4 + t + 5, k + j * 4 + t + 4) for j in (0, 1) for t in range(3)]
    ob = part(v, f, 'ribs', [(math.hypot(p[0] - EYE[0], p[1] - EYE[1]), p[2]) for p in v], None)
    # an open blade: make its front edge look at the middle of the eye
    p = ob.data.polygons[1]; look = Vector((*(EYE - np.array(p.center[:2])), 0))
    if p.normal.dot(look) < 0: ob.data.flip_normals()
    out.append(ob)
    return out


# ---- the sandwich, torn -----------------------------------------------------------------------------------------------------------------------------

def comb(where, cells, h0, h1, pitch, mat='cells', wall=.86):
    """Open honeycomb: each cell a six-sided well from h0 (its mouth) down to h1. `cells` are lattice places (i, j); `where(xy, h)` puts them in the world."""
    have = set(cells); s = pitch / math.sqrt(3); v2, hh, uv, f = [], [], [], []
    corner = [np.array((s * math.cos(math.radians(60 * k + 30)), s * math.sin(math.radians(60 * k + 30)))) for k in range(6)]
    side = [(0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1), (1, 0)]      # the neighbour across corner k..k+1
    for i, j in sorted(have):
        c = lattice(i, j, pitch); n = len(v2)
        v2 += [c + p for p in corner] + [c + p * wall for p in corner] + [c + p * wall for p in corner]; hh += [h0] * 12 + [h1] * 6; uv += [c + p for p in corner] + [c + p * wall for p in corner] + [c + p * (wall - .7) for p in corner]
        for k in range(6):
            l = (k + 1) % 6
            f += [(n + k, n + l, n + 6 + l, n + 6 + k), (n + 6 + k, n + 6 + l, n + 12 + l, n + 12 + k)]
        for k in range(6):
            if (i + side[k][0], j + side[k][1]) in have: continue
            l = (k + 1) % 6; n = len(v2); v2 += [c + corner[k], c + corner[l], c + corner[l], c + corner[k]]; hh += [h0, h0, h1, h1]; uv += [c + corner[k], c + corner[l], c + corner[l] * 2.6, c + corner[k] * 2.6]; f.append((n, n + 3, n + 2, n + 1))
    if not f: return None
    v2 = np.array(v2); v = where(v2, np.array(hh))
    return part(v, f, mat, uv)


def lattice(i, j, pitch): return np.array(((i + j * .5) * pitch, j * pitch * .8660254))


def lattice_in(lo, hi, pitch, keep):
    out = []
    for j in range(int(lo[1] / pitch / .866) - 1, int(hi[1] / pitch / .866) + 2):
        for i in range(int(lo[0] / pitch - j * .5) - 1, int(hi[0] / pitch - j * .5) + 2):
            out.append((i, j))
    c = np.array([lattice(i, j, pitch) for i, j in out]); ok = keep(c) & (c >= lo).all(1) & (c <= hi).all(1)
    return [o for o, k in zip(out, ok) if k]


def slab(where, box, h0, h1, mats, n, seed, rag, pull=(0, 0, 0, 0), jag=.45):
    """A torn sheet: s, w in the box (s0, s1, w0, w1), from h0 (its outer face) to h1; ragged by `rag` metres, drawn in by `pull` at each side. mats: outer, inner, edge."""
    rnd = random.Random(seed); nu, nv = n; s0, s1, w0, w1 = box
    s0, s1, w0, w1 = s0 + pull[0], s1 - pull[1], w0 + pull[2], w1 - pull[3]
    bite = lambda k, amp: np.array([(rnd.uniform(-1, 1) * jag + (1 - jag) * noise.noise(Vector((i * .37, seed * 3.1, amp * 5))) * 1.6) * amp for i in range(k + 1)])
    U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')
    lo_s, hi_s, lo_w, hi_w = bite(nv, rag[0]), bite(nv, rag[1]), bite(nu, rag[2]), bite(nu, rag[3])
    S = s0 + (s1 - s0) * U + lo_s[None] * (1 - U) ** 2 + hi_s[None] * U ** 2
    W = w0 + (w1 - w0) * V + lo_w[:, None] * (1 - V) ** 2 + hi_w[:, None] * V ** 2
    p = np.column_stack([S.ravel(), W.ravel()]); m = nv + 1
    top, low = where(p, np.full(len(p), h0)), where(p, np.full(len(p), h1))
    g = grid(nu + 1, m)
    ring = [i * m for i in range(nu)] + [nu * m + j for j in range(nv)] + [i * m + nv for i in range(nu, 0, -1)] + [j for j in range(nv, 0, -1)]
    k = len(ring); e = [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(top[ring], axis=0), axis=1))])
    g = [x for a, b, c, d in g for x in ((a, b, c), (a, c, d))]          # the same diagonal on both faces: a thin sheet must not cross itself
    return [part(top, g, mats[0], p), part(low, [t[::-1] for t in g], mats[1], p),
            part(np.vstack([top[ring], low[ring]]), e, mats[2], np.column_stack([np.tile(along, 2), np.repeat([0, abs(h1 - h0)], k)]))]


def bent(base, into, up, turn, length, spread=1.0, sway=0.0, sign=1):
    """A sheet's bend: from the line base(w) it leaves along `into` and turns towards `up`, its angle turn(s) (radians) at s metres. Returns where((s, w), h): h goes in under the outer face."""
    into, up = np.asarray(into, float), np.asarray(up, float); fine = np.linspace(0, length * 1.8, 200); ds = fine[1]
    th = turn(fine); X = np.concatenate([[0], np.cumsum(np.cos(th[:-1]) * ds)]); Z = np.concatenate([[0], np.cumsum(np.sin(th[:-1]) * ds)])
    def where(p, h):
        s, w = np.maximum(p[:, 0], 0), p[:, 1]; b, mid = base(w)
        t = s / length; b = mid + (b - mid) * (1 + (spread - 1) * t)[:, None]
        x, z, a = np.interp(s, fine, X), np.interp(s, fine, Z), np.interp(s, fine, th)
        a = a + .10 * np.sin(w * 2.1 + s * 1.3)
        z = z + (sway * w * t + .05 * np.sin(w * 2.6) * t + .03 * np.sin(s * 3 + w * 4)) * np.cos(a); x = x - sway * w * t * np.sin(a)
        n = np.sin(a)[:, None] * into - np.cos(a)[:, None] * up            # in under the skin
        return b + x[:, None] * into + z[:, None] * up + n * np.asarray(h)[:, None]
    return where


def turned_right(obs, where):
    """Flip a sheet's faces if its outer one looks in: asked of the bend itself, at the middle of one face."""
    me = obs[0].data; f = me.polygons[len(me.polygons) // 2 + 1]; uv = me.uv_layers.active.data
    c = np.array([tuple(uv[i].uv) for i in f.loop_indices]).mean(0)[None]; d = where(c, np.array([.1])) - where(c, np.array([0.0]))
    if f.normal.dot(Vector(d[0])) > 0:
        for o in obs: o.data.flip_normals()
    return obs


def sheet(where, L, W, q, seed, core=(0, .3), mats=('hullburnt', 'hullburnt'), res=None, cells=True, squeeze=.8, rag=(0, .28, .16, .16), dense=.31):
    """A plate of the hull with its layers: skin, honeycomb torn back from the skin's edge, and what is left of the inner skin."""
    n = res or (max(4, round(L / .30)), max(4, round(W / .36))); d = CELL * squeeze; out = []
    out += turned_right(slab(where, (0, L, -W / 2, W / 2), 0, SKIN, (mats[0], mats[1], 'hullburnt'), n, seed, rag), where)
    if not cells: return out
    cut = L * core[1]                            # up to here the inner skin still covers the cells
    n2 = (max(2, n[0] // 3), max(3, n[1] * 2 // 3))
    if cut > .15:
        out += turned_right(slab(where, (core[0], cut, -W / 2, W / 2), SKIN + .002, SKIN + d, ('cells', 'cells', 'cells'), n2, seed + 1, (.0, .05, .05, .05), (0, 0, .12, .12)), where)
        out += turned_right(slab(where, (core[0], cut, -W / 2, W / 2), SKIN + d, SKIN + d + INNER, ('hullburnt', 'hullburnt', 'hullburnt'), n2, seed + 2, (0, .30, .16, .16), (0, -.06, .07, .1)), where)
    rnd = random.Random(seed + 5); edge = L * rnd.uniform(.72, .82)
    keep = lambda c: (c[:, 0] > cut + dense * .42) & (c[:, 0] < edge + .30 * wave(c, seed, .7)) & (np.abs(c[:, 1]) < W / 2 - .2 - .22 * np.abs(wave(c, seed + 1, .6)))
    c = comb(where, lattice_in(np.array((0, -W / 2)), np.array((L, W / 2)), dense, keep), SKIN + d, SKIN + .004, dense)
    if c:
        # the mouth looks away from the skin
        f = c.data.polygons[0]
        j = c.data.uv_layers.active.data[f.loop_start].uv; here = np.array([[j[0], j[1]]])
        inn = Vector(where(here, np.array([.1]))[0] - where(here, np.array([0.0]))[0])
        if f.normal.dot(inn) < 0: c.data.flip_normals()
        out.append(c)
    return out


# ---- the wounds -------------------------------------------------------------------------------------------------------------------------------------

def tub(side, loops, floor, ring, first=.012, mat='core'):
    """A dark closed hollow under a hole, so nobody sees through the hull: walls from the skin to `floor` metres in, then the floor."""
    outer = loops; mid = outer.mean(0); m = len(outer); rows = []
    for t in (first, .5, 1): rows.append(on(side, outer, 0) * (1, 1, 0) + np.column_stack([np.zeros((m, 2)), side * (skin(side, outer) - floor(outer) * t)]))
    for s in ring:
        p = mid + (outer - mid) * s; rows.append(np.column_stack([p, side * (skin(side, p) - floor(p) * (1 + .06 * math.sin(s * 9)))]))
    v = np.concatenate(rows); f = grid(len(rows), m, True); k = len(rows) * m
    v = np.vstack([v, [[*mid, side * (skin(side, mid)[0] - floor(mid[None])[0])]]]); f += [((len(rows) - 1) * m + i, (len(rows) - 1) * m + (i + 1) % m, k) for i in range(m)]
    wall = 2 * m
    return hk.join('part', [part(v, f[:wall], mat, None, lambda p: (*(mid - p[:2]), 0)), part(v, f[wall:], mat, None, lambda p: (0, 0, side))])


def rib(side, line, q, sag=None, shift=None, drop=.36, tall=.40, cell=1.0, seed=0):
    """A frame under the skin along a plan polyline: two flanges and a web with long holes. `sag(t)` metres down, `shift(t)` metres aside, t 0..1 along it."""
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); L = run[-1]
    if L < .5: return []
    at = lambda t: np.column_stack([np.interp(t * L, run, line[:, c]) for c in (0, 1)])
    sag, shift = sag or (lambda t: t * 0), shift or (lambda t: t * 0)
    def place(t, w, h):
        t = np.asarray(t, float); p = at(np.clip(t, 0, 1)); g = at(np.clip(t + .01, 0, 1)) - at(np.clip(t - .01, 0, 1)); g /= np.linalg.norm(g, axis=1, keepdims=True)
        n = np.column_stack([-g[:, 1], g[:, 0]]); tw = shift(t) * .5            # it lies over as it is pushed aside
        p2 = p + n * (np.asarray(w) * np.cos(tw) + np.asarray(h) * np.sin(tw) + shift(t))[:, None]
        return np.column_stack([p2, side * (skin(side, p) - drop - np.asarray(h) * np.cos(tw) + np.asarray(w) * np.sin(tw) - sag(t))])
    out = []; k = max(2, round(L / (.5 if q['fine'] else 1.6))); ts = np.linspace(0, 1, k + 1)
    for h0, h1, w in ((0, .03, .085), (tall - .03, tall, .07)):
        sec = [(-w, h0), (w, h0), (w, h1), (-w, h1)]
        v = np.concatenate([place(ts, np.full(k + 1, a), np.full(k + 1, b)) for a, b in sec]); m = k + 1
        f = [(c * m + i, ((c + 1) % 4) * m + i, ((c + 1) % 4) * m + i + 1, c * m + i + 1) for c in range(4) for i in range(k)] + [tuple(c * m for c in range(4)), tuple(c * m + k for c in (3, 2, 1, 0))]
        out.append(part(v, f, 'ribs', None, None, True))
    if not q['fine']: return out[:1]
    n = max(1, round(L / cell)); v, f = [], []
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n; k = len(v); y0, y1 = .03, tall - .03; ym = (y0 + y1) / 2
        rect = [(0, y0), (.5, y0), (1, y0), (1, ym), (1, y1), (.5, y1), (0, y1), (0, ym)]
        hole = [(.22, y0 + .09), (.5, y0 + .055), (.78, y0 + .09), (.86, ym), (.78, y1 - .09), (.5, y1 - .055), (.22, y1 - .09), (.14, ym)]
        for w in (-.0006, .0006):
            for x, y in rect + hole: v.append((t0 + (t1 - t0) * x, w, y))
        for c in range(8):
            d = (c + 1) % 8
            f += [(k + c, k + 8 + c, k + 8 + d), (k + c, k + 8 + d, k + d), (k + 16 + c, k + 16 + d, k + 24 + d), (k + 16 + c, k + 24 + d, k + 24 + c)]
    v = np.array(v); p = place(v[:, 0], v[:, 1], v[:, 2])
    # each leaf looks away from the other
    a, b, c = p[[q[0] for q in f]], p[[q[1] for q in f]], p[[q[2] for q in f]]; other = place(v[:, 0], v[:, 1] * -1, v[:, 2])[[q[0] for q in f]]
    f = [q if s <= 0 else q[::-1] for q, s in zip(f, (np.cross(b - a, c - a) * (other - a)).sum(1))]
    out.append(part(p, f, 'ribs', np.column_stack([v[:, 0] * L, v[:, 2]])))
    return out


def run_inside(line, loop):
    """The longest run of a polyline inside a loop."""
    ok = inside(line, loop); best, k = (0, 0), 0
    while k < len(ok):
        if ok[k]:
            j = k
            while j < len(ok) and ok[j]: j += 1
            if j - k > best[1] - best[0]: best = (k, j)
            k = j
        k += 1
    return line[best[0]:best[1]]


def gash(q):
    """The tear in the upper shell: skin edge, a ledge of open honeycomb, the inner skin's teeth, frames bent or cut, a dark hollow, and the plates curled out of it."""
    out = []; fine = q['fine']; n = len(TORN); rnd = random.Random(44); step = 1 if fine else 4
    slow = np.array([noise.noise(Vector((3.1 * math.cos(x), 3.1 * math.sin(x), 9))) for x in np.arange(n) * math.tau / n])
    ledge = .42 + .55 * slow                     # how far the honeycomb stands out past the skin
    torn, comb_edge = TORN[::step], gash_loop(np.maximum(ledge, .06), .10, seed=5)
    inner = gash_loop(np.maximum(ledge, .06) + .16, .20, seed=6)[::step]; m = len(torn)
    grow = lambda d: gash_loop(-d, 0)[::step]
    floor = lambda p: np.minimum(DEEP + .36 * thick(p), .5 * thick(p))       # the two hollows, above and below, must not meet
    def to_axis(c): d = GASH + ALONG * np.clip((c[:2] - GASH) @ ALONG, -5.5, 5.5) - c[:2]; return d / np.linalg.norm(d)
    # the skin's own thickness
    if fine: out.append(part(np.vstack([on(1, torn), on(1, torn, SKIN)]), grid(2, m, True), 'hullburnt', None, lambda c: (*to_axis(c), .0)))
    # inner skin, from under the outer one to its teeth, with a turned-down edge
    back = torn + (torn - GASH) / np.linalg.norm(torn - GASH, axis=1, keepdims=True) * .35
    lay = SKIN + CELL
    rows = [on(1, back, lay), on(1, torn * .4 + inner * .6, lay), on(1, inner, lay + .10), on(1, inner, lay + .10 + INNER)] if fine else [on(1, torn, .05), on(1, inner, lay)]
    out.append(part(np.concatenate(rows), grid(len(rows), m, True), 'hullburnt', None, lambda c: (*(to_axis(c) * .45), 1.0)))
    if fine:                                     # and its underside, for an eye low beside the hole
        out.append(part(np.vstack([on(1, inner, lay + .10 + INNER), on(1, torn * .5 + inner * .5, lay + .12)]), grid(2, m, True), 'hullburnt', None, lambda c: (0, 0, -1)))
        lo, hi = TORN.min(0) - .3, TORN.max(0) + .3
        keep = lambda c: (inside(c, TORN) | (loop_dist(c, TORN) < .13)) & ~inside(c, comb_edge)
        out.append(comb(lambda p, h: on(1, p, h), lattice_in(lo, hi, .25, keep), SKIN + .012, lay, .25))
    hollow = grow(.7); hollow *= np.minimum(1, 19.0 / np.linalg.norm(hollow, axis=1))[:, None]          # it must not come through into the channel
    out.append(tub(1, hollow, floor, (.6,) if fine else (.5,), .012 if fine else 0))
    # the frames follow the seams' turn
    for i, b in enumerate(np.linspace(arm(17.35), arm(21.35), 12)[:: 1 if fine else 4]):
        line = run_inside(on_disc(np.linspace(.15, .93, 160), b), hollow)
        if len(line) < 12: continue
        kind, seed = i % 5, i
        s, h = rnd.uniform(.15, .75), rnd.uniform(-.5, .5)
        if kind in (0, 2, 4) or not fine:
            out += rib(1, line, q, lambda t, s=s: s * np.sin(math.pi * np.clip(t, 0, 1)) ** 2, lambda t, h=h: h * np.sin(math.pi * np.clip(t, 0, 1)) ** 2)
        else:                                    # cut through: one end hangs in, the other was pulled up out of the hull
            c = rnd.uniform(.32, .5); k = int(len(line) * c); j = int(len(line) * (c + rnd.uniform(.1, .2)))
            out += rib(1, line[:k], q, lambda t, s=s: (.5 + s) * t ** 2.2, lambda t, h=h: h * 1.3 * t ** 2)
            out += rib(1, line[j:][::-1], q, lambda t, s=s, kind=kind: (-1.15 if kind == 3 else .7) * t ** 2.4, lambda t, h=h: -h * 1.6 * t ** 2)
    if fine:
        # lines of supply under the frames, along the tear
        for i in range(5):
            b = -1.25 + i * .3 + (.6 if i > 2 else 0); r = (.075, .05, .035, .06, .04)[i]
            a = np.linspace(-6.6, 6.6, 26); cut = (None, 1.5, None, -2.0, 3.2)[i]
            for lo, hi in (((-7, 7),) if cut is None else ((-7, cut), (cut + 1.3, 7))):
                k = a[(a >= lo) & (a <= hi)]
                if len(k) < 3: continue
                p = GASH + k[:, None] * ALONG + (b + .12 * np.sin(k * .8 + i) + .5 * np.sin(k * .55))[:, None] * ACROSS
                h = .86 + .1 * np.sin(k * 1.3 + i * 2) + .05 * i
                if cut is not None: free = np.clip(1 - np.abs(k - (cut if hi == cut else cut + 1.3)) / 1.6, 0, 1); h -= .75 * free ** 2 * (1 if i % 2 else -.4); p = p + (free ** 2 * .35)[:, None] * ACROSS
                out.append(hk.tube([Vector(x) for x in on(1, p, h)], r, 5, 'ribs' if i % 2 else 'core'))
    # the plates: (where round the tear 0..1, width, length, how far it turns in degrees, its first angle, sway)
    plates = [(.02, 3.1, 3.4, 172, 26, .10), (.115, 2.5, 2.7, 205, 34, -.16), (.215, 2.7, 2.2, 150, 22, .12), (.325, 2.0, 1.7, 190, 38, -.08), (.42, 1.7, 1.3, 120, 18, .2),
              (.905, 2.6, 2.9, 188, 30, .18), (.80, 2.4, 2.3, 140, 20, -.1), (.69, 1.9, 1.7, 200, 36, .1), (.585, 1.6, 1.4, 112, 24, -.2), (.505, 1.9, 1.5, -78, -20, .1)]
    for i, (at, W, L, turn, first, sway) in enumerate(plates):
        j = round(at * n) % n; seg = np.linalg.norm(np.diff(np.vstack([TORN, TORN[:1]]), axis=0), axis=1); c = np.array([TORN[(j + d) % n] for d in range(-60, 61)])
        run = np.concatenate([[0], np.cumsum([seg[(j + d) % n] for d in range(-60, 60)])]); run -= run[60]
        # the tear's teeth are too wild for a hinge: a plate bends along a smoothed line that starts just under the skin
        smoothc = np.array([c[max(0, k - 4):k + 5].mean(0) for k in range(len(c))]); o = smoothc[60]
        ch = np.array([np.interp(W / 2, run, smoothc[:, d]) - np.interp(-W / 2, run, smoothc[:, d]) for d in (0, 1)]); ch /= np.linalg.norm(ch)
        into = np.array((-ch[1], ch[0])); into = into if into @ (GASH + ALONG * np.clip((o - GASH) @ ALONG, -4.5, 4.5) - o) > 0 else -into
        way = 1 if into @ np.array((-ch[1], ch[0])) > 0 else -1
        def base(w, run=run, smoothc=smoothc, o=o, into=into):
            p = np.column_stack([np.interp(w, run, smoothc[:, d]) for d in (0, 1)]) - into * .10
            z = on(1, p, -.012); mid = on(1, o[None], -.012)[0]
            return z, mid
        a0, a1 = math.radians(first), math.radians(turn)
        where = bent(base, (*into, 0), (0, 0, 1), lambda s, a0=a0, a1=a1, L=L: a0 + (a1 - a0) * np.clip(s / L, 0, 1.2) ** .85, L, (.5, .72, .62, .85, .6, .55, .8, .66, .9, .8)[i], sway)
        out += sheet(where, L, W, q, 100 + i * 7, core=(.12, .22 if i % 3 else .5), cells=fine, res=None if fine else (4, 2), rag=(0, .20 * L, .24, .24) if fine else (0, .2, .1, .1))
    return out


def bays(q):
    """The panels off the underside: a stepped frame round each hole, structure and lines of supply inside, one panel hanging by an edge and one peeled at a corner."""
    out = []; fine = q['fine']; rnd = random.Random(71)
    floor = lambda p: np.minimum(DEEP + .33 * thick(p), .48 * thick(p))
    for i, b in enumerate(BAYS):
        loop = bay_loop(b, step=q['loop']); m = len(loop); mid = loop.mean(0); face = lambda c, mid=mid: (*(mid - c[:2]), -.6)
        if fine:
            ins = lambda d, b=b: bay_loop(b, d, q['loop'])
            rag = lambda d, j, b=b: bay_loop(b, d, q['loop'], j)
            out.append(part(np.vstack([on(-1, loop), on(-1, loop, SKIN + .02), on(-1, ins(.14), SKIN + .02)]), grid(3, m, True), 'hullburnt', None, face))
            out.append(part(np.vstack([on(-1, ins(.14), SKIN + .02), on(-1, rag(.17, .03), SKIN + CELL)]), grid(2, m, True), 'cells', None, face))
            out.append(part(np.vstack([on(-1, rag(.17, .03), SKIN + CELL), on(-1, rag(.26, .12), DEEP - .03), on(-1, rag(.26, .12), DEEP + .02)]), grid(3, m, True), 'ribs', None, face))
        hollow = mid + (loop - mid) * (1.14 if fine else 1.0); out.append(tub(-1, hollow, floor, (.8, .45) if fine else (.5,), .012 if fine else 0))
        k0, k1 = b['k']
        for j, k in enumerate(np.linspace(k0 + .16, k1 - .16, 4 if fine else 2)):
            line = run_inside(on_disc(np.linspace(b['u'][0] - .06, b['u'][1] + .06, 60), arm(k)), hollow)
            s = rnd.uniform(-.02, .05) - (.30 if (i, j) == (0, 2) else 0)
            out += rib(-1, line, q, lambda t, s=s: s * np.sin(math.pi * np.clip(t, 0, 1)), lambda t, s=s: s * 1.2 * np.sin(math.pi * np.clip(t, 0, 1)), drop=.38, cell=1.1)
        if not fine: continue
        u0, u1 = b['u']
        for j in range(6):                       # across the frames, in a flat bundle, on the near side of them where a passer sees it
            u = u0 + (u1 - u0) * (.30 + .055 * j + (.22 if j > 3 else 0)); r = (.06, .035, .035, .05, .08, .03)[j]
            ks = np.linspace(k0 - .02, k1 + .02, 13); p = on_disc(u + .006 * np.sin(ks * 9 + j), arm(1) * ks)
            h = .90 + .05 * np.sin(np.linspace(0, 7, 13) + j) + (.06 if j % 2 else 0)
            if j == 1 or (j == 4 and i == 1):   # broken: it hangs out of the bay
                keep = 7 + i; p, h = p[:keep], h[:keep].copy(); o = on(-1, p, h); g = o[-1] - o[-2]; g /= np.linalg.norm(g); tail = [o[-1] + g * .25 + np.array((0, 0, -.12))]
                for d in range(6): tail.append(tail[-1] + g * .16 * .55 ** d + np.array((.03 * math.sin(d * 2), .02, -.27)))
                pts = [*o, *tail]
            else: pts = [*on(-1, p, h)]
            out.append(hk.tube([Vector(x) for x in pts], r, 5, 'ribs' if j % 3 else 'core'))
        for j in range(3):                       # sealed vessels between the frames
            u, k = u0 + (u1 - u0) * (.72 + .05 * j), k0 + .33 + .17 * 2 * j
            if k > k1 - .1: continue
            c = on(-1, on_disc(u, arm(k))[None], 1.02)[0]; prof = [(0, -.42), (.12, -.40), (.19, -.30), (.2, 0), (.19, .30), (.12, .40), (0, .42)]
            d = on_disc(u + .03, arm(k)) - on_disc(u - .03, arm(k)); ob = hk.lathe(prof, 8, 'core' if j == 1 else 'ribs')
            ob.data.transform(Vector((*d, 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4()); ob.data.transform(Matrix.Translation(c)); out.append(ob)
    # the hanging panel: hinged on the seam nearer the eye, its own shape kept, bowed by its weight
    def hinged(b, edge, angle, bow, trim, seed, L=None):
        k0, k1 = (arm(x) for x in b['k']); u0, u1 = b['u']; far = edge > 0
        W = np.linalg.norm(on_disc((u0 + u1) / 2, k1) - on_disc((u0 + u1) / 2, k0)) - .06; full = np.linalg.norm(on_disc(u1, (k0 + k1) / 2) - on_disc(u0, (k0 + k1) / 2)) - .05; L = L or full
        ue = u0 if not far else u1
        def base(w):
            t = .5 + w / W; p = on_disc(ue, k0 + (k1 - k0) * np.clip(t, -.1, 1.1)); return on(-1, p, .0), on(-1, on_disc(ue, (k0 + k1) / 2)[None], .0)[0]
        d = on_disc(u1 if not far else u0, (k0 + k1) / 2) - on_disc(ue, (k0 + k1) / 2); d /= np.linalg.norm(d)
        where = bent(base, (*d, 0), (0, 0, -1), lambda s: math.radians(angle) + math.radians(bow) * np.clip(s / full, 0, 1.2) ** 1.5, full, 1.12 if not far else .9, .06)
        return sheet(where, L, W, q, seed, core=(.1, .62), mats=('hull', 'hullburnt'), cells=fine, res=(9, 8) if fine else (3, 2), rag=(0, .05, .03, .03) if trim else (0, .35, .1, .2), squeeze=.7)
    out += hinged(BAYS[1], -1, 30, 18, True, 300)
    out += hinged(BAYS[2], 1, 12, 95, False, 320, L=1.5)
    return out


# ---- the loose plates -------------------------------------------------------------------------------------------------------------------------------

def loose(name, L, W, turn, first, over, seed, sway, cover, dense):
    """A plate torn off and lying on the ground: `over` puts its smooth face up."""
    q = dict(fine=True); base = lambda w: (np.column_stack([w * 0, w, w * 0]), np.zeros(3))
    where = bent(base, (1, 0, 0), (0, 0, 1), lambda s: math.radians(first) + math.radians(turn) * np.clip(s / L, 0, 1.2) ** 1.8, L, .8, sway)
    n = (11, 9)
    ob = hk.join(name, sheet(where, L, W, q, seed, core=(.15, cover), res=n, rag=(.4, .6, .3, .35), dense=dense))
    m = hk.turned(180 if over else 0) if over else hk.turned(4, -3, 0); ob.data.transform(m)
    c = np.array([tuple(v.co) for v in ob.data.vertices]); mid = (c.min(0) + c.max(0)) / 2
    ob.data.transform(Matrix.Translation((-mid[0], -mid[1], -np.percentile(c[:, 2], 1))))
    shade(ob)
    return hk.bake_masks(ob, stains=[dict(at=(-L * .5, y, 0), width=.5, length=L * 1.1, dir=(1, 0, .1), strength=.9) for y in (-W * .3, .1, W * .35)])


# ---- all of it --------------------------------------------------------------------------------------------------------------------------------------

NEAR = dict(fine=True, seams=True, rim=.8, crush=.26, back=2.2, free=1.1, vane=.61, eye=72, loop=.3, light=.8, skip=2, slot=SLOT_R)
FAR = dict(fine=False, seams=False, rim=1.9, crush=.75, back=4.5, free=3.0, vane=1.9, eye=30, loop=1.4, light=3, skip=3, slot=(22.0, 21.9, 19.9))


def scorch():
    """Where it burned: round the tear, dragged on in long tongues the way the rock went, and in from the crumpled rim."""
    rnd = random.Random(55); out = []; at = lambda a, b: (*(GASH + a * ALONG + b * ACROSS), 2.2); d = (*ALONG, 0)
    for _ in range(34):
        b = rnd.gauss(0, 1.5); out.append(dict(at=at(rnd.uniform(1, 6), b), width=rnd.uniform(.14, .6), length=rnd.uniform(9, 24), dir=d, strength=rnd.uniform(.6, 1)))
    out.append(dict(at=at(2, 0), width=2.5, length=17, dir=d, strength=.8))
    for a in np.linspace(-6, 6, 9):
        for s in (-1, 1): out.append(dict(at=at(a, 0), width=1.3, length=rnd.uniform(4, 6.4), dir=(*(ACROSS * s), 0), strength=rnd.uniform(.75, 1)))
    out.append(dict(at=at(-3, 0), width=2.2, length=8, dir=(*-ALONG, 0), strength=.95))
    for _ in range(13):
        a = HIT + rnd.uniform(-5.5, 5.5) / R; out.append(dict(at=(22.3 * math.cos(a), 22.3 * math.sin(a), 0), width=rnd.uniform(.5, 1.2), length=rnd.uniform(3, 6.5), dir=(-math.cos(a), -math.sin(a), 0), strength=rnd.uniform(.6, 1)))
    return out


def craft(name, q):
    ang = rim_angles(q); eye_a = np.arange(q['eye']) * math.tau / q['eye']; count = {}
    parts = []
    for key, make in (('upper', lambda: shell(1, q, ang, eye_a)), ('lower', lambda: shell(-1, q, ang, eye_a)), ('rim', lambda: rim(q, ang)), ('vanes', lambda: vanes(q)),
                      ('lights', lambda: rim_lights(q)), ('eye', lambda: throat(q, eye_a)), ('gash', lambda: gash(q)), ('bays', lambda: bays(q))):
        got = [p for p in make() if p]; count[key] = sum(map(hk.triangles, got)); parts += got
    print('CRAFT', name, count)
    ob = deform(hk.join(name, parts))
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(ob.data); bm.free()
    shade(ob)
    hk.bake_masks(ob, ground=False, stains=scorch(), rays=q.get('rays', 64))
    # soot lies in streaks and patches, not in clean ovals
    me = ob.data; col = me.color_attributes[hk.MASKS]; c = np.zeros(len(me.loops) * 4, np.float32); col.data.foreach_get('color', c); c = c.reshape(-1, 4)
    vi = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', vi)
    low = np.ones(len(me.vertices)); np.minimum.at(low, vi, c[:, 1]); c[:, 1] = low[vi]      # one value to a point, or the file carries it twice
    # a seam's wear would smear over the wide triangles beside it: the skin keeps wear at the rim's edge only
    slot = np.array([m.name == 'hull' for m in me.materials])[np.repeat([f.material_index for f in me.polygons], [f.loop_total for f in me.polygons])]
    co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); r = np.hypot(co[:, 0], co[:, 1])
    skins = np.zeros(len(me.vertices), bool); skins[vi[slot]] = True; low = np.where(skins, .6 * smooth((r - 21.8) / .2), low); c[:, 1] = low[vi]
    k = np.array([.5 + .5 * noise.noise(Vector((v.co.dot(Vector((*ACROSS, 0))) * 1.7, v.co.dot(Vector((*ALONG, 0))) * .28, 1))) + .35 * noise.noise(v.co * .9) for v in me.vertices])
    c[:, 2] = 1 - (1 - np.clip(c[:, 2] * (.55 + 1.5 * np.clip(k, 0, 1.2))[vi], 0, 1)) ** 2.1; col.data.foreach_set('color', c.ravel())
    return ob


def main():
    out = hk.args()[0]
    hk.reset()
    obs = [craft('craft', NEAR), craft('craft_far', FAR),
           loose('plate_a', 4.6, 2.9, 92, 2, False, 501, .10, .45, .38), loose('plate_b', 3.4, 2.4, 96, -34, True, 540, -.08, .38, .31), loose('plate_c', 2.4, 1.9, 58, 0, False, 577, .16, .3, .26)]
    hk.export_glb(obs, os.path.join(out, 'craft.glb'))


if __name__ == '__main__': main()

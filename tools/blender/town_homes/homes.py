# tools/blender/town_homes/homes.py: FIVE MINERS' HOUSES, each after a photograph of one in Tonopah or Bisbee, and the sheet they and their yards wear (_panels.py). app/home/world/areas/town_streets/ stands them.
#   node tools/hub-assets.cjs town_homes        writes homes.glb, homes_c.dds, homes_n.dds        (HUB_ONLY=shapes leaves the sheet as it is)
#   stone    cut stone under a hip roof with a dormer, a deep porch round two of its sides        boards   a plain gable to the street, its way in through a lean-to at the side
#   glazed   a wide hip on rafter ends, a glazed porch across half its front                      wing     a steep gable and beside it a lower wing with its porch
#   bungalow a low gable on braces, a small gabled porch
# Two nodes each: <name>, what stands at any distance, and <name>_fine, what is seen from near only: sashes, bars of a rail, rafter ends, mouldings.
# The frame is the world's: x to the right seen from the street, y up from the yard, z to the street; the front wall stands in z 0. Every face lies on a panel of the sheet, in metres. COLOR_0 says the rest:
#   red how open the sky is there; green which paint it takes, SLOT / 15; blue a window's number / 15. Walls lie on `laps` and roofs on `shingle`: a house of another kind has its uv moved to that panel (cloth.js)
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), HERE]
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import hubkit as hk
import _panels
from _panels import PANELS

SLOT = dict(own=0, wall=1, trim=2, door=3, roof=4, glass=5, bulb=6, stone=7)
FLOOR, TOP = .55, 3.3
rnd = random.Random(3)
place = lambda name, u, v: ((PANELS[name][0] + 1.5 + (PANELS[name][2] - 3) * min(1, max(0, u / PANELS[name][4]))) / 2048, 1 - (PANELS[name][1] + 1.5 + (PANELS[name][3] - 3) * (1 - min(1, max(0, v / PANELS[name][5])))) / 2048)


class Shape:
    """Faces for the two nodes of a house, and where the hand stands (a stack of frames)."""
    def __init__(self): self.sets = {False: ([], [], [], [], []), True: ([], [], [], [], [])}; self.mass = []; self.thin = 0; self.m = [Matrix()]; self.fine = False
    def at(self, x=0, y=0, z=0, turn=0, side=None):
        """with h.at(...): what is made inside stands there. turn: degrees about the upright."""
        self.next = self.m[-1] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Y'); return self
    def __enter__(self): self.m.append(self.next)
    def __exit__(self, *_): self.m.pop()

    def face(self, pts, uv, slot, n=0, open_=None):
        V, F, U, S, N = self.sets[self.fine]; o = len(V); V += [self.m[-1] @ Vector(p) for p in pts]; F.append(tuple(range(o, o + len(pts)))); U.append(uv); S.append(SLOT[slot]); N.append(n)
        if not self.thin and slot != 'glass': self.mass.append(V[o:])

    def flat(self, panel, slot, corners, u0=0.0, v0=0.0, holes=(), cell=1.6, rows=(), turn=False):
        """A flat piece on a panel: its corners in turn against the clock seen from outside, the first two its lower edge. holes: (u0, v0, u1, v1) left out. u0, v0: where on the panel its first corner lies."""
        q = [Vector(c) for c in corners]; u = (q[1] - q[0]).normalized(); nor = Vector((0, 0, 0))
        for a, b in zip(q, q[1:] + q[:1]): nor += (a - q[0]).cross(b - q[0])
        v = nor.normalized().cross(u); line = [((p - q[0]).dot(u), (p - q[0]).dot(v)) for p in q]; W, H, up = PANELS[panel][4:7]
        if turn: W, H = H, W
        lo, hi = [min(p[k] for p in line) for k in (0, 1)], [max(p[k] for p in line) for k in (0, 1)]
        def cut(a, b, off, size, more, most):
            seams = {round(k * size - off, 5) for k in range(math.floor((a + off) / size), math.ceil((b + off) / size) + 1)} | {round(m, 5) for m in more}; l = sorted({round(a, 5), round(b, 5)} | {s for s in seams if a + .004 < s < b - .004}); full = [l[0]]
            for s in l[1:]: k = max(1, math.ceil((s - full[-1]) / most - 1e-3)); p = full[-1]; full += [p + (s - p) * i / k for i in range(1, k + 1)]
            return full
        us, vs = cut(lo[0], hi[0], u0, W, [x for h in holes for x in (h[0], h[2])], cell), cut(lo[1], hi[1], v0, H, [x for h in holes for x in (h[1], h[3])] + list(rows), cell)
        for a, b in zip(us, us[1:]):
            for c, d in zip(vs, vs[1:]):
                mid = ((a + b) / 2, (c + d) / 2)
                if any(h[0] < mid[0] < h[2] and h[1] < mid[1] < h[3] for h in holes): continue
                pts = clip(line, a, b, c, d)
                if len(pts) < 3: continue
                ku, kv = math.floor((mid[0] + u0) / W), math.floor((mid[1] + v0) / H); uv = []
                for x, y in pts:
                    s, t = x + u0 - ku * W, y + v0 - kv * H; s = W - s if ku % 2 else s; t = H - t if kv % 2 and not up else t; uv.append(place(panel, t, s) if turn else place(panel, s, t))
                self.face([q[0] + u * x + v * y for x, y in pts], uv, slot)
        return self

    def stick(self, a, b, w, t, slot='trim', panel='fair', up=(0, 1, 0), faces='flrb', ends=False):
        """A sawn piece from a to b, w wide along `up` and t thick across it; a to b runs along the middle. faces: f(ront: right hand of up x along) b l(ower) r (upper)."""
        a, b, up = Vector(a), Vector(b), Vector(up); d = (b - a).normalized(); side = d.cross(up).normalized(); up = side.cross(d).normalized()
        if 'b' not in faces and side.z < -.1: side, up = -side, -up   # one that has no back shows its front
        L = (b - a).length; s = rnd.random() * 2.2; H = PANELS[panel][5]
        c = {(i, j): side * (i * t / 2) + up * (j * w / 2) for i in (-1, 1) for j in (-1, 1)}; self.thin += 1; big = max(w, t) > H and H <= .2
        for f, (p, q), size in (('f', ((1, -1), (1, 1)), w), ('b', ((-1, 1), (-1, -1)), w), ('l', ((-1, -1), (1, -1)), t), ('r', ((1, 1), (-1, 1)), t)):
            if f not in faces: continue
            pts = [a + c[p], b + c[p], b + c[q], a + c[q]]
            if size <= H - .004 or not big: self.flat(panel, slot, pts, s, (0 if size > H - .02 else rnd.uniform(.005, H - size - .005)), cell=9)
            else: self.long(panel, slot, pts, L, s)
        if ends:
            for e, o in ((a, 1), (b, -1)): pts = [e + c[k] for k in ((-1, -1), (-1, 1), (1, 1), (1, -1))]; self.face(pts if o > 0 else pts[::-1], [place(panel, .4 + .1 * i, .05 + .1 * j) for i, j in ((0, 0), (0, 1), (1, 1), (1, 0))], slot)
        self.thin -= 1

    def long(self, panel, slot, pts, L, s):
        """A face wider than its strip: the strip drawn wider."""
        n = max(1, math.ceil(L / 3.0)); p = [Vector(q) for q in pts]
        for i in range(n):
            f, g = i / n, (i + 1) / n; a, b = (.1, .1 + min(3, L / n)); a, b = (b, a) if i % 2 else (a, b); self.face([p[0].lerp(p[1], f), p[0].lerp(p[1], g), p[3].lerp(p[2], g), p[3].lerp(p[2], f)], [place(panel, a, .01), place(panel, b, .01), place(panel, b, .19), place(panel, a, .19)], slot)

    def box(self, x0, x1, y0, y1, z0, z1, panel, slot='own', faces='flrt'):
        for f, pts in dict(f=[(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], b=[(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], l=[(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], r=[(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], t=[(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], u=[(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]).items():
            if f in faces: self.flat(panel, slot, pts, rnd.random(), 0)


def clip(line, a, b, c, d):
    out = line
    for k, at, s in ((0, a, 1), (0, b, -1), (1, c, 1), (1, d, -1)):
        src, out = out, []
        for p, q in zip(src, src[1:] + src[:1]):
            f, g = s * (p[k] - at), s * (q[k] - at)
            if f >= -1e-7: out.append(p)
            if (f > 1e-7 and g < -1e-7) or (f < -1e-7 and g > 1e-7): t = f / (f - g); out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        if len(out) < 3: return []
    pts = [p for i, p in enumerate(out) if math.dist(p, out[i - 1]) > 1e-4]; area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])); return pts if area > 2e-5 else []


# ---- what every house has ----
def window(h, x, y, w, t, n, sashes=1, plain=False):
    """In a wall in the plane z 0, x its middle, y its sill: casing, sill, the pane set back 7 cm; from near the sash's own frame and its bars."""
    a, b, back = x - w / 2, x + w / 2, -.07
    for s, e in ((a, 1), (b, -1)): h.stick((s - e * .055, y - .02, .014), (s - e * .055, y + t, .014), .11, .032, faces='flr', up=(e, 0, 0))
    h.stick((a - .15, y + t + .065, .02), (b + .15, y + t + .065, .02), .13, .045, faces='flr', ends=True); h.stick((a - .15, y - .045, .03), (b + .15, y - .045, .03), .05, .13, faces='flrb', ends=True)
    for p in ([(a, y, .03), (a, y, back), (a, y + t, back), (a, y + t, .03)], [(b, y, back), (b, y, .03), (b, y + t, .03), (b, y + t, back)], [(a, y + t, .03), (a, y + t, back), (b, y + t, back), (b, y + t, .03)], [(b, y, .03), (b, y, back), (a, y, back), (a, y, .03)]): h.flat('fair', 'trim', p, .3, .01, cell=9)
    W = w / sashes
    for i in range(sashes):
        l, r = a + i * W, a + (i + 1) * W; h.face([(l, y, back), (r, y, back), (r, y + t, back), (l, y + t, back)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'glass', n + i)
        was, h.fine = h.fine, True; g = .045
        for s in (l + g / 2, r - g / 2): h.stick((s, y, back + .02), (s, y + t, back + .02), g + .012, .03, faces='flr', up=(1, 0, 0))
        for v, k in ((y + .035, .07), (y + t - .025, .05), (y + t * .52, .042)): h.stick((l, v, back + .021), (r, v, back + .021), k, .034, faces='flr')
        h.fine = was
    if not plain: was, h.fine = h.fine, True; h.stick((a - .19, y + t + .145, .035), (b + .19, y + t + .145, .035), .03, .085, faces='flrb', ends=True); h.fine = was


def door(h, x, y=FLOOR, panel='door', lit=True):
    a, b, t = x - .46, x + .46, 2.05; h.flat(panel, 'door', [(a, y, -.05), (b, y, -.05), (b, y + 2.0, -.05), (a, y + 2.0, -.05)], .04, 0, cell=9)
    for s, e in ((a, 1), (b, -1)): h.stick((s - e * .055, y, .014), (s - e * .055, y + t, .014), .11, .032, faces='flr', up=(e, 0, 0)); p = [(s, y, .03), (s, y, -.05), (s, y + t, -.05), (s, y + t, .03)]; h.flat('fair', 'trim', p if e > 0 else [p[1], p[0], p[3], p[2]], .3, .01, cell=9)
    h.stick((a - .15, y + t + .02, .02), (b + .15, y + t + .02, .02), .14, .10, faces='flrb', ends=True); h.stick((a - .1, y + .012, .04), (b + .1, y + .012, .04), .03, .17, 'own', 'grey', faces='flr')
    if panel == 'door': h.face([(x - .33, y + 1.05, -.04), (x + .33, y + 1.05, -.04), (x + .33, y + 1.84, -.04), (x - .33, y + 1.84, -.04)], [(0, .52), (1, .52), (1, 1), (0, 1)], 'glass', 0 if lit else 15)
    if lit: s = x + .78; h.box(s - .05, s + .05, y + 1.86, y + 1.99, .02, .12, 'fair', 'bulb', 'flru'); h.stick((s, y + 2.02, .07), (s, y + 2.05, .07), .2, .2, up=(0, 0, 1), faces='flrb', ends=True, panel='worn')


def wall(h, L, y0, y1, windows=(), doors=(), peak=0.0, low=True, panel='laps', corner=True, u0=None):
    """A wall in the plane z 0 from x -L/2 to L/2, looking to +z. peak: how high a gable stands on it. windows: (x, y, w, h, n[, sashes]); doors: (x[, panel, lit])."""
    u0 = rnd.random() * 4 if u0 is None else u0; holes = [(x - w / 2 + L / 2, y - y0, x + w / 2 + L / 2, y + t - y0) for x, y, w, t, *_ in windows] + [(d[0] - .46 + L / 2, FLOOR - y0, d[0] + .46 + L / 2, FLOOR + 2.05 - y0) for d in doors]
    h.flat(panel, 'wall', [(-L / 2, y0, 0), (L / 2, y0, 0), (L / 2, y1, 0), (-L / 2, y1, 0)], u0, max(0, y0 - FLOOR + .1), holes, 4.4, (.5, y1 - y0 - .45))
    if low: h.flat('yardstone', 'stone', [(-L / 2 - .03, -.2, .04), (L / 2 + .03, -.2, .04), (L / 2 + .03, y0, .04), (-L / 2 - .03, y0, .04)], u0, 0, cell=3.2); h.flat('yardstone', 'stone', [(-L / 2 - .03, y0, .04), (L / 2 + .03, y0, .04), (L / 2 + .03, y0, 0), (-L / 2 - .03, y0, 0)], u0, .7, cell=9)
    if peak: h.flat(panel, 'wall', [(-L / 2, y1, 0), (L / 2, y1, 0), (0, y1 + peak, 0)], u0, .9, cell=4.4)
    if corner:
        for e in (-1, 1): h.stick((e * (L / 2 - .05), y0, .012), (e * (L / 2 - .05), y1, .012), .12, .028, faces='flr', up=(1, 0, 0))
    for x, y, w, t, n, *s in windows: window(h, x, y, w, t, n, *s)
    for d in doors: door(h, d[0], FLOOR, *d[1:])


def slope(h, pts, u0=None, under=True, thick=.09):
    """One side of a roof, its lower edge first; under it the boards one sees from the porch."""
    h.flat('shingle', 'roof', pts, rnd.random() * 4 if u0 is None else u0, 0, cell=4.1)
    if under: q = [Vector(p) - Vector((0, thick, 0)) for p in pts]; h.flat('bead', 'trim', [q[1], q[0], *q[:1:-1]], 0, 0, cell=4.8)


def fascia(h, a, b, w=.17): h.stick(Vector(a) - Vector((0, w / 2 - .02, 0)), Vector(b) - Vector((0, w / 2 - .02, 0)), w, .035, faces='flrb', ends=True)


def tails(h, a, b, inward, gap=.62, size=(.10, .055), long_=.55, drop=.10):
    """The rafters' ends under an eave from a to b; inward: the way the roof goes up from there."""
    a, b, d = Vector(a), Vector(b), Vector(inward).normalized(); n = max(1, round((b - a).length / gap)); was, h.fine = h.fine, True
    for i in range(n + 1): p = a.lerp(b, (i + .15) / (n + .3)) - Vector((0, drop + size[0] / 2, 0)); h.stick(p - d * .03, p + d * long_, size[0], size[1], faces='flb', ends=True)
    h.fine = was


def gable(h, half, z0, z1, top, rise, eave=.45, rake=.4, under=True, ends=True, tail=True):
    """Two slopes over walls at x -half and half, the ridge along z from z1 (front) to z0 (back)."""
    k = rise / half; X, low, up = half + eave, top - k * eave + .06, top + rise + .06; f, g = z1 + rake, z0 - rake
    slope(h, [(X, low, f), (X, low, g), (0, up, g), (0, up, f)], under=under); slope(h, [(-X, low, g), (-X, low, f), (0, up, f), (0, up, g)], under=under)
    for e in (1, -1):
        fascia(h, (e * X, low, f if e > 0 else g), (e * X, low, g if e > 0 else f), .13)
        if tail: tails(h, (e * (X - .02), low, z1), (e * (X - .02), low, z0), (-e, k, 0))
        for z, s in ((f, 1), (g, -1)):
            if ends: a, b = Vector((e * X, low - .055, z)), Vector((0, up - .055, z)); a, b = (a, b) if e * s < 0 else (b, a); h.stick(a, b, .19, .04, faces='flrb')
    h.stick((0, up + .015, g), (0, up + .015, f), .05, .24, 'roof', 'worn', faces='flr', ends=True)


def hip(h, a, b, zc, top, rise, ridge, eave=.5, tail=False, under=True):
    """Four slopes over a house 2a wide and 2b deep about z zc; ridge: half its length, along z (or, less than nought, along x)."""
    X, Z = a + eave, b + eave; y = top - rise * eave / a + .06; u = y + rise * (X / a); A, B, C, D = (-X, y, zc + Z), (X, y, zc + Z), (X, y, zc - Z), (-X, y, zc - Z)
    P, Q = ((0, u, zc + ridge), (0, u, zc - ridge)) if ridge >= 0 else ((-ridge, u, zc), (ridge, u, zc))   # P: right/front end, Q: left/back
    for f in ([[A, B, P], [B, C, Q, P], [C, D, Q], [D, A, P, Q]] if ridge >= 0 else [[A, B, P, Q], [B, C, P], [C, D, Q, P], [D, A, Q]]): slope(h, f, under=False)
    if under: h.flat('bead', 'trim', [(-X, y - .1, zc - Z), (X, y - .1, zc - Z), (X, y - .1, zc + Z), (-X, y - .1, zc + Z)], 0, 0, cell=9, holes=[(eave + .1, eave + .1, 2 * X - eave - .1, 2 * Z - eave - .1)])
    for p, q in ((A, B), (B, C), (C, D), (D, A)):
        fascia(h, p, q); m = (Vector(p) + Vector(q)) / 2; d = Vector((0, 0, zc)) - Vector((m.x, 0, m.z))
        if tail: tails(h, Vector(p).lerp(Vector(q), .07), Vector(p).lerp(Vector(q), .93), (d.x, 0, d.z) if abs(d.x) > abs(d.z) and p[0] == q[0] else (0, 0, d.z) if p[2] == q[2] else (d.x, 0, 0), .75, (.13, .07), .5, .08)
    was, h.fine = h.fine, False
    for p, q in (((A, Q if ridge < 0 else P), (B, P), (C, P if ridge < 0 else Q), (D, Q), (Q, P))): h.stick(Vector(p) + Vector((0, .02, 0)), Vector(q) + Vector((0, .02, 0)), .04, .22, 'roof', 'worn', faces='flr')
    h.fine = was; return y, u


def post(h, x, z, y0, y1, w=.13, square=True):
    h.stick((x, y0, z), (x, y1, z), w, w, up=(1, 0, 0)); was, h.fine = h.fine, True
    for y, k in ((y0 + .10, .05), (y1 - .07, .06)): h.box(x - w / 2 - k / 2, x + w / 2 + k / 2, y - .10 if y < y1 - 1 else y - .02, y + .02 if y < y1 - 1 else y + .07, z - w / 2 - k / 2, z + w / 2 + k / 2, 'fair', 'trim', 'flrbtu')
    h.fine = was


def rail(h, a, b, y=FLOOR):
    """A rail between two posts, its bars seen from near."""
    a, b = Vector((a[0], y, a[1])), Vector((b[0], y, b[1])); u = Vector((0, 1, 0)); L = (b - a).length
    if L < .35: return
    for q, w, t in ((.12, .06, .045), (.82, .05, .09)): h.stick(a + u * q, b + u * q, w, t, faces='flrb')
    was, h.fine = h.fine, True; n = max(2, round(L / .15))
    for i in range(1, n): p = a.lerp(b, i / n); h.stick(p + u * .14, p + u * .80, .035, .035, faces='flrb', up=(b - a))
    h.fine = was


def deck(h, x0, x1, z0, z1, y=FLOOR, open_='flr'):
    """A porch's floor, its edge, the lattice under it."""
    h.flat('floor', 'own', [(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], 0, 0, cell=2.4); q = y - .13
    for f, a, b in (('f', (x0, z1), (x1, z1)), ('r', (x1, z1), (x1, z0)), ('l', (x0, z0), (x0, z1)), ('b', (x1, z0), (x0, z0))):
        if f in open_: h.stick((a[0], y - .07, a[1]), (b[0], y - .07, b[1]), .14, .04, faces='flr'); h.flat('skirt', 'trim', [(a[0], q - .8 if q > .8 else -.05, a[1]), (b[0], q - .8 if q > .8 else -.05, b[1]), (b[0], q, b[1]), (a[0], q, a[1])], 0, max(0, .8 - q - .05), cell=9)


def steps(h, x, z, y=FLOOR, wide=1.4, stone=False):
    n = max(2, round(y / .18))
    for i in range(1, n):
        t = y - i * y / n; a, b = z + (i - 1) * .29, z + i * .29 + .02
        if stone: h.box(x - wide / 2, x + wide / 2, -.1, t, a - .05, b, 'concrete')
        else: h.stick((x - wide / 2 - .03, t - .025, (a + b) / 2), (x + wide / 2 + .03, t - .025, (a + b) / 2), .05, .31, 'own', 'grey', faces='flrb', ends=True)
    if not stone:
        for s in (-1, 1): h.stick((x + s * wide / 2, y - .16, z), (x + s * wide / 2, -.05, z + (n - 1) * .29 + .02), .22, .05, 'own', 'grey', faces='fb')


def chimney(h, x, z, y0, y1, w=.62):
    h.box(x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2, 'brick', 'own', 'flrb'); h.box(x - w / 2 - .06, x + w / 2 + .06, y1 - .22, y1 - .08, z - w / 2 - .06, z + w / 2 + .06, 'brick', 'own', 'flrbtu'); h.box(x - w / 2 - .02, x + w / 2 + .02, y1 - .08, y1, z - w / 2 - .02, z + w / 2 + .02, 'concrete', 'own', 'flrbt')
def pipe(h, x, z, y0, y1, r=.075):
    ring = lambda y, r: [(x + r * math.cos(i * math.tau / 7), y, z - r * math.sin(i * math.tau / 7)) for i in range(7)]
    for (a, p), (b, q) in (((y0, r), (y1, r)), ((y1 + .05, r * 1.9), (y1 + .13, r * .3))):
        A, B = ring(a, p), ring(b, q)
        for i in range(7): j = (i + 1) % 7; h.face([A[i], A[j], B[j], B[i]], [place('tin', .15 + .05 * k, v) for k, v in ((i, .2), (i + 1, .2), (i + 1, 1.6), (i, 1.6))], 'own')
SILL = FLOOR + .78


# ---- the five ----
def stone(h):
    """After the McDonald house, Tonopah: a square house of cut stone, its walls showing again over the porch's roof."""
    W, D, T, a, b = 9.2, 9.0, 3.72, 4.6, 4.5; X, F, e = -a - 1.95, 2.15, .3
    wall(h, W, 0, T, [(1.9, SILL - .1, 1.25, 1.62, 1)], [(-1.35,)], low=False, corner=False)
    with h.at(a, 0, -b, 90): wall(h, D, 0, T, [(2.2, SILL, .95, 1.55, 2), (-1.9, SILL, .95, 1.55, 3)], low=False, corner=False)
    with h.at(-a, 0, -b, -90): wall(h, D, 0, T, [(2.0, SILL, .95, 1.55, 4), (-2.2, SILL, .95, 1.55, 5)], low=False, corner=False)
    with h.at(0, 0, -D, 180): wall(h, W, 0, T, [(-2.4, SILL, .95, 1.4, 6), (2.8, SILL + .2, .8, 1.1, 7)], [(.3, 'plank', False)], low=False, corner=False); steps(h, .3, .05)
    y, u = hip(h, a, b, -b, T, 1.95, .35)
    # the dormer
    with h.at(-.2, 0, -.95):
        wall(h, 1.5, 4.0, 5.32, [(0, 4.28, .78, .92, 8)], low=False, peak=0)
        for e_ in (-1, 1): h.flat('laps', 'wall', [(e_ * .75, 4.0, -2.4 if e_ < 0 else 0), (e_ * .75, 4.0, 0 if e_ < 0 else -2.4), (e_ * .75, 5.32, 0 if e_ < 0 else -2.4), (e_ * .75, 5.32, -2.4 if e_ < 0 else 0)], 0, 1)
        h.flat('scales', 'wall', [(-.75, 5.32, 0), (.75, 5.32, 0), (0, 6.0, 0)], 0, .3); gable(h, .75, -2.6, 0, 5.32, .68, .22, .24, tail=False)
    # the porch, round the front and the left side
    lo, hi = 2.78, 3.22; R = a + e; L = X - e; E = F + e; Zb = -D + 2.2
    slope(h, [(L, lo, E), (R, lo, E), (R, hi, 0), (-a, hi, 0)], u0=.4); slope(h, [(L, lo, Zb), (L, lo, E), (-a, hi, 0), (-a, hi, Zb)], u0=1.3)
    for p, q in (((L, lo, E), (R, lo, E)), ((R, lo, E), (R, hi, 0)), ((L, lo, Zb), (L, lo, E)), ((-a, hi, Zb), (L, lo, Zb))): fascia(h, p, q, .18)
    deck(h, X, a, 0, F); deck(h, X, -a, Zb, 0, open_='lb'); xs = [X + .1, X + .1 + (a - X - .2) * .26, X + .1 + (a - X - .2) * .52, X + .1 + (a - X - .2) * .76, a - .1]; zs = [F - .1, -1.7, -4.2, Zb + .1]; Y = lo - .1
    for x in xs: post(h, x, F - .1, FLOOR, Y)
    for z in zs[1:]: post(h, X + .1, z, FLOOR, Y)
    h.stick((X, Y + .02, F - .1), (a, Y + .02, F - .1), .2, .11); h.stick((X + .1, Y + .02, Zb), (X + .1, Y + .02, F), .2, .11)
    for i, (p, q) in enumerate(zip(xs, xs[1:])):
        if p < -1.35 < q or i == 1: rail(h, (p, F - .1), (-1.35 - .72, F - .1)); rail(h, (-1.35 + .72, F - .1), (q, F - .1))
        else: rail(h, (p, F - .1), (q, F - .1))
    for p, q in zip(zs, zs[1:]): rail(h, (X + .1, p), (X + .1, q))
    rail(h, (a - .1, F - .1), (a - .1, .05)); rail(h, (X + .1, Zb + .1), (-a, Zb + .1)); steps(h, -1.35, F, stone=True); chimney(h, a - 1.1, -3.6, 4.2, 6.5, .56); pipe(h, -2.4, -6.2, 4.4, 5.9)


def boards(h):
    """After a weathered house in Tonopah: a gable of wide boards to the street, a pair of windows in it; one goes in at the side, up through a screened lean-to."""
    W, D, a, T = 6.4, 10.0, 3.2, 3.15; k = 2.15
    wall(h, W, .35, T, [(-.25, SILL, 1.95, 1.35, 1, 2)], peak=k)
    with h.at(0, 0, -D, 180): wall(h, W, .35, T, [(1.2, SILL, .9, 1.4, 3)], [(-1.4, 'plank', False)], peak=k); steps(h, -1.4, .05)
    with h.at(a, 0, -D / 2, 90): wall(h, D, .35, T, [(3.6, SILL, .85, 1.4, 4), (-3.3, SILL, .85, 1.4, 5)], [(.4,)])
    with h.at(-a, 0, -D / 2, -90): wall(h, D, .35, T, [(-3.9, SILL, .85, 1.4, 6)])
    gable(h, a, -D, 0, T, k, .4, .38)
    # the low room on the left
    with h.at(-a - .8, 0, -1.2): wall(h, 1.6, .2, 2.35, u0=0)
    with h.at(-a - .8, 0, -7.4, 180): wall(h, 1.6, .2, 2.35, u0=1)
    h.flat('laps', 'wall', [(-a - 1.6, 2.33, -1.2), (-a, 2.33, -1.2), (-a, 2.88, -1.2)], 0, 1.7); h.flat('laps', 'wall', [(-a, 2.33, -7.4), (-a - 1.6, 2.33, -7.4), (-a, 2.88, -7.4)], 1, 1.7)
    with h.at(-a - 1.6, 0, -4.3, -90): wall(h, 6.2, .2, 2.35, [(.6, SILL, 1.1, .75, 7)])
    slope(h, [(-a - 1.85, 2.28, -7.65), (-a - 1.85, 2.28, -.95), (-a, 2.92, -.95), (-a, 2.92, -7.65)], u0=.7); fascia(h, (-a - 1.85, 2.28, -7.65), (-a - 1.85, 2.28, -.95), .13); fascia(h, (-a - 1.85, 2.28, -.95), (-a, 2.92, -.95), .13)
    # the lean-to
    x1, z0, z1 = a + 2.15, -8.2, -2.9; deck(h, a, x1, z0, z1, .55, 'frb'); lo, hi = 2.42, 2.98
    slope(h, [(x1 + .3, lo, z1 + .3), (x1 + .3, lo, z0 - .3), (a, hi, z0 - .3), (a, hi, z1 + .3)], u0=2.0); fascia(h, (x1 + .3, lo, z1 + .3), (x1 + .3, lo, z0 - .3), .13); fascia(h, (a, hi, z1 + .3), (x1 + .3, lo, z1 + .3), .13)
    for z in (z1 - .06, -4.7, -6.5, z0 + .06): post(h, x1 - .07, z, .55, lo - .02, .1)
    post(h, a + .07, z1 - .06, .55, hi - .1, .1); h.stick((x1 - .07, lo - .06, z0), (x1 - .07, lo - .06, z1), .14, .09)
    for p, q in ((-2.96, -4.7), (-4.7, -6.5), (-6.5, -8.14)):   # boarded to the waist, one bay to the top
        t = 1.45 if q > -8 else lo - .1; h.flat('batten', 'wall', [(x1 - .04, .5, p), (x1 - .04, .5, q), (x1 - .04, t, q), (x1 - .04, t, p)], 0, 0); h.flat('batten', 'wall', [(x1 - .1, .5, q), (x1 - .1, .5, p), (x1 - .1, t, p), (x1 - .1, t, q)], 0, 0); h.stick((x1 - .07, t + .02, p), (x1 - .07, t + .02, q), .05, .12)
    with h.at((a + x1) / 2, 0, z1): steps(h, .1, 0, .55, 1.25)
    chimney(h, 1.0, -6.4, T + .8, T + k + .75, .5); pipe(h, -1.9, -3.4, T + .4, T + 1.95)


def glazed(h):
    """After a stone house in Tonopah: rough stone, a wide hip on heavy rafter ends, a glazed porch built on across the left of its front."""
    W, D, a, b, T = 10.0, 8.8, 5.0, 4.4, 3.35
    wall(h, W, 0, T, [(3.5, SILL, 1.0, 1.6, 1)], [(-.55,)], low=False, corner=False)
    with h.at(a, 0, -b, 90): wall(h, D, 0, T, [(2.5, SILL, .95, 1.55, 2), (-.2, SILL, .8, 1.4, 3), (-2.9, SILL, .95, 1.55, 4)], low=False, corner=False)
    with h.at(-a, 0, -b, -90): wall(h, D, 0, T, [(2.2, SILL, .95, 1.55, 5), (-2.3, SILL, .95, 1.55, 6)], low=False, corner=False)
    with h.at(0, 0, -D, 180): wall(h, W, 0, T, [(-3.0, SILL, .95, 1.4, 7)], [(1.4, 'plank', False)], low=False, corner=False); steps(h, 1.4, .05)
    y, u = hip(h, a, b, -b, T, 2.3, -.9, .62, tail=True); was, h.fine = h.fine, True
    for i in range(13): h.stick((-.9 + i * .15, u, -b), (-.9 + i * .15, u + .22, -b), .03, .03, 'own', 'beam', up=(1, 0, 0))
    h.stick((-.95, u + .22, -b), (.95, u + .22, -b), .035, .05, 'own', 'beam'); h.fine = was
    x0, x1, F, S, H = -4.7, 1.7, 2.25, 1.28, 2.62   # the glazed porch: boards to the sill, a run of sashes, its door
    def run(L, first, gate=None):
        h.flat('batten', 'wall', [(-L / 2, 0, 0), (L / 2, 0, 0), (L / 2, S, 0), (-L / 2, S, 0)], 0, 1, [] if gate is None else [(gate - .46 + L / 2, FLOOR - .15, gate + .46 + L / 2, S)]); h.stick((-L / 2, S + .03, .03), (L / 2, S + .03, .03), .06, .14); h.stick((-L / 2, H + .08, .01), (L / 2, H + .08, .01), .2, .08); h.stick((-L / 2, .16, .02), (L / 2, .16, .02), .18, .05); n = round(L / .66); w = L / n
        for i in range(n):
            l, r = -L / 2 + i * w, -L / 2 + (i + 1) * w
            if gate is not None and l < gate < r or gate is not None and abs((l + r) / 2 - gate) < .48: continue
            h.face([(l, S, -.03), (r, S, -.03), (r, H, -.03), (l, H, -.03)], [(.07, .06), (.93, .06), (.93, .94), (.07, .94)], 'glass', first + i % 2)
            h.stick((l, S, .0), (l, H, .0), .08, .07, up=(1, 0, 0), faces='flr'); was, h.fine = h.fine, True
            for v in (S + .10, S + .48, S + .88, H - .03): h.stick((l, v, -.012), (r, v, -.012), .05, .03, faces='flr')
            h.fine = was
        h.stick((L / 2 - .04, S, .0), (L / 2 - .04, H, .0), .09, .07, up=(1, 0, 0), faces='flr')
    L = x1 - x0
    with h.at((x0 + x1) / 2, 0, F): run(L, 9, 1.0); door(h, 1.0, FLOOR - .15); steps(h, 1.0, .05, FLOOR - .15, 1.3)
    with h.at(x1, 0, F / 2, 90): run(F, 11)
    with h.at(x0, 0, F / 2, -90): run(F, 11)
    lo, hi = 2.80, 3.06; slope(h, [(x0 - .25, lo, F + .25), (x1 + .25, lo, F + .25), (x1 + .25, hi, 0), (x0 - .25, hi, 0)], u0=.2)
    for p, q in (((x0 - .25, lo, F + .25), (x1 + .25, lo, F + .25)), ((x1 + .25, lo, F + .25), (x1 + .25, hi, 0)), ((x0 - .25, hi, 0), (x0 - .25, lo, F + .25))): fascia(h, p, q, .12)
    with h.at(a, 0, -4.9, 90): h.box(-.22, .22, 2.0, 2.55, 0, .3, 'plank', 'own', 'flrtu')   # the box for the cold things
    pipe(h, a + .18, -3.2, .3, 4.5, .06); chimney(h, -2.6, -5.6, 4.0, 6.3)


def wing(h):
    """After a white house on a winter street: a steep gable with three windows in a row, a lower wing beside it, its porch in the corner."""
    W, D, a, T, k = 5.6, 9.2, 2.8, 3.3, 3.0; c = -2.1
    with h.at(c, 0, 0): wall(h, W, .4, T, [(0, SILL, 2.5, 1.6, 1, 3)]); h.flat('scales', 'wall', [(-a, T + .1, .012), (a, T + .1, .012), (0, T + .1 + k, .012)], 0, 0, [(a - .3, .65, a + .3, 1.5)]); h.stick((-a, T + .06, .03), (a, T + .06, .03), .2, .06); window(h, 0, T + .75, .6, .85, 4)
    with h.at(c, 0, -D, 180): wall(h, W, .4, T, [(-1.3, SILL, .95, 1.5, 5)], [(1.2, 'plank', False)], peak=k); steps(h, 1.2, .05)
    with h.at(c - a, 0, -D / 2, -90): wall(h, D, .4, T, [(2.6, SILL, .9, 1.55, 6), (-2.4, SILL, .9, 1.55, 7)])
    with h.at(c + a, 0, -D / 2, 90): wall(h, D, .4, T, [(3.7, SILL, .9, 1.55, 8)])
    with h.at(c, 0, 0): gable(h, a, -D, 0, T, k, .36, .34, tail=False)
    x0, x1, z1, z0 = c + a, c + a + 4.9, -1.9, -7.2; L, Tw, kw = x1 - x0, 2.95, 1.75   # the wing
    with h.at((x0 + x1) / 2, 0, z1): wall(h, L, .4, Tw, [(1.35, SILL, .95, 1.5, 9)], [(-.75,)])
    with h.at((x0 + x1) / 2, 0, z0, 180): wall(h, L, .4, Tw, [(0, SILL, .9, 1.3, 10)])
    with h.at(x1, 0, (z0 + z1) / 2, 90): wall(h, z1 - z0, .4, Tw, [(0, SILL, .95, 1.5, 11)], peak=kw)
    with h.at(0, 0, (z0 + z1) / 2, 90): gable(h, (z1 - z0) / 2, x0 - 1.5, x1, Tw, kw, .3, .3, tail=False)
    F = -.15; deck(h, x0, x1, z1, F, open_='fr'); lo, hi = 2.5, 2.86; slope(h, [(x0 + .02, lo, F + .28), (x1 + .28, lo, F + .28), (x1 + .28, hi, z1), (x0 + .02, hi, z1)], u0=.9); fascia(h, (x0 + .02, lo, F + .28), (x1 + .28, lo, F + .28)); fascia(h, (x1 + .28, lo, F + .28), (x1 + .28, hi, z1))
    xs = [x0 + .08, x0 + .95, x0 + 2.45, x1 - .08]
    for x in xs: post(h, x, F - .08, FLOOR, lo - .1, .11)
    h.stick((x0, lo - .07, F - .08), (x1, lo - .07, F - .08), .17, .09); rail(h, (xs[0], F - .08), (xs[1], F - .08)); rail(h, (xs[2], F - .08), (xs[3], F - .08)); rail(h, (x1 - .08, F - .08), (x1 - .08, z1)); steps(h, (xs[1] + xs[2]) / 2, F)
    was, h.fine = h.fine, True   # brackets in the corners of the posts
    for x, s in ((xs[0], 1), (xs[1], -1), (xs[1], 1), (xs[2], -1), (xs[2], 1), (xs[3], -1)): h.stick((x + s * .05, lo - .55, F - .08), (x + s * .38, lo - .17, F - .08), .07, .04)
    h.fine = was; chimney(h, c + .2, -5.2, T + 1.9, T + k + .85, .5); pipe(h, x1 - 1.2, -5.6, Tw + .5, Tw + 2.3)


def bungalow(h):
    """After a house on Tombstone Canyon, Bisbee: narrow boards, a wide low gable on braces, white rafter ends all round, a small gabled porch on paired posts."""
    W, D, a, T, k = 9.0, 9.0, 4.5, 3.3, 1.95; p = -2.1
    wall(h, W, .4, T, [(1.9, SILL - .1, 1.7, 1.6, 1, 2)], [(p,)], peak=k)
    with h.at(0, T + .55, 0): h.stick((-.62, .32, .03), (.62, .32, .03), .7, .05, 'trim', 'fair', faces='f'); was, h.fine = h.fine, True; [h.stick((-.5, .08 + i * .12, .065), (.5, .08 + i * .12, .065), .07, .02, up=(0, 1, -.8)) for i in range(5)]; h.fine = was
    with h.at(0, 0, -D, 180): wall(h, W, .4, T, [(-2.6, SILL, .95, 1.4, 3), (0, SILL + .3, .7, .9, 4)], [(2.4, 'plank', False)], peak=k); steps(h, 2.4, .05)
    with h.at(a, 0, -D / 2, 90): wall(h, D, .4, T, [(2.6, SILL, 1.2, 1.5, 5), (-2.2, SILL, .95, 1.5, 6)])
    with h.at(-a, 0, -D / 2, -90): wall(h, D, .4, T, [(2.4, SILL, .95, 1.5, 7), (-2.4, SILL, 1.2, 1.5, 8)])
    gable(h, a, -D, 0, T, k, .8, .72)
    for x in (-a + .1, 0, a - .1):   # braces under the overhang
        y = T + k * (1 - abs(x) / a) - .16; h.stick((x, y, -.02), (x, y, .68), .1, .09, ends=True); h.stick((x, y - .62, .05), (x, y - .06, .6), .08, .07, up=(1, 0, 0)); h.stick((x, y - .75, .04), (x, y, .04), .1, .06, up=(1, 0, 0))
    F, w = 2.2, 1.75; deck(h, p - w, p + w, 0, F); Tp, kp = 2.62, .85
    with h.at(p, 0, 0):
        gable(h, w, -.2, F, Tp, kp, .45, .5); h.flat('laps', 'wall', [(-w, Tp - .02, F - .02), (w, Tp - .02, F - .02), (0, Tp + kp - .02, F - .02)], .5, 1.2); h.flat('bead', 'trim', [(-w, Tp - .05, 0), (w, Tp - .05, 0), (w, Tp - .05, F), (-w, Tp - .05, F)], 0, 0)
        for s in (-1, 1):
            h.box(s * (w - .28) - .27, s * (w - .28) + .27, FLOOR - .6, FLOOR + .85, F - .5, F + .02, 'yardstone', 'stone', 'flrb'); h.box(s * (w - .28) - .32, s * (w - .28) + .32, FLOOR + .85, FLOOR + .93, F - .55, F + .07, 'concrete', 'own', 'flrbt')
            for q in (-.12, .12): h.stick((s * (w - .28) + q, FLOOR + .93, F - .24), (s * (w - .28) + q, Tp - .2, F - .24), .12, .12, up=(1, 0, 0))
            rail(h, (s * (w - .08), F - .5), (s * (w - .08), .04)); h.stick((s * (w - .1), Tp - .12, 0), (s * (w - .1), Tp - .12, F), .2, .12)
        h.stick((-w, Tp - .12, F - .24), (w, Tp - .12, F - .24), .2, .16)
        steps(h, 0, F, stone=True)
    chimney(h, a - 1.5, -3.4, T + .7, T + k + 1.0)


def openness(ob, mass, rays=64, reach=1.8, lift=.05):
    """For each point 0.2 to 1: how much of the sky over it the house's walls, floors and roofs leave free (a board or a post leaves no shade a point 2 m from the next could carry)."""
    vs, fs = [], []
    for q in mass: k = len(vs); vs += q; fs.append(tuple(range(k, k + len(q))))
    k = len(vs); vs += [Vector(p) for p in ((-99, 0, 99), (99, 0, 99), (99, 0, -99), (-99, 0, -99))]; fs.append((k, k + 1, k + 2, k + 3)); tree = BVHTree.FromPolygons(vs, fs); out = []
    for v in ob.data.vertices:
        n = Vector((v.normal.x, v.normal.z, -v.normal.y)); p = Vector((v.co.x, v.co.z, -v.co.y)) + n * lift; x = n.orthogonal().normalized(); y = n.cross(x); hit = 0.0; p.y = max(p.y, .04)
        for i in range(rays):
            r, a = math.sqrt((i + .5) / rays), i * 2.399963; t = tree.ray_cast(p, x * (r * math.cos(a)) + y * (r * math.sin(a)) + n * math.sqrt(1 - r * r), reach)[3]; hit += 0 if t is None else 1 - t / reach
        out.append(max(.2, 1 - .95 * hit / rays))
    return np.array(out)


def node(name, data, mass):
    """The faces as an object; beside each point how open the sky is there, what it takes and which window it is."""
    V, F, U, S, N = data; ob = hk.mesh([(v.x, -v.z, v.y) for v in V], F, 'sheet', [q for l in U for q in l]); ob.name = ob.data.name = name; me = ob.data; me.shade_flat(); me.update()
    vi = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', vi); a = np.ones((len(vi), 4), np.float32); a[:, 0] = openness(ob, mass)[vi]
    for f, s, n in zip(me.polygons, S, N): a[f.loop_start:f.loop_start + f.loop_total, 1:3] = (s / 15, n / 15)
    col = me.color_attributes.new(hk.MASKS, 'FLOAT_COLOR', 'CORNER'); col.data.foreach_set('color', a.ravel()); me.color_attributes.active_color = col; me.color_attributes.render_color_index = me.color_attributes.find(hk.MASKS); return ob


if __name__ == '__main__':
    out = hk.args()[0]; only = os.environ.get('HUB_ONLY', '').split(); hk.reset(); nodes = []
    if 'shapes' not in only: _panels.make().write(os.path.join(out, 'homes'), os.environ.get('HUB_LOOK')); hk.reset()
    for make in (stone, boards, glazed, wing, bungalow):
        h = Shape(); make(h); nodes += [node(make.__name__, h.sets[False], h.mass), node(make.__name__ + '_fine', h.sets[True], h.mass)]
    for o in nodes: o.hide_render = False
    hk.export_glb(nodes, os.path.join(out, 'homes.glb'))

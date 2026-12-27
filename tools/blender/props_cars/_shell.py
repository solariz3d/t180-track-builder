# tools/blender/props_cars/_shell.py: HOW A CAR IS CUT. A body is one closed solid, drawn through curves; its inside is a second one a sheet's thickness smaller, taken out of it;
# wheel arches, windows, bonnet and doors are then cut with clean edges, and a bonnet or a door is the very piece that was cut out, so it fits its hole.
#
# FRAME. Everything here is said in the file's own metres: x to the side, y up, z to the nose, wheels on 0. mesh() turns it into Blender's (x, -z, y).
import math, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
import hubkit as hk

TAU = math.tau
B = lambda p: (p[0], -p[2], p[1])


def mesh(verts, faces, mat):
    ob = hk.mesh([B(v) for v in verts], faces, mat)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    return ob


def curve(points):
    """A smooth line through (t, v...) rows: t -> v. Hermite with slopes that never overshoot (a body has no waves its maker did not draw)."""
    P = np.array(points, float); t, v = P[:, 0], P[:, 1:]
    if t[0] > t[-1]: t, v = t[::-1], v[::-1]
    d = np.diff(v, axis=0) / np.diff(t)[:, None]
    m = np.vstack([d[:1], np.where(d[:-1] * d[1:] > 0, 2 * d[:-1] * d[1:] / np.where(d[:-1] + d[1:] == 0, 1, d[:-1] + d[1:]), 0), d[-1:]])
    def at(x):
        x = min(max(x, t[0]), t[-1]); i = min(max(np.searchsorted(t, x) - 1, 0), len(t) - 2); h = t[i + 1] - t[i]; s = (x - t[i]) / h
        r = (2 * s ** 3 - 3 * s ** 2 + 1) * v[i] + (s ** 3 - 2 * s ** 2 + s) * h * m[i] + (3 * s ** 2 - 2 * s ** 3) * v[i + 1] + (s ** 3 - s ** 2) * h * m[i + 1]
        return r if len(r) > 1 else float(r[0])
    return at


def spline(pts, n):
    """n + 1 points along a uniform B-spline that starts and ends on its first and last point."""
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for k in range(n + 1):
        t = k / n * (len(P) - 3); i = min(int(t), len(P) - 4); s = t - i; a, b, c, d = P[i:i + 4]
        out.append((a * (1 - s) ** 3 + b * (3 * s ** 3 - 6 * s ** 2 + 4) + c * (-3 * s ** 3 + 3 * s ** 2 + 3 * s + 1) + d * s ** 3) / 6)
    return out


def loft(rings, mat):
    """Closed rings of the same number of points, one after another, their ends closed to a point."""
    n = len(rings[0]); verts = [tuple(p) for r in rings for p in r]; faces = []
    for i in range(len(rings) - 1):
        for j in range(n):
            k = (j + 1) % n; faces.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    for i in (0, len(rings) - 1):
        c = len(verts); verts.append(tuple(np.mean(rings[i], axis=0))); faces += [(i * n + j, i * n + (j + 1) % n, c) for j in range(n)]
    return mesh(verts, faces, mat)


# ---- the two solids a car is made of -----------------------------------------------------------------------------------------------------------------

def hull(S, inset, stations, around, mat):
    """The body under the glass. S: ends (tail, nose), wide(z), round (how square the corners in plan), low(z), crown(z) (the wings' top), middle(z) (bonnet and boot), shoulder(z), valley(z) 0..1:
    how hard the side breaks under the windows, how deep the dip between wing and bonnet."""
    z0, z1 = S['ends']; z0 += inset; z1 -= inset; mid, half = (z0 + z1) / 2, (z1 - z0) / 2; rings = []
    for i in range(stations + 1):
        g = 2 * i / stations - 1; u = math.copysign(1 - (1 - abs(g)) ** 1.7, g) * .9985; z = mid + half * u; q = S['round'][1 if u > 0 else 0]
        W = (S['wide'](z) - inset) * (1 - abs(u) ** q) ** (1 / q); e = (1 - abs(u) ** 9) ** (1 / 9)
        lo, cr, mi = S['low'](z) + inset, S['crown'](z) - inset, S['middle'](z) - inset; k = S['shoulder'](z) * e; v = S['valley'](z) * e; c = (lo + cr) / 2; lo, cr, mi = (c + (y - c) * e for y in (lo, cr, mi)); h = cr - lo
        side = [(0, lo), (.55 * W, lo), (.86 * W, lo), (.965 * W, lo + .10 * h), (W, lo + .34 * h), (.992 * W, lo + .52 * h), ((.985 - .022 * k) * W, lo + .655 * h), ((.985 + .013 * k) * W, lo + .725 * h), ((.984 + .013 * k) * W, lo + .745 * h), ((.962 - .012 * k) * W, lo + .83 * h), (.915 * W, lo + .955 * h), (.84 * W, cr + .004), (.755 * W, cr - .012 * v), (.685 * W, (cr + mi) / 2 - .040 * v), (.60 * W, mi - .020 * v), (.46 * W, mi - .003), (.24 * W, mi), (0, mi)]
        half_ring = spline(side, around)
        rings.append([(p[0], p[1], z) for p in half_ring] + [(-p[0], p[1], z) for p in half_ring[-2:0:-1]])
    return loft(rings, mat)


def cabin(C, inset, around, up, mat, square=4.6):
    """The greenhouse: level rings from under the waist to the crown of the roof. C: rows (height, back, front, half width)."""
    rows = curve([(i, *r) for i, r in enumerate(C)]); rings = []
    for k in range(up + 1):
        y, b, f, w = rows(k / up * (len(C) - 1)); last = k / up; w = max(.01, w - inset); b += inset; f -= inset; y -= inset * last ** 2; mid, half = (b + f) / 2, max(.01, (f - b) / 2); g = 2 / square
        rings.append([(w * math.copysign(abs(math.cos(a)) ** g, math.cos(a)), y, mid + half * math.copysign(abs(math.sin(a)) ** g, math.sin(a))) for a in ((j + .5) / around * TAU for j in range(around))])
    return loft(rings, mat)


# ---- cutters -------------------------------------------------------------------------------------------------------------------------------------------

def rounded(poly, r, seg=3):
    """A closed outline with its corners turned."""
    out = []; n = len(poly)
    for i, p in enumerate(poly):
        p, a, b = (np.array(q, float) for q in (p, poly[i - 1], poly[(i + 1) % n])); rr = r[i] if isinstance(r, (list, tuple)) else r
        if not rr: out.append(tuple(p)); continue
        da, db = a - p, b - p; la, lb = np.linalg.norm(da), np.linalg.norm(db); k = min(rr, la * .49, lb * .49); a, b = p + da / la * k, p + db / lb * k
        out += [tuple(a * (1 - t) ** 2 + p * 2 * t * (1 - t) + b * t * t) for t in (s / seg for s in range(seg + 1))]
    return out


def prism(poly, view, lo, hi, mat='cut'):
    """An outline pulled out: view 'side' (z, y) along x, 'front' (x, y) along z, 'top' (x, z) along y."""
    at = {'side': lambda p, d: (d, p[1], p[0]), 'front': lambda p, d: (p[0], p[1], d), 'top': lambda p, d: (p[0], d, p[1])}[view]; n = len(poly)
    return mesh([at(p, lo) for p in poly] + [at(p, hi) for p in poly], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)


def tube_x(z, y, r, x0, x1, seg, mat='cut'):
    return prism([(z + r * math.cos(TAU * k / seg), y + r * math.sin(TAU * k / seg)) for k in range(seg)], 'side', x0, x1, mat)


def cut(ob, other, op='DIFFERENCE', keep=False):
    """ob less (with, within) another solid; the other goes unless it is kept."""
    m = ob.modifiers.new('cut', 'BOOLEAN'); m.operation = op; m.object = other; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]): bpy.ops.object.modifier_apply(modifier=m.name)
    if not keep: bpy.data.objects.remove(other)
    return ob


def copy(ob, name=None):
    q = ob.copy(); q.data = ob.data.copy(); q.name = name or ob.name; bpy.context.scene.collection.objects.link(q); return q


def tidy(ob, dist=.0015, flat=2.0):
    """What the cuts leave behind: slivers and needless points go, the outline stays."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, dist=dist, edges=bm.edges)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(flat), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='SHORT_EDGE', ngon_method='BEAUTY')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data); bm.free(); return ob


def repaint(ob, mat):
    ob.data.polygons.foreach_set('material_index', [0] * len(ob.data.polygons))
    ob.data.materials.clear(); ob.data.materials.append(hk.material(mat)); return ob


def bar(path, w, h, mat, round_=.35, n=8, cap=True):
    """A bar of a rounded section along a path in the file's metres: bumpers, trim, pillars."""
    sec = [(w / 2 * math.copysign(abs(math.cos(a)) ** round_, math.cos(a)), h / 2 * math.copysign(abs(math.sin(a)) ** round_, math.sin(a))) for a in ((k + .5) / n * TAU for k in range(n))]
    return hk.sweep([B(p) for p in path], sec, mat, up=(0, 0, 1), cap=cap)


def turned_x(profile, x, y, z, side, seg, mat):
    """A profile of (r, how far out) turned about an axle: wheels, lamps lie on z with turned_z."""
    m = Matrix.Translation(B((x, y, z))) @ Matrix.Rotation(math.radians(90 * side), 4, 'Y')
    return hk.lathe(profile, seg, mat, m)


def turned_z(profile, x, y, z, seg, mat, back=False):
    m = Matrix.Translation(B((x, y, z))) @ Matrix.Rotation(math.radians(-90 if back else 90), 4, 'X')
    return hk.lathe(profile, seg, mat, m)

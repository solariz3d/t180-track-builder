# tools/blender/stones/masters.py: THE EIGHT LOOSE STONES every rock on the ground is a turned, scaled copy of. R1..R5 are scans, R6..R8 our own (_own.py).
#   blender -b --factory-startup -P tools/blender/stones/masters.py -- app/home/world/assets/stones <downloads folder>
# STONES=R1,R2 in the environment limits a run to those; the other rows of lays.json stay. Numbers for the eye go to masters.txt in the downloads folder.
#
# R<n>.glb: three closed meshes cut from one closed shape, `R<n>` (about 2,000 triangles), `R<n>_mid` (300), `R<n>_far` (120). Metres, true size, the origin at the
# centre of volume. COLOR_0 R is the soft shade, baked without the ground since a stone may lie any way up; G and B are 0. No UVs: the skin goes on by world position.
# A scan open below, where the ground was, gets a MADE UP underside here: a rounded rim and an uneven belly, so it does not read as a saw cut. R1's scan is a
# cluster of rocks held together only by that ground, which no turned way could hide: R1 is its largest block alone, and where it met the next one is a made-up break.
# What is left of the ground and the neighbours hangs on it in thin sheets, so R1 is worn: whatever a ball THIN wide in radius cannot reach from inside goes.
# R2..R5 come closed by their makers and keep the underside they came with; it is still kept off the top, since nobody can say how much of it was seen.
#
# lays.json: { "R1": { "size": [x, y, z], "lays": [ { "turn", "box", "sink", "low" }, ... ] }, ... }, THE WAYS A STONE CAN LIE, best first, in the file's frame
# (metres, +Y up), measured on the near mesh:
#   size   the stone's box as stored
#   turn   unit quaternion [x, y, z, w]: applied about the origin it lays the stone that way, its longer level side along x
#   box    [w, h, d], its box after the turn: x, y, z
#   low    the y of its lowest point after the turn (negative)
#   sink   how many metres of it lie under the ground at the stone's own size: 15 to 25 % of h, less on a broad flat side, more on a small or rounded one
# The origin so stands at ground + (-low) - sink; scale all three with the stone.
# A way is a flat side of the convex hull (faces within FLAT degrees of one normal count as one side) with the centre of volume over it, 60 degrees or more from
# every other. A scan's first way is as it was found; a way that would turn its made-up underside to the sky is used only when there are fewer than three others.
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..')]
sys.dont_write_bytecode = True
import bpy, bmesh
import numpy as np
import hubkit as hk
from mathutils import Matrix, Quaternion, Vector, noise

SCANS = {f'R{k + 1}': f'namaqualand_boulder_0{k + 2}' for k in range(5)}
OWN = {'R6': 0, 'R7': 1, 'R8': 2}
ORDER = [*SCANS, *OWN]
CUTS = (('', 2000), ('_mid', 300), ('_far', 120))
FLAT, APART = 14, 60          # degrees: how far a hull face may lean and still belong to a side; how far apart two ways must be
BELLY = .11                   # the made-up underside goes this far below the scan's open rim, as a share of the scan's height
LEAST = .15                   # a side smaller than this share of the stone's plan is no side to lie on
SPLIT = {'R1': -.21}          # keep only what lies below this x of the scan (Blender's frame, metres)
SKIRT = .07                   # an open scan loses this much at its foot, metres: the ground that came with it
THIN = .03                    # the wearing ball's radius, as a share of the stone's longest side
# Sides taken out by eye, by stone: the way the side faces (Blender's frame), good to BY_EYE degrees. Nothing takes the place of one taken out.
BY_EYE = 20
OUT = {'R7': [(-.13, -.99, .08)]}      # lying on it, the stone shows its notches across the upright beds like a big letter N
DOWN = Vector((0, 0, -1))


def read_scan(folder, name):
    """The scan's shape from its .gltf and .bin, in Blender's frame. Only positions and triangles are read: its pictures are never fetched."""
    with open(os.path.join(folder, name, name + '.gltf'), encoding='utf-8') as f: g = json.load(f)
    raw = np.fromfile(os.path.join(folder, name, name + '.bin'), np.uint8)
    if any(k in n for n in g['nodes'] for k in ('matrix', 'translation', 'rotation', 'scale')): raise SystemExit(f'{name}: its nodes are moved, which this reader does not do')

    def acc(i, n):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
        if v.get('byteStride', 0) not in (0, n * np.dtype(t).itemsize): raise SystemExit(f'{name}: interleaved, which this reader does not do')
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return raw[at:at + a['count'] * n * np.dtype(t).itemsize].view(t).reshape(-1, n)
    vs, fs, k = [], [], 0
    for m in g['meshes']:
        for p in m['primitives']:
            v = acc(p['attributes']['POSITION'], 3); vs.append(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)); fs.append(acc(p['indices'], 1).reshape(-1, 3).astype(np.int64) + k); k += len(v)
    return new_object(name, np.concatenate(vs), np.concatenate(fs))


def new_object(name, vs, fs):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in vs], [], [tuple(map(int, f)) for f in fs])
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def points(ob): return np.array([tuple(v.co) for v in ob.data.vertices])


def pieces(items, near):
    """Split a set into its connected parts."""
    left, out = set(items), []
    while left:
        stack = [left.pop()]; part = list(stack)
        while stack:
            for o in near(stack.pop()):
                if o in left: left.remove(o); stack.append(o); part.append(o)
        out.append(part)
    return out


def close(ob, x=None):
    """Close a scan: fill its small holes, give the open underside a belly, and remesh the whole as one skin. The belly is centred on the part below x."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if any(len(e.link_faces) == 1 for e in bm.edges):
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, SKIRT), plane_no=(0, 0, -1), clear_outer=True)
    parts = sorted(pieces(bm.verts, lambda v: [e.other_vert(v) for e in v.link_edges]), key=len)
    crumbs = [v for p in parts[:-1] for v in p]
    if crumbs: bmesh.ops.delete(bm, geom=crumbs, context='VERTS')
    z = [v.co.z for v in bm.verts]; high = max(z) - min(z); size = max(max(v.co[k] for v in bm.verts) - min(v.co[k] for v in bm.verts) for k in range(3))
    rims = sorted(pieces([e for e in bm.edges if len(e.link_faces) == 1], lambda e: [o for v in e.verts for o in v.link_edges if len(o.link_faces) == 1]), key=lambda r: sum(e.calc_length() for e in r))
    say(f'  scan: {len(bm.faces)} triangles, {len(crumbs)} loose points dropped, open rims (m round): {[round(sum(e.calc_length() for e in r), 2) for r in rims[-4:]]} of {len(rims)}')
    rim = rims.pop() if rims else []
    for r in rims: bmesh.ops.holes_fill(bm, edges=r, sides=0)
    if rim:
        belly = high * BELLY; mine = [e for e in rim if x is None or e.verts[0].co.x < x]
        c = sum((((e.verts[0].co + e.verts[1].co) / 2) * e.calc_length() for e in mine), Vector()) / sum(e.calc_length() for e in mine)
        middle, column = bm.verts.new(c + DOWN * belly), {}
        steps = [(math.sin(a), math.cos(a)) for a in (math.radians(15 * k) for k in range(1, 7))]

        def uneven(p, w): return p + Vector((0, 0, 1)) * w * (noise.noise(p / (size * .22)) * size * .03 + noise.noise(p / (size * .07)) * size * .008)
        for v in {v for e in rim for v in e.verts}:
            out = v.co - c; lift = out.z; out.z = 0; r = max(out.length, 1e-6); turn = min(belly / r, .6); col = [v]
            for sin, cos in steps:                        # the rim turns under in a quarter round
                s = 1 - turn * (1 - cos); col.append(bm.verts.new(uneven(Vector((c.x + out.x * s, c.y + out.y * s, c.z + lift * s - belly * sin)), sin)))
            for k in range(11, 0, -1):                    # then the belly runs in to the middle
                s = (1 - turn) * k / 12; col.append(bm.verts.new(uneven(Vector((c.x + out.x * s, c.y + out.y * s, c.z + lift * s - belly)), 1)))
            column[v] = col
        middle.co = uneven(middle.co, 1)
        for e in rim:
            a, b = column[e.verts[0]], column[e.verts[1]]
            for k in range(len(a) - 1): bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
            bm.faces.new((a[-1], b[-1], middle))
    bm.to_mesh(ob.data); bm.free()
    hk.modifier(ob, 'REMESH', mode='VOXEL', voxel_size=size / 200, adaptivity=0)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    parts = sorted(pieces(bm.verts, lambda v: [e.other_vert(v) for e in v.link_edges]), key=len)
    if len(parts) > 1: bmesh.ops.delete(bm, geom=[v for p in parts[:-1] for v in p], context='VERTS')
    bm.to_mesh(ob.data); bm.free()
    return ob


def split(ob, x):
    """Keep the part below x, and make the cut an uneven break with a worn edge."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(x, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if len(e.link_faces) == 1], sides=0); bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    p = points(ob); size = float(np.ptp(p, axis=0).max()); hk.modifier(ob, 'REMESH', mode='VOXEL', voxel_size=size / 200, adaptivity=0)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    parts = sorted(pieces(bm.verts, lambda v: [e.other_vert(v) for e in v.link_edges]), key=len)
    if len(parts) > 1: bmesh.ops.delete(bm, geom=[v for q in parts[:-1] for v in q], context='VERTS')
    for v in bm.verts:
        w = max(0, 1 - (x - v.co.x) / (size * .06))
        if w: v.co.x += w * size * (.09 * (noise.noise(v.co / (size * .3)) - .35) + .02 * noise.noise(v.co / (size * .08)))
    edge = [v for v in bm.verts if v.co.x > x - size * .13]
    for _ in range(12): bmesh.ops.smooth_vert(bm, verts=edge, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(ob.data); bm.free()
    return ob


def distance(tree, axes, far):
    """How far each grid point is from a closed skin, metres, negative inside. In or out is told by counting the skins a line up through the point crosses."""
    X, Y, Z = axes; out = np.full((len(X), len(Y), len(Z)), far)
    for i, x in enumerate(X):
        for j, y in enumerate(Y):
            for nudge in (0, 3.1e-5, -4.3e-5, 7.7e-5, -9.1e-5):
                at, hits = Z[0] - 1, []
                while True:
                    h = tree.ray_cast(Vector((x + nudge, y + nudge * .7, at)), Vector((0, 0, 1)))[0]
                    if h is None: break
                    hits.append(h.z); at = h.z + 1e-6
                if len(hits) % 2 == 0: break
            else: raise SystemExit('a line crosses the skin an odd number of times: it is not closed')
            inside = np.searchsorted(hits, Z) % 2 == 1
            for k, z in enumerate(Z):
                d = tree.find_nearest(Vector((x, y, z)), far)[3]
                if d is not None: out[i, j, k] = d
            out[i, j, inside] *= -1
    return out


def wear(ob):
    """Take thin sheets and spikes off: shrink the solid by the ball, keep its one main body, grow it back, and keep of the stone what lies within a grid step of that."""
    import _own
    p = points(ob); size = float(np.ptp(p, axis=0).max()); ball, step = size * THIN, size / 120; far = ball * 4
    lo = p.min(0) - step * 3; axes = [lo[a] + step * np.arange(int(np.ceil(np.ptp(p[:, a]) / step)) + 7) for a in range(3)]
    tree = lambda v, f: hk.BVHTree.FromPolygons([tuple(map(float, c)) for c in v], [tuple(map(int, q)) for q in f])
    was = distance(tree(p, [f.vertices for f in ob.data.polygons]), axes, far); own, _own.STEP = _own.STEP, step
    core = new_object('core', *_own.skin(_own.unpinched(was + ball), lo)); bm = bmesh.new(); bm.from_mesh(core.data)
    for q in sorted(_own.islands(bm), key=len)[:-1]: bmesh.ops.delete(bm, geom=q, context='VERTS')
    bm.to_mesh(core.data); bm.free()
    now = np.maximum(was, distance(tree(points(core), [f.vertices for f in core.data.polygons]), axes, far) - ball - step)
    gone = {tuple(map(int, c)) for c in np.argwhere((was < 0) & (now >= 0))}
    near = lambda c: [(c[0] + a, c[1] + b, c[2] + d) for a in (-1, 0, 1) for b in (-1, 0, 1) for d in (-1, 0, 1)]
    for q in sorted(pieces(gone, near), key=len)[:-6:-1]:
        c = np.array(q); say(f'  worn off: {len(q) * step ** 3 * 1e6:.0f} cm3, at most {-min(was[t] for t in q) * 200:.1f} cm thick, from {np.round(lo + c.min(0) * step, 2)} to {np.round(lo + c.max(0) * step, 2)} of the scan')
    v, f = _own.skin(_own.unpinched(now), lo); _own.STEP = own
    out = new_object(ob.name, v, f); bm = bmesh.new(); bm.from_mesh(out.data)
    for q in sorted(_own.islands(bm), key=len)[:-1]: bmesh.ops.delete(bm, geom=q, context='VERTS')
    bm.to_mesh(out.data); bm.free()
    return out


def thin(ob, under):
    """The share of the skin with less than `under` metres of stone behind it."""
    t = hk.BVHTree.FromPolygons([v.co for v in ob.data.vertices], [f.vertices for f in ob.data.polygons]); bad = whole = 0
    for f in ob.data.polygons:
        d = t.ray_cast(f.center - f.normal * .002, -f.normal)[3]; whole += f.area      # from 2 mm in, or it meets its own face
        if d is not None and d + .002 < under: bad += f.area
    return bad / whole


def tidy(ob):
    """Triangles only, all facing out."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    return ob


def must_be_closed(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bad, vol = sum(len(e.link_faces) != 2 for e in bm.edges), bm.calc_volume(signed=True); bm.free()
    if bad or vol <= 0: raise SystemExit(f'{ob.name} is not closed: {bad} edges without exactly two faces, volume {vol:.4f}')
    return vol


def centre(ob):
    """The centre of volume of a closed mesh of triangles."""
    p = points(ob); t = p[np.array([tuple(f.vertices) for f in ob.data.polygons])]
    v = np.einsum('ij,ij->i', t[:, 0], np.cross(t[:, 1], t[:, 2])) / 6
    return Vector((t.sum(1) / 4 * v[:, None]).sum(0) / v.sum())


def cut(whole, name, tris):
    ob = whole.copy(); ob.data = whole.data.copy(); bpy.context.scene.collection.objects.link(ob)
    for _ in range(6):
        have = hk.triangles(ob)
        if have <= tris * 1.02: break
        hk.modifier(ob, 'DECIMATE', ratio=tris / have, use_collapse_triangulate=True)
    ob.name = ob.data.name = name
    return ob


# ---- the ways to lie ---------------------------------------------------------------------------------------------------------------------------------

def hull(ob):
    """The hull's face normals, areas and corners."""
    bm = bmesh.new(); bm.from_mesh(ob.data); r = bmesh.ops.convex_hull(bm, input=bm.verts)
    fs = [f for f in {g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)}]
    n, a, p = np.array([tuple(f.normal) for f in fs]), np.array([f.calc_area() for f in fs]), np.array([[tuple(v.co) for v in f.verts] for f in fs])
    bm.free(); n = np.where((np.einsum('ij,ij->i', n, p[:, 0]) < 0)[:, None], -n, n)   # the origin is inside
    return n, a, p


def side(h, n):
    """The flat side facing n: its settled normal, its area seen along it, and how far inside its outline the origin drops (negative: outside)."""
    N, A, P = h; n = np.array(n, float)
    for _ in range(4):
        mine = N @ n > math.cos(math.radians(FLAT))
        if not mine.any(): return tuple(map(float, n)), 0.0, -1.0
        n = (N[mine] * A[mine, None]).sum(0); n /= np.linalg.norm(n)
    mine = N @ n > math.cos(math.radians(FLAT))
    if not mine.any(): return tuple(map(float, n)), 0.0, -1.0
    return tuple(map(float, n)), *under(P[mine].reshape(-1, 3), n, float((A[mine] * (N[mine] @ n)).sum()))


def under(p, n, area):
    x = np.cross(n, (1, 0, 0) if abs(n[0]) < .7 else (0, 1, 0)); x /= np.linalg.norm(x); y = np.cross(n, x)
    q = sorted({(round(float(a), 6), round(float(b), 6)) for a, b in zip(p @ x, p @ y)}); ring = []
    for row in (q, q[::-1]):                              # the outline, counter-clockwise
        run = []
        for c in row:
            while len(run) > 1 and (run[-1][0] - run[-2][0]) * (c[1] - run[-2][1]) - (run[-1][1] - run[-2][1]) * (c[0] - run[-2][0]) <= 0: run.pop()
            run.append(c)
        ring += run[:-1]
    inside = min((a[0] * b[1] - a[1] * b[0]) / math.dist(a, b) for a, b in zip(ring, ring[1:] + ring[:1])) if len(ring) > 2 else -1.0
    return area, inside


def turned(p, t):
    """Points of the file turned by [x, y, z, w], as three.js does it."""
    u, w = np.array(t[:3]), t[3]
    return p + 2 * np.cross(u, np.cross(u, p) + w * p)


def lay(p, n, area, small):
    """One row of lays.json for the points p (file's frame) lying on the side that faces n (Blender's frame)."""
    q = Vector(n).rotation_difference(DOWN); best = None
    for deg in range(0, 180):
        k = Quaternion((0, 0, 1), math.radians(deg)) @ q; t = (k.x, k.z, -k.y, k.w); v = turned(p, t); s = np.ptp(v, axis=0)
        if s[0] >= s[2] and (best is None or s[0] * s[2] < best[0] - 1e-9): best = (s[0] * s[2], t)
    t = [round(c, 4) + 0.0 for c in best[1]]; v = turned(p, np.array(t) / np.linalg.norm(t)); s = np.ptp(v, axis=0)
    flat = min(1, area / (s[0] * s[2]) / .55)             # 1: the side is as broad as the stone
    share = min(.25, max(.15, .25 - .10 * flat + (.03 if small else 0)))
    r = lambda c: round(float(c), 4)
    return dict(turn=t, box=[r(c) for c in s], sink=r(s[1] * share), low=r(v[:, 1].min()))


def ways(ob, scan):
    h, (_, A, _) = hull(ob), hull(ob); N = h[0]; found = []
    plan = float(np.prod(sorted(np.ptp(points(ob), axis=0))[1:]))
    for i in np.argsort(-A):
        n, area, inside = side(h, N[i])
        if inside <= 0 or area < LEAST * plan or any(Vector(n).angle(Vector(m)) < .05 for m, *_ in found): continue
        found.append((n, area, inside))
    found.sort(key=lambda f: -f[1] * (1 + f[2])); chosen, back = [], []
    if scan:
        _, area, inside = side(h, DOWN); chosen.append((tuple(DOWN), area, inside))
    else: found.insert(0, found.pop(max(range(len(found)), key=lambda k: found[k][1])))   # our own lies on its largest side first
    for f in found:
        if any(math.degrees(Vector(f[0]).angle(Vector(c[0]))) < APART for c in chosen): continue
        if scan and f[0][2] > .5: back.append(f); continue
        chosen.append(f)
        if len(chosen) == 4: break
    dropped = []
    for f in back:
        ok = all(math.degrees(Vector(f[0]).angle(Vector(c[0]))) >= APART for c in chosen)
        if ok and len(chosen) < 3: chosen.append(f)
        elif ok: dropped.append(f)
    for f in [f for f in chosen if any(math.degrees(Vector(f[0]).angle(Vector(n))) < BY_EYE for n in OUT.get(ob.name, ()))]:
        chosen.remove(f); say(f'  taken out by eye: {tuple(round(c, 2) for c in f[0])}, {f[1]:.2f} m2')
    if len(chosen) < 2: raise SystemExit(f'{ob.name}: only {len(chosen)} way to lie')
    p = points(ob); p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); size = np.ptp(p, axis=0)
    rows = [lay(p, n, area, max(size) < 1.5) for n, area, _ in chosen]
    for (n, area, inside), r in zip(chosen, rows): say(f'  way: side faces {tuple(round(c, 2) for c in n)}, {area:.2f} m2, centre {inside:.2f} m inside its edge, box {r["box"]}, sink {r["sink"]}')
    for n, area, _ in dropped: say(f'  dropped (shows the made-up underside): {tuple(round(c, 2) for c in n)}, {area:.2f} m2')
    return dict(size=[round(float(c), 4) for c in size], lays=rows)


# ---- the run -----------------------------------------------------------------------------------------------------------------------------------------

LOG = []


def say(s): print(s); LOG.append(s)


def master(name, dl):
    hk.reset(); scan = name in SCANS; say(name)
    if scan:
        ob = close(read_scan(dl, SCANS[name]), SPLIT.get(name))
        if name in SPLIT: 
            ob = split(ob, SPLIT[name]); before = thin(ob, .03); ob = wear(ob); say(f'  skin with under 3 cm behind it: {before:.2%} before, {thin(ob, .03):.2%} after')
    else:
        import _own
        ob = _own.make(OWN[name]); ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix()
    tidy(ob); must_be_closed(ob); ob.data.transform(Matrix.Translation(-centre(ob)))
    ob.data.materials.clear(); ob.data.materials.append(hk.material('sandstone'))
    for a in [a.name for a in ob.data.color_attributes]: ob.data.color_attributes.remove(ob.data.color_attributes[a])
    while ob.data.uv_layers: ob.data.uv_layers.remove(ob.data.uv_layers[0])
    wide, out = max(ob.dimensions), []
    for tail, tris in CUTS:
        c = tidy(cut(ob, name + tail, tris)); vol = must_be_closed(c)
        old = c.data.attributes.get(hk.NOWEAR)
        if old: c.data.attributes.remove(old)
        c.data.attributes.new(hk.NOWEAR, 'BOOLEAN', 'FACE').data.foreach_set('value', [True] * len(c.data.polygons))   # no wear mask: at this size it would mark every triangle
        hk.shade(c, 180 if scan else 40); hk.bake_masks(c, ground=False, reach=wide); must_be_closed(c); out.append(c)
        say(f'  {c.name}: {hk.triangles(c)} triangles, {vol:.3f} m3, box {[round(float(s), 3) for s in np.ptp(points(c), axis=0)]}')
    row = ways(out[0], scan); say(f'  size {row["size"]}')
    hk.export_glb(out, os.path.join(hk.args()[0], name + '.glb'))
    return row


def main():
    out, dl = hk.args()[:2]; want = [s for s in os.environ.get('STONES', '').replace(' ', '').split(',') if s] or ORDER
    for s in want:
        if s not in ORDER: raise SystemExit(f'STONES: no stone {s}')
    rows = {s: master(s, dl) for s in ORDER if s in want}; p = os.path.join(out, 'lays.json')
    if os.path.exists(p):
        with open(p, encoding='utf-8') as f: rows = {**json.load(f), **rows}
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n' + ',\n'.join(f'  "{s}": {json.dumps(rows[s], separators=(",", ":"))}' for s in ORDER if s in rows) + '\n}\n')
    with open(os.path.join(dl, 'masters.txt'), 'w', encoding='utf-8') as f: f.write('\n'.join(LOG) + '\n')


main()

# tools/blender/hubkit.py: THE SHARED PARTS OF EVERY PROP BUILDER (Blender 5.3, headless). A builder makes parts, joins them, bakes the masks, exports.
#   blender -b --factory-startup -P tools/blender/kit/<prop>.py -- <output folder>
#
#   import os, sys; sys.path.insert(0, <tools/blender>); import hubkit as hk
#   out = hk.args()[0]; hk.reset()
#   wall = hk.lathe([(4, 0), (4, 6, .02), (0, 6)], sides=128, mat='concrete')      bar = hk.box((.05, .05, 2), .003, 'steel', hk.at(200, 4.3, 1))
#   prop = hk.join('prop', [wall, bar]); hk.shade(prop)
#   hk.bake_masks(prop, stains=[dict(at=(4, 0, 5), width=.2, length=2)])
#   hk.export_glb([prop, hk.far_copy(prop, 600)], out + '/prop.glb')
#
# FRAMES. Work in metres, +Z up, origin at ground centre. The file is +Y up: Blender (x, y, z) -> file (x, z, -y). Angles in at() are the FILE's, atan2(z, x).
# WHAT THE FILE CARRIES: geometry, a material NAME per surface (the loader owns the look), UV0 in metres, and COLOR_0 (linear): R ambient occlusion (1 open),
# G exposed-edge wear, B stain weight, A 1. Builders pass `mat` as the surface name.
import math, os, random, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

MASKS = 'Masks'   # the colour attribute bake_masks writes
NOWEAR = 'nowear'   # face attribute: a round bar, whose curvature is its shape and not an edge
HOLLOW = 'hollow'   # face attribute 0..1: how far a flat patch stands in for a hole, taken off its occlusion


def args():
    """The arguments after `--`."""
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def reset():
    """An empty scene, in metres."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'


def material(name):
    """The material of a surface name: a name and nothing else."""
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_backface_culling = True   # written as single-sided: every part is a closed or outward-facing shell
    return m


def at(deg, r=0.0, z=0.0):
    """The frame at file angle `deg`, radius r, height z: local X points outward, Y along the circle, Z up."""
    a = -math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return Matrix(((c, -s, 0, r * c), (s, c, 0, r * s), (0, 0, 1, z), (0, 0, 0, 1)))


def turned(x=0.0, y=0.0, z=0.0):
    """A rotation in degrees (X, then Y, then Z)."""
    return (Matrix.Rotation(math.radians(z), 4, 'Z') @ Matrix.Rotation(math.radians(y), 4, 'Y') @ Matrix.Rotation(math.radians(x), 4, 'X'))


# ---- parts -------------------------------------------------------------------------------------------------------------------------------------------

def mesh(verts, faces, mat, uvs=None, matrix=None, nowear=False):
    """An object from raw lists. `uvs` is one (u, v) per face corner, in face order; without it the part gets the box projection."""
    me = bpy.data.meshes.new('part')
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.materials.append(material(mat))
    ob = bpy.data.objects.new('part', me)
    bpy.context.scene.collection.objects.link(ob)
    if uvs is None: uv_box(ob)
    else: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uvs, np.float32).ravel())
    me.attributes.new(NOWEAR, 'BOOLEAN', 'FACE').data.foreach_set('value', [nowear] * len(me.polygons))
    if matrix is not None: me.transform(matrix)
    return ob


def _box_uv(p, n):
    ax, ay, az = abs(n[0]), abs(n[1]), abs(n[2])
    if az >= ax and az >= ay: return (p[0], math.copysign(p[1], n[2] * p[1]) if p[1] else 0.0)
    if ax >= ay: return (p[1] if n[0] > 0 else -p[1], p[2])
    return (-p[0] if n[1] > 0 else p[0], p[2])


def uv_box(ob):
    """UV0 by box projection, in metres: v is height on upright faces."""
    me = ob.data
    uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    for f in me.polygons:
        for li in f.loop_indices: uv[li].uv = _box_uv(me.vertices[me.loops[li].vertex_index].co, f.normal)


def uv_cylinder(ob, radius, seam=0.0):
    """UV0 for a wall round the Z axis, in metres: u the arc length at `radius`, v the height; flat faces get the box projection. `seam` is a file angle."""
    me = ob.data
    uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    start = -math.radians(seam)
    for f in me.polygons:
        if abs(f.normal.z) > 0.75:
            for li in f.loop_indices: uv[li].uv = _box_uv(me.vertices[me.loops[li].vertex_index].co, f.normal)
            continue
        mid = (math.atan2(f.center.y, f.center.x) - start) % math.tau
        for li in f.loop_indices:
            p = me.vertices[me.loops[li].vertex_index].co
            a = (math.atan2(p.y, p.x) - start) % math.tau
            a += math.tau * round((mid - a) / math.tau)
            uv[li].uv = (a * radius, p.z)


def rounded(profile, step=None, segments=2):
    """A polyline of (a, b[, bevel]) with its corners rounded and, with `step`, long runs cut into rows no longer than that."""
    pts = [Vector(p[:2]) for p in profile]
    out = []
    for i, p in enumerate(pts):
        w = profile[i][2] if len(profile[i]) > 2 else 0
        if not w or i in (0, len(pts) - 1): out.append(p); continue
        a, b = pts[i - 1] - p, pts[i + 1] - p
        a, b = p + a.normalized() * min(w, a.length * .49), p + b.normalized() * min(w, b.length * .49)
        for k in range(segments + 1):
            t = k / segments
            out.append(a * (1 - t) ** 2 + p * 2 * t * (1 - t) + b * t * t)
    if not step: return out
    fine = [out[0]]
    for p in out[1:]:
        n = max(1, math.ceil((p - fine[-1]).length / step - 1e-6))
        q = fine[-1]
        fine += [q.lerp(p, k / n) for k in range(1, n + 1)]
    return fine


def lathe(profile, sides=24, mat='steel', matrix=None, angles=None, uv_radius=None, step=None, segments=2, nowear=False):
    """A profile of (r, z[, bevel]) turned round Z. Write it so the outside is on the right-hand side as it goes up. `angles` (radians, ascending, a full turn, first
    and last the same place) sets uneven columns and puts the seam at the first; UV0 is arc length (at uv_radius, else the profile's widest) by height."""
    prof = rounded(profile, step, segments)
    ang = list(angles) if angles else [math.tau * i / sides for i in range(sides + 1)]
    n = len(ang) - 1
    R = uv_radius or max(p[0] for p in prof)
    verts, ring = [], []
    for r, z in prof:
        ring.append(len(verts))
        if r < 1e-6: verts.append((0, 0, z))
        else: verts += [(r * math.cos(a), r * math.sin(a), z) for a in ang[:-1]]
    faces, uvs = [], []
    for j in range(len(prof) - 1):
        (r0, z0), (r1, z1) = prof[j], prof[j + 1]
        if r0 < 1e-6 and r1 < 1e-6: continue
        upright = abs(z1 - z0) > .9 * abs(r1 - r0)
        for i in range(n):
            k = (i + 1) % n
            c = [(ring[j] + i, i), (ring[j] + k, i + 1), (ring[j + 1] + k, i + 1), (ring[j + 1] + i, i)]
            if r0 < 1e-6: c = [(ring[j], i), c[2], c[3]]
            elif r1 < 1e-6: c = [c[0], c[1], (ring[j + 1], i)]
            faces.append([v for v, _ in c])
            for v, col in c: uvs.append((ang[col] * R, verts[v][2]) if upright else _box_uv(verts[v], (0, 0, r0 - r1)))
    return mesh(verts, faces, mat, uvs, matrix, nowear)


def fillet(points, radius, segments=6, step=None):
    """A 3D polyline with its corners turned at `radius`; with `step`, long runs are cut."""
    pts = [Vector(p) for p in points]
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p, a, b = pts[i], (pts[i - 1] - pts[i]).normalized(), (pts[i + 1] - pts[i]).normalized()
        half = a.angle(b) / 2
        if half > math.pi / 2 - 1e-3: out.append(p); continue
        c = p + (a + b).normalized() * radius / math.sin(half)
        t0, t1 = (p + a * radius / math.tan(half) - c).normalized(), (p + b * radius / math.tan(half) - c).normalized()
        out += [c + t0.slerp(t1, k / segments) * radius for k in range(segments + 1)]
    out.append(pts[-1])
    if not step: return out
    fine = [out[0]]
    for p in out[1:]:
        n = max(1, math.ceil((p - fine[-1]).length / step - 1e-6))
        q = fine[-1]
        fine += [q.lerp(p, k / n) for k in range(1, n + 1)]
    return fine


def sweep(path, section, mat='steel', up=None, closed=False, cap=True, matrix=None, nowear=False):
    """A section of (x, y) points, counter-clockwise seen from the path's end, carried along a path. Its y axis stays near `up`. UV0 is round the section by along the path."""
    pts = [Vector(p) for p in path]
    n, m = len(pts), len(section)
    up = Vector(up) if up else None
    verts, along, prev = [], [0.0], None
    for i, p in enumerate(pts):
        a = pts[i - 1] if i or closed else p
        b = pts[(i + 1) % n] if i < n - 1 or closed else p
        d0, d1 = (p - a).normalized(), (b - p).normalized()
        t = (d0 + d1).normalized()
        y = up if up else prev if prev else (Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0)))
        x = y.cross(t).normalized()
        y = t.cross(x)
        prev = y
        miter = 1 / max(.5, t.dot(d0 if d0.length else d1))
        if up: verts += [p + x * sx * miter + y * sy for sx, sy in section]
        else: verts += [p + x * sx + y * sy for sx, sy in section]
        if i: along.append(along[-1] + (p - pts[i - 1]).length)
    if closed: along.append(along[-1] + (pts[0] - pts[-1]).length)
    girth = [0.0]
    for k in range(m): girth.append(girth[-1] + math.dist(section[k], section[(k + 1) % m]))
    faces, uvs = [], []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(m):
            l = (k + 1) % m
            faces.append((i * m + k, i * m + l, j * m + l, j * m + k))
            uvs += [(girth[k], along[i]), (girth[k + 1], along[i]), (girth[k + 1], along[i + 1]), (girth[k], along[i + 1])]
    if cap and not closed:
        faces.append(tuple(range(m - 1, -1, -1))); uvs += [section[k] for k in range(m - 1, -1, -1)]
        faces.append(tuple((n - 1) * m + k for k in range(m))); uvs += list(section)
    return mesh(verts, faces, mat, uvs, matrix, nowear)


def tube(path, radius, sides=10, mat='steel', **kw):
    """A round bar or pipe along a path."""
    return sweep(path, [(radius * math.cos(math.tau * k / sides), radius * math.sin(math.tau * k / sides)) for k in range(sides)], mat, nowear=True, **kw)


def strip(path, width, thick, mat='steel', up=(0, 0, 1), chamfer=.002, **kw):
    """A flat bar along a path, `width` along `up`, with chamfered edges."""
    x, y, c = thick / 2, width / 2, chamfer
    return sweep(path, [(x, c - y), (x, y - c), (x - c, y), (c - x, y), (-x, y - c), (-x, c - y), (c - x, -y), (x - c, -y)], mat, up=up, **kw)


def box(size, bevel=.003, mat='steel', matrix=None, segments=1, cuts=0):
    """A box centred on its matrix with bevelled edges; `cuts` subdivides it so the masks have vertices to stand on."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segments, profile=.5, affect='EDGES')
    if cuts:
        lim = max(size) / (cuts + 1)
        for _ in range(4):
            long = [e for e in bm.edges if e.calc_length() > lim * 1.01]
            if not long: break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('t')
    bm.to_mesh(me); bm.free()
    ob = mesh([v.co for v in me.vertices], [tuple(f.vertices) for f in me.polygons], mat, None, matrix)
    bpy.data.meshes.remove(me)
    return ob


def bolt(matrix, size=.024, mat='steel', length=0.0):
    """A hex head standing on local XY, `size` its shank; `length` shows that much thread above it."""
    r, h = size * .92, size * .65
    prof = [(r, 0), *([(r, h * .8), (r * .8, h)] if size > .02 else [(r, h)])] + ([(size * .5, h), (size * .5, h + length)] if length else []) + [(0, h + length)]
    return lathe(prof, 6, mat, matrix)


def hollow(ob, amount=.85):
    """Mark a small patch as a hole drawn on a flat (a tie hole, a vent): bake_masks closes its occlusion by `amount`."""
    ob.data.attributes.new(HOLLOW, 'FLOAT', 'FACE').data.foreach_set('value', [amount] * len(ob.data.polygons))
    return ob


# ---- edges and normals ------------------------------------------------------------------------------------------------------------------------------

def modifier(ob, kind, **props):
    """Add a modifier and apply it."""
    m = ob.modifiers.new(kind, kind)
    for k, v in props.items(): setattr(m, k, v)
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]): bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def bevel(ob, width, segments=2, angle=30):
    """Bevel every edge sharper than `angle` degrees (for shapes not made with a bevel of their own)."""
    return modifier(ob, 'BEVEL', width=width, segments=segments, limit_method='ANGLE', angle_limit=math.radians(angle), harden_normals=False)


def shade(ob, angle=50):
    """Smooth normals, hard where two faces meet at more than `angle` degrees, weighted by face area so flats stay flat beside a bevel."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    lim = math.radians(angle)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < lim
    bm.to_mesh(me); bm.free()
    return modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def roughen(ob, amount, size=.5, where=None):
    """Push the vertices about by noise: `amount` in metres, `size` the width of a lump, `where(point)` a 0..1 weight. Cast and worn things are never true."""
    for v in ob.data.vertices:
        w = where(v.co) if where else 1
        if w: v.co += noise.noise_vector(v.co / size) * amount * w
    return ob


def join(name, parts):
    """One object of many parts, one material slot per surface, the matrices applied."""
    parts = [p for p in parts if p]
    for p in parts: p.data.transform(p.matrix_world); p.matrix_world = Matrix()
    ob = parts[0]
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=parts, selected_editable_objects=parts): bpy.ops.object.join()
    ob.name = ob.data.name = name
    return ob


# ---- the masks --------------------------------------------------------------------------------------------------------------------------------------

def bake_masks(ob, ground=True, stains=(), reach=3.0, rays=96, extra=()):
    """Write COLOR_0. R: ambient occlusion by rays to `reach` metres (the ground plane z=0 and the `extra` objects included). G: exposed-edge wear by curvature.
    B: `stains`, each dict(at=(x, y, z), width, length[, dir, strength]): a run of water or rust from `at` along `dir` (default straight down), fading over `length`."""
    me = ob.data
    n = len(me.vertices)
    vs, fs = [], []
    for o in [ob, *extra]:
        k = len(vs)
        vs += [o.matrix_world @ v.co for v in o.data.vertices]
        fs += [[k + i for i in f.vertices] for f in o.data.polygons]
    if ground:
        k = len(vs)
        vs += [Vector(p) for p in ((-999, -999, 0), (999, -999, 0), (999, 999, 0), (-999, 999, 0))]
        fs.append([k, k + 1, k + 2, k + 3])
    tree = BVHTree.FromPolygons(vs, fs)
    co = np.array([tuple(v) for v in vs[:n]])

    # rays over the hemisphere, cosine weighted, the pattern turned at every vertex; a hit counts less the farther it is
    rnd = random.Random(1)
    disc = [(math.sqrt((i + .5) / rays), i * 2.399963) for i in range(rays)]
    ao = np.ones(n)
    for i, v in enumerate(me.vertices):
        nor = v.normal
        x = nor.orthogonal().normalized(); y = nor.cross(x)
        p = vs[i] + nor * .012
        if ground and p.z < .02: p.z = .02
        spin, hit = rnd.random() * math.tau, 0.0
        for r, a in disc:
            d = x * (r * math.cos(a + spin)) + y * (r * math.sin(a + spin)) + nor * math.sqrt(1 - r * r)
            t = tree.ray_cast(p, d, reach)[3]
            if t is not None: hit += 1 - t / reach
        ao[i] = 1 - hit / rays

    # wear: how far the surface turns outward at a vertex; a big flat beside a bevel keeps a trace of it, the bevel all of it
    bm = bmesh.new(); bm.from_mesh(me)
    skip = bm.faces.layers.bool.get(NOWEAR)
    wear = np.zeros(n)
    for e in bm.edges:
        if len(e.link_faces) != 2 or skip and all(f[skip] for f in e.link_faces): continue
        a = math.degrees(e.calc_face_angle_signed(0))
        w = min(1, max(0, (a - 9) / 12))
        for v in e.verts: wear[v.index] = max(wear[v.index], w)
    narrow = [skip and f[skip] and 1 or min(e.calc_length() for e in f.edges) < .06 for f in bm.faces]
    bm.free()

    stain = np.zeros(n)
    for s in stains:
        d = np.array(s.get('dir', (0, 0, -1)), float); d /= np.linalg.norm(d)
        q = co - np.array(s['at'], float)
        t = q @ d
        side = np.linalg.norm(q - t[:, None] * d, axis=1)
        f = np.clip(t / s['length'], 0, 1)
        run = np.exp(-(side / (s['width'] * (1 + .5 * f))) ** 2) * (1 - f) ** 1.2 * np.clip(1 + t / .06, 0, 1)
        stain = np.maximum(stain, run * s.get('strength', 1))

    vi = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', vi)
    keep = np.zeros(len(me.loops))
    for f, thin in zip(me.polygons, narrow): keep[f.loop_start:f.loop_start + f.loop_total] = 1 if thin else .25
    shut = np.ones(len(me.loops))
    deep = me.attributes.get(HOLLOW)
    if deep:
        for f, h in zip(me.polygons, deep.data): shut[f.loop_start:f.loop_start + f.loop_total] = 1 - h.value
    old = me.color_attributes.get(MASKS)
    if old: me.color_attributes.remove(old)
    col = me.color_attributes.new(MASKS, 'FLOAT_COLOR', 'CORNER')
    col.data.foreach_set('color', np.stack([ao[vi] * shut, wear[vi] * keep, stain[vi], np.ones(len(vi))], 1).astype(np.float32).ravel())
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.find(MASKS)
    return ob


# ---- far, and out -----------------------------------------------------------------------------------------------------------------------------------

def triangles(ob):
    """The triangle count of an object."""
    return sum(len(f.vertices) - 2 for f in ob.data.polygons)


def far_copy(ob, tris, name=None, thin=.05):
    """A copy of at most `tris` triangles for the distance: loose parts slimmer than `thin` (and all the small ones) go, the rest is collapsed. The masks come along.
    A prop made of a few big turned shapes reads better if its builder makes the far one by hand with fewer sides and bakes that."""
    far = ob.copy(); far.data = ob.data.copy(); far.name = far.data.name = name or ob.name + '_far'
    bpy.context.scene.collection.objects.link(far)
    bm = bmesh.new(); bm.from_mesh(far.data)
    left, parts = set(bm.verts), []
    while left:
        stack = [left.pop()]; part = list(stack)
        while stack:
            for e in stack.pop().link_edges:
                for v in e.verts:
                    if v in left: left.remove(v); stack.append(v); part.append(v)
        size = [max(v.co[k] for v in part) - min(v.co[k] for v in part) for k in range(3)]
        parts.append((max(size), sorted(size)[1], part))
    big = max(p[0] for p in parts)
    for longest, middle, part in parts:
        if middle < thin or longest < big * .08: bmesh.ops.delete(bm, geom=part, context='VERTS')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(far.data); bm.free()
    for _ in range(6):
        have = triangles(far)
        if have <= tris: break
        modifier(far, 'DECIMATE', ratio=max(.001, tris / have * .97))
    return shade(far, 60)


def export_glb(objects, path):
    """Write the objects as one .glb (+Y up, no images, no lights, no cameras) and print triangles per node and the bounds in the file's frame."""
    for o in bpy.context.scene.objects: o.select_set(o in objects)
    for o in objects:
        for a in [a.name for a in o.data.attributes if a.name in (NOWEAR, HOLLOW)]: o.data.attributes.remove(o.data.attributes[a])
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_extras=False)
    for o in objects:
        c = np.array([tuple(v.co) for v in o.data.vertices])
        lo, hi = c.min(0), c.max(0)
        print(f'HUBKIT {o.name}: {triangles(o)} tris, x {lo[0]:.2f}..{hi[0]:.2f}, y {lo[2]:.2f}..{hi[2]:.2f}, z {-hi[1]:.2f}..{-lo[1]:.2f}')
    print(f'HUBKIT wrote {path} ({os.path.getsize(path)} bytes)')

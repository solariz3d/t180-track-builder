# tools/blender/props_stop/_hands.py: THE HANDS AND THE LOOKS of what stands at a filling stop and of the rigs that call there (stop.py here, ../props_rigs/rigs.py).
# Said in the world's own way: x to the right, y up, z the way a thing faces; P() turns that into Blender's. Unlike the breakers' things these are in use: paint that is washed now and then,
# chipped where hands and hoses knock it, rust only where water stands, the desert's dust from the ground up.
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
import hubkit as hk
from hubkit import Look

T, R = Matrix.Translation, lambda deg, axis: Matrix.Rotation(math.radians(deg), 4, axis)
P = lambda x, y, z: Vector((x, -z, y))
sides, EARTH, RUST = (-1, 1), (.34, .215, .135), ((.070, .026, .013), (.235, .085, .031))


# ---- letters and figures, as a picture a look can read ----
def words(name, lines, w, h, px=512):
    """lines: (text, x, y, size), middle and foot, in metres on a board w by h with 0, 0 in its middle; or (x0, y0, x1, y1), a filled block. White on black."""
    s = 2; W, H = px * s, max(8, round(px * h / w)) * s; a = np.zeros((H, W), np.float32); tris = []
    for l in lines:
        if not isinstance(l[0], str): x0, y0, x1, y1 = l; tris += [((x0, y0), (x1, y0), (x1, y1)), ((x0, y0), (x1, y1), (x0, y1))]; continue
        text, x, y, size = l; c = bpy.data.curves.new('t', 'FONT'); c.body = text; c.size = size * 1.42; c.align_x = 'CENTER'; c.offset = size * .018; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.update(); m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); tris += [tuple((m.vertices[i].co.x + x, m.vertices[i].co.y + y) for i in t.vertices) for t in m.loop_triangles]; bpy.data.objects.remove(o)
    for t in tris:
        q = np.array([((p[0] / w + .5) * W, (p[1] / h + .5) * H) for p in t]); lo = np.maximum(np.floor(q.min(0)).astype(int), 0); hi = np.minimum(np.ceil(q.max(0)).astype(int) + 1, (W, H))
        if (hi <= lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5); e = [(q[(i + 1) % 3, 0] - q[i, 0]) * (Y - q[i, 1]) - (q[(i + 1) % 3, 1] - q[i, 1]) * (X - q[i, 0]) for i in range(3)]
        a[lo[1]:hi[1], lo[0]:hi[0]][(np.minimum.reduce(e) >= 0) | (np.maximum.reduce(e) <= 0)] = 1
    a = a.reshape(H // s, s, W // s, s).mean((1, 3)); im = bpy.data.images.new(name, W // s, H // s, float_buffer=True, is_data=True); im.pixels.foreach_set(np.dstack([a, a, a, np.ones_like(a)]).astype(np.float32).ravel()); im.pack(); return im


def stamp(k, im, at, size, face='z'):
    """Where the words lie, 0 to 1: on whatever faces +-z (or +-x), the right way round on either side. at: the board's middle (across, up)."""
    x, y, z = k.xyz(); n = k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')]).node.outputs; across, look = (x, k.mul(n[1], -1.0)) if face == 'z' else (y, n[0]); s = k.do('SIGN', look)
    u = k.add(k.mul(k.add(k.mul(across, s), -at[0]), 1 / size[0]), .5); v = k.add(k.mul(k.add(z, -at[1]), 1 / size[1]), .5)
    return k.mul(k.node('TexImage', {'Vector': k.node('CombineXYZ', [u, v, 0.0])}, image=im, extension='CLIP'), k.step(.6, .7, k.do('ABSOLUTE', look)))


# ---- looks ----
def coat(name, rust=.2, base=None, rough=.36, foot=.7, dust=.5, metal=0.0, chips=1.0, marks=(), bands=None, oil=0.0):
    """Enamel on sheet steel. base None: the row's paint; else its own colour. marks: k -> [(0..1, colour)] over the coat. bands: k -> 0..1, where the row's paint gives way to a cream of its own."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(1.4, 6), k.noise(7, 6), k.noise(80, 4); op, near, ed = k.open(.45), k.open(.07), k.edge(.006)
    up = k.step(.35, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); runs = k.step(.54, .76, k.noise(1, 4, k.at((13, 13, .5)))); low = k.step(foot, 0, z)
    own = 0.0 if base else 1.0; tone = k.add(.76, k.mul(big, .26), k.mul(mid, .16), k.mul(up, .10)); c = k.shade(base or (.48, .48, .48), tone); paint = own
    if bands is not None: b = bands(k); c = k.mix(c, k.shade((.60, .54, .43), tone), b); paint = k.mul(own, k.less(b))
    for m, colour in (marks(k) if marks else ()): c = k.mix(c, colour, m); paint = k.mul(paint, k.less(m))
    c = k.mix(c, k.shade(c, .55), k.mul(runs, .55, k.less(up))); c = k.mix(c, k.shade(c, .62), k.mul(k.step(.97, .55, near), .9)); c = k.mix(c, k.mix(c, (.40, .30, .17), .5), k.mul(k.step(.46, .72, k.noise(2.2, 6)), .45)); c = k.mix(c, k.shade(c, 1.3), k.mul(k.step(.69, .73, k.noise(1, 3, k.at((9, 9, 70)))), .5))   # grey down the walls, dark in every seam
    much = k.add(k.mul(big, .40), k.mul(mid, .46), k.mul(ed, .17), k.mul(k.less(near), .20), k.mul(low, .07)); line = .695 - .16 * rust; red = k.step(line, line + .03, much); halo = k.step(line - .05, line, much)
    chip = k.mul(k.step(.60, .66, k.add(k.mul(k.noise(26, 4), .62), k.mul(ed, .24))), k.step(.25, .6, ed), chips); r = k.mix(RUST[0], RUST[1], k.step(.32, .7, k.add(k.mul(mid, .5), k.mul(fine, .5))))
    c = k.mix(c, (.25, .15, .10), k.mul(halo, .4)); c = k.mix(c, (.16, .13, .115), chip); c = k.mix(c, r, red)
    if oil: c = k.mix(c, (.014, .011, .009), k.mul(k.step(.93, .5, k.add(near, k.mul(k.add(mid, -.5), .7))), oil))
    d = k.do('MINIMUM', k.mul(k.add(k.mul(low, low, 1.1), k.mul(low, .15), k.mul(up, .50), k.mul(k.step(.95, .4, near), .32)), k.step(.28, .66, k.add(k.mul(big, .5), k.mul(mid, .5))), dust * 1.3), .85); c = k.mix(c, EARTH, d); gone = k.mul(k.less(red), k.less(chip), k.less(d))
    return k.out(k.shade(c, k.add(.24, k.mul(op, .32), k.mul(near, .44))), k.do('MINIMUM', k.add(rough, k.mul(red, .5), k.mul(d, .55), k.mul(mid, .08)), .97), k.mul(paint, gone) if own else 0.0, k.add(k.mul(red, k.mul(fine, .0009)), k.mul(k.noise(2.4, 2), .009 if metal < .5 else .002)), .005, k.mul(gone, metal) if metal else 0.0).name


def chrome(name, rust=.15, foot=.5): return coat(name, rust, (.52, .51, .49), .20, foot, .35, .92, 0.0)
def alloy(name, rust=0.0, foot=.8, dust=.45): return coat(name, rust, (.44, .44, .43), .42, foot, dust, .75, 0.0)
def black(name, foot=.6, oil=0.0, rust=.35): return coat(name, rust, (.030, .029, .028), .55, foot, .6, 0.0, .5, oil=oil)


def rubber(name, foot=.5):
    k = Look(name); x, y, z = k.xyz(); d = k.mul(k.add(k.mul(k.step(foot, 0, z), .34), .16), k.step(.25, .8, k.noise(34, 5))); return k.out(k.shade(k.mix((.020, .019, .018), EARTH, d), k.add(.35, k.mul(k.open(.06), .65))), .84, 0.0, k.mul(k.noise(110, 3), .0004), .003).name


def glass(name, c=(.014, .019, .021), dust=.25):
    k = Look(name); d = k.mul(k.step(.42, .75, k.add(k.mul(k.noise(3, 6), .7), k.mul(k.less(k.open(.10)), .5))), dust); return k.out(k.mix(k.shade(c, k.add(.7, k.mul(k.noise(1.5, 2), .6))), EARTH, d), k.add(.07, k.mul(d, .8)), 0.0, None, .003).name


def lens(name, c): k = Look(name); return k.out(k.shade(c, k.add(.6, k.mul(k.open(.05), .4))), .16, 0.0, k.mul(k.do('SINE', k.mul(k.xyz()[0], 420.0)), .0006), .002).name


def timber(name, along='x', tones=((.12, .078, .048), (.40, .30, .205)), painted=0.0, nails=None, marks=None):
    """Boards; along: the way they run, in the world's axes. painted: how much of the row's paint is left on them."""
    k = Look(name); one = k.part(); s = {'x': lambda a, b: (a, b, b), 'z': lambda a, b: (b, a, b), 'y': lambda a, b: (b, b, a)}[along]; long, hair = k.noise(1, 5, k.at(s(2.2, 40), one)), k.noise(1, 4, k.at(s(6, 300), one), .7); op, ed = k.open(.10), k.edge(.005)
    crack = k.step(.655, .70, k.noise(1, 3, k.at(s(1.4, 80), one))); knot = k.step(.14, .03, k.cells(1, k.at(s(1.6, 5.5), one))); c = k.mix(tones[0], tones[1], k.step(.26, .84, k.add(k.mul(long, .75), k.mul(hair, .35), k.mul(k.add(one, -.5), .32), k.mul(knot, -.25)))); c = k.mix(c, (.42, .35, .27), k.mul(ed, .4)); c = k.mix(c, (.02, .014, .010), k.mul(crack, .85))
    h = k.add(k.mul(long, .0012), k.mul(hair, .0006), k.mul(crack, -.0025)); worn = k.add(k.mul(k.noise(8, 6), .55), k.mul(hair, .35), k.mul(ed, .30), k.mul(crack, .5)); p = k.mul(k.step(.40 + .30 * painted, .36 + .30 * painted, worn), 1.0 if painted else 0.0)
    if painted: c = k.mix(c, k.grey(k.add(.42, k.mul(long, .12), k.mul(hair, .06))), p)
    for m, colour in (marks(k) if marks else ()): c = k.mix(c, colour, k.mul(m, k.step(.64, .44, k.add(k.mul(k.noise(12, 5), .6), k.mul(hair, .4))), .85))
    if nails is not None: d = nails(k); c = k.mix(c, (.10, .036, .017), k.mul(k.step(.03, .004, d), .5)); c = k.mix(c, (.035, .024, .02), k.step(.0062, .005, d))
    dirt = k.mul(k.step(.30, 0, k.xyz()[2]), k.step(.4, .65, k.noise(6, 5)), .4); c = k.mix(c, EARTH, dirt); return k.out(k.shade(c, k.add(.24, k.mul(op, .76))), .80, k.mul(p, k.less(dirt)), h, .004).name


# ---- parts ----
def box(size, at, mat, r=.008, turn=None, seg=1): return hk.box((size[0], size[2], size[1]), min(r, min(size) * .45), mat, T(P(*at)) @ (turn or Matrix()), seg)
def turned(prof, at, mat, n=16, axis='y', turn=None): return hk.lathe(prof, n, mat, T(P(*at)) @ (turn or Matrix()) @ {'x': R(90, 'Y'), 'y': Matrix(), 'z': R(90, 'X')}[axis])
def rod(r, L, at, mat, n=12, axis='y', e=.006): return turned([(0, -L / 2), (r - e, -L / 2), (r, -L / 2 + e), (r, L / 2 - e), (r - e, L / 2), (0, L / 2)], at, mat, n, axis)
def tube(path, r, mat, n=7, bend=0.0, seg=4): q = [P(*p) for p in path]; return hk.tube(hk.fillet(q, bend, seg) if bend else q, r, n, mat)
def plate(pts, thick, mat, r=.006, seg=1, axis='x', at=0.0):
    """A cut plate: its outline (z, y) pulled along x, or (x, y) along z; thick, its middle at `at`."""
    w = (lambda a, b, t: P(t, b, a)) if axis == 'x' else (lambda a, b, t: P(a, b, t)); m = len(pts); vs = [w(*p, at + thick / 2) for p in pts] + [w(*p, at - thick / 2) for p in pts]
    ob = hk.mesh(vs, [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(i, m + i, m + (i + 1) % m, (i + 1) % m) for i in range(m)], mat); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); hk.uv_box(ob)
    return hk.bevel(ob, r, seg, 25) if r else ob
def rounded(x0, y0, x1, y1, r, n=4): return [(cx + r * math.cos(math.radians(a + 90 * i / n)), cy + r * math.sin(math.radians(a + 90 * i / n))) for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)) for i in range(n + 1)]


def pictured(far, near, names):
    """A light shape made by hand wears the near one's picture: each of its faces is laid over the largest near face of the same look that looks the same way, so what is drawn there is seen from afar as well."""
    a, b = near.data, far.data; src = a.uv_layers['UVMap'].data; dst = b.uv_layers['UVMap'].data; by = {}
    for q in a.polygons: by.setdefault(names[q.material_index], []).append(q)
    for f in b.polygons:
        own = by[b.materials[f.material_index].name]; score = lambda q: q.area ** .5 * max(.001, q.normal.dot(f.normal)) ** 4 / (.3 + (q.center - f.center).length); q = max(own, key=score); p = [a.vertices[a.loops[i].vertex_index].co for i in q.loop_indices]; t = [src[i].uv for i in q.loop_indices]
        u = p[1] - p[0]; far_ = max(range(2, len(p)), key=lambda i: u.cross(p[i] - p[0]).length); v = p[far_] - p[0]; M = np.array([[u.dot(u), u.dot(v)], [u.dot(v), v.dot(v)]]); lo = [min(c[k] for c in t) for k in (0, 1)]; hi = [max(c[k] for c in t) for k in (0, 1)]; e = [(hi[k] - lo[k]) * .04 for k in (0, 1)]
        for i in f.loop_indices:
            d = b.vertices[b.loops[i].vertex_index].co - p[0]; s, r = np.linalg.solve(M + np.eye(2) * 1e-12, (d.dot(u), d.dot(v))); w = t[0] + (t[1] - t[0]) * float(s) + (t[far_] - t[0]) * float(r); dst[i].uv = [min(hi[k] - e[k], max(lo[k] + e[k], w[k])) for k in (0, 1)]
    return far


class Family:
    """One sheet and one file. make(name, parts, at, px, far): joins, bakes into that square of the sheet, and makes its light shape: a number of triangles, or parts of its own."""
    def __init__(self, out, name): self.out, self.name, self.nodes, self.sheet = out, name, [], hk.Sheet(2048, 24)
    def make(self, name, parts, at, px, far=200, ground=True, angle=40, tight=.004, room=None, thin=.05):
        ob = hk.shade(hk.join(name, parts), angle); self.share(ob, room or {}); self.sheet.layout(ob, tight); self.sheet.bake(ob, at, px, ground=ground, laid=True)
        f = hk.far_copy(ob, far, thin=thin) if isinstance(far, int) else hk.shade(pictured(hk.join('f', far), ob, [m.name for m in ob.data.materials]), 30); f.name = f.data.name = name + '_far'; self.nodes += [ob, f]; print('MADE', name, hk.triangles(ob), hk.triangles(f), flush=True); return ob
    def share(self, ob, room):
        """room: by look, how much larger than the rest it lies on the sheet: more for what is read, less for what is seldom looked at."""
        uv = ob.data.uv_layers['UVMap'].data
        for f in ob.data.polygons:
            s = room.get(ob.data.materials[f.material_index].name, 1)
            if s != 1:
                for i in f.loop_indices: uv[i].uv *= s
    def write(self):
        one = hk.material('sheet')
        for o in self.nodes:
            o.data.materials.clear(); o.data.materials.append(one); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); o.data.update()
        self.sheet.write(os.path.join(self.out, self.name), os.environ.get('HUB_LOOK')); hk.export_glb(self.nodes, os.path.join(self.out, self.name + '.glb'))

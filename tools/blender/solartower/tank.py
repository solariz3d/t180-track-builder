# tools/blender/solartower/tank.py: THE MOLTEN-SALT TANK of the solar tower, 39 m across: a ribbed shell on a cooled ring foundation, a domed roof, a stair
# round the side, and the pumps on a steel bridge that stands on its own legs over the roof. It also holds the few shapes its neighbours share (see below).
#   node tools/hub-assets.cjs solartower tank
# Writes tank.glb: nodes `salt_tank` and `salt_tank_far`. Origin on the ground at the tank's middle; the bridge and the pumps are on the front (+z) side.
#   surfaces   painted: the cladding, tinted hot or cold by whoever places it      steel: stairs, rails, bridge, legs      concrete: the foundation
#   masks      blue on the roof and shell under the pumps: steel browned by heat (the surface's own `stain: 'rust'`)
#   pipes      two lagged pipes, 0.7 m, end in flanges at file (-17, 7.6, 16.4) and (-15.6, 7.6, 16.4), pointing to +z, over a 6.5 m road clearance
# SHARED with hall, cooling, steam, yard and smalls: block, plate, beam, ibeam, bar, rail, along, tread, stair, lagged, drum, finish, export.
import json, math, os, struct, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bmesh, bpy
import hubkit as hk
import numpy as np
from mathutils import Matrix, Vector

T = Matrix.Translation
ROUND = 'round'   # face attribute: a bar shaded round whatever its angles
PULL = 'pull'   # vertex attribute: see eased()
FLAT = 62   # degrees: a six-sided bar stays round, a box stays sharp


# ---- shared shapes -----------------------------------------------------------------------------------------------------------------------------------

def plate(x0, x1, y0, y1, z0, z1, mat='steel', matrix=None):
    """A plain box from corner to corner: small or thin things, no worn edge."""
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    return hk.mesh(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat, None, matrix, nowear=True)


def block(x0, x1, y0, y1, z0, z1, mat='concrete', bevel=.04, step=None, matrix=None):
    """A box with bevelled edges; `step` (x, y, z) cuts it across so the masks have rows to stand on. 0 leaves a direction whole."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    lo, hi = Vector((x0, y0, z0)), Vector((x1, y1, z1))
    for v in bm.verts: v.co = Vector([lo[k] + (v.co[k] + .5) * (hi[k] - lo[k]) for k in range(3)])
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, profile=.5, affect='EDGES')
    for k in range(3):
        s = step[k] if step else 0
        n = max(1, round((hi[k] - lo[k]) / s)) if s else 1
        for i in range(1, n):
            q, d = Vector((0, 0, 0)), Vector((0, 0, 0))
            q[k], d[k] = lo[k] + (hi[k] - lo[k]) * i / n, 1
            bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=q, plane_no=d)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.index_update()
    ob = hk.mesh([v.co for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], mat, None, matrix)
    bm.free()
    return ob


def eased(ob, a, b):
    """A bar's two ends are often buried in what they meet, and would bake black for its whole length. Note a place further in, clear of the joint, for each end
    vertex to be shaded from; finish() moves them there for the bake and back."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized() * min(.7, (b - a).length * .22)
    pull = ob.data.attributes.new(PULL, 'FLOAT_VECTOR', 'POINT')
    pull.data.foreach_set('vector', [c for v in ob.data.vertices for c in (d if (v.co - a).length < (v.co - b).length else -d)])
    return ob


def beam(a, b, w, h=None, mat='steel', up=(0, 0, 1), cap=False):
    """A square bar from a to b, w across and h along `up`."""
    h = h or w
    if abs((Vector(b) - Vector(a)).normalized().dot(Vector(up))) > .95: up = (0, 1, 0)
    return eased(hk.sweep([a, b], [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], mat, up=up, cap=cap, nowear=True), a, b)


def ibeam(a, b, w, h, t=.03, mat='steel', up=(0, 0, 1), cap=False):
    """A rolled section from a to b: flanges w wide, h deep along `up`."""
    if abs((Vector(b) - Vector(a)).normalized().dot(Vector(up))) > .95: up = (0, 1, 0)
    x, y, s = w / 2, h / 2, t / 2
    return eased(hk.sweep([a, b], [(-x, -y), (x, -y), (x, t - y), (s, t - y), (s, y - t), (x, y - t), (x, y), (-x, y), (-x, y - t), (-s, y - t), (-s, t - y), (-x, t - y)], mat, up=up, cap=cap, nowear=True), a, b)


def bar(path, r=.025, mat='steel', sides=3):
    """A thin round bar with open ends: three sides, shaded round."""
    ob = hk.tube(path, r, sides, mat, cap=False)
    ob.data.attributes.new(ROUND, 'BOOLEAN', 'FACE').data.foreach_set('value', [True] * len(ob.data.polygons))
    return eased(ob, *path) if len(path) == 2 else ob


def rail(path, posts=None, high=1.1, mat='steel', toe=True, r=.028):
    """A handrail over a walkway's edge: top and middle bars, a post at each point of `posts` (else of the path), a toe board."""
    up = lambda h: [(p[0], p[1], p[2] + h) for p in path]
    out = [bar(up(high), r, mat), bar(up(high * .52), r * .8, mat)]
    if toe: out.append(hk.sweep(up(.08), [(0, -.08), (0, .08)], mat, up=(0, 0, 1), cap=False, nowear=True))
    for p in posts or path: out.append(bar([tuple(p), (p[0], p[1], p[2] + high)], r, mat))
    return out


def along(a, b, every):
    """Points from a to b no further apart than `every`."""
    a, b = Vector(a), Vector(b)
    n = max(1, math.ceil((b - a).length / every - 1e-6))
    return [tuple(a.lerp(b, k / n)) for k in range(n + 1)]


def tread(half, long, mat='steel', matrix=None):
    """A grating step or plank seen from all round: flat on top, a shallow wedge below, open at its ends."""
    return hk.sweep([(0, -long / 2, 0), (0, long / 2, 0)], [(half, 0), (-half, 0), (0, -.07)][::-1], mat, up=(0, 0, 1), cap=False, matrix=matrix, nowear=True)


def stair(a, b, wide=1.0, mat='steel', side=(1, 1)):
    """A straight open stair from a up to b (its middle line): two strings, treads, rails on the sides asked for."""
    a, b = Vector(a), Vector(b)
    flat = Vector((b.x - a.x, b.y - a.y, 0)).normalized()
    s = Vector((-flat.y, flat.x, 0))
    n = max(2, round((b.z - a.z) / .21))
    out = []
    for q in (-1, 1): out.append(beam(a + s * q * wide / 2, b + s * q * wide / 2, .05, .28, mat, cap=True))
    ang = math.atan2(flat.y, flat.x)
    for k in range(1, n):
        p = a.lerp(b, k / n)
        out.append(tread(.14, wide, mat, T(p) @ Matrix.Rotation(ang, 4, 'Z')))
    for q, on in zip((-1, 1), side):
        if on: out += rail(along(a + s * q * wide / 2, b + s * q * wide / 2, 2.2), toe=False)
    return out


def lagged(path, r=.35, mat='painted', sides=10, every=3.2, turn=None, bands=True, ends=False):
    """An insulated pipe: a smooth jacket turned at its corners, with a raised band at every joint of the jacket. `ends` closes it with flanges."""
    line = hk.fillet(path, turn or r * 2.2, 3) if len(path) > 2 else [Vector(p) for p in path]
    out = [hk.tube(line, r, sides, mat, cap=False)]
    a, b = (Vector(line[1]) - Vector(line[0])), (Vector(line[-2]) - Vector(line[-1]))   # its two ends are shaded from a little way in: see eased()
    a, b, n = a.normalized() * min(.9, a.length * .4), b.normalized() * min(.9, b.length * .4), len(line)
    out[0].data.attributes.new(PULL, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [c for i in range(n) for _ in range(sides) for c in (a if i == 0 else b if i == n - 1 else (0, 0, 0))])
    def ring(p, d, w, k, m):
        rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
        return hk.lathe([(r - .005, -w * 1.6), (k, -w), (k, w), (r - .005, w * 1.6)], sides, m, T(p) @ rot, nowear=True)
    if bands:
        for a, b in zip(path[:-1], path[1:]):
            a, b = Vector(a), Vector(b)
            d, L, gap = (b - a).normalized(), (b - a).length, (turn or r * 2.2) if len(path) > 2 else .3
            n = int((L - 2 * gap) / every)
            for k in range(n + 1): out.append(ring(a + d * (gap + (L - 2 * gap) * (k + .5) / (n + 1)), d, .06, r + .03, mat))
    if ends:
        for p, q in ((path[0], path[1]), (path[-1], path[-2])):
            d = (Vector(p) - Vector(q)).normalized()
            rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
            out.append(hk.lathe([(r * .7, -.12), (r + .12, -.12), (r + .12, 0), (0, 0)], sides, 'steel', T(p) @ rot, nowear=True))
    return out


def drum(a, b, r, mat='painted', sides=20, head=.25, step=None, bands=0):
    """A closed vessel from a to b with dished ends `head` deep (a share of r) and `bands` lagging hoops."""
    a, b = Vector(a), Vector(b)
    L, h = (b - a).length, r * head
    m = T(a) @ Vector((0, 0, 1)).rotation_difference(b - a).to_matrix().to_4x4()
    dish = lambda z, s: [(r * math.cos(t), z + s * h * math.sin(t)) for t in (math.radians(q) for q in (20, 55))]
    out = [hk.lathe([(0, 0), *[(q, z) for q, z in reversed(dish(h, -1))], (r, h), (r, L - h), *dish(L - h, 1), (0, L)], sides, mat, m, step=step)]
    for k in range(bands):
        z = h + (L - 2 * h) * (k + .5) / bands
        out.append(hk.lathe([(r - .005, z - .1), (r + .035, z - .05), (r + .035, z + .05), (r - .005, z + .1)], sides, mat, m, nowear=True))
    return out


def finish(name, parts, stains=(), reach=4.0, rays=48, extra=(), ground=True, angle=FLAT, lift=None):
    """Join, set the normals, bake the masks. `lift` {surface: 0..1}: how open the darkest place of that surface may still be, for thin work before a dark back."""
    ob = hk.join(name, parts)
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    soft = bm.faces.layers.bool.get(ROUND)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and (e.calc_face_angle(0) < math.radians(angle) or bool(soft and all(f[soft] for f in e.link_faces)))
    bm.to_mesh(me); bm.free()
    if soft: me.attributes.remove(me.attributes[ROUND])
    hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)
    pull = ob.data.attributes.get(PULL)
    if pull:
        off = [Vector(p.vector) for p in pull.data]
        for v, d in zip(ob.data.vertices, off): v.co += d
    hk.bake_masks(ob, ground=ground, stains=stains, reach=reach, rays=rays, extra=extra)
    if pull:
        for v, d in zip(ob.data.vertices, off): v.co -= d
        ob.data.attributes.remove(ob.data.attributes[PULL])
    if lift:
        me = ob.data
        col = np.zeros(len(me.loops) * 4, np.float32); me.color_attributes[hk.MASKS].data.foreach_get('color', col); col = col.reshape(-1, 4)
        for f in me.polygons:
            k = lift.get(me.materials[f.material_index].name)
            if k: col[f.loop_start:f.loop_start + f.loop_total, 0] = k + (1 - k) * col[f.loop_start:f.loop_start + f.loop_total, 0]
        me.color_attributes[hk.MASKS].data.foreach_set('color', col.ravel())
    return ob


def export(objects, path):
    """hk.export_glb, then its numbers made smaller: places in 16 bits over each node's own size (a node's scale and place undo it), normals in 8, masks in 8.
    A quarter off the file; the largest piece here is 65 m, so a step is about 1 mm."""
    hk.export_glb(objects, path)
    raw = open(path, 'rb').read()
    n = struct.unpack_from('<I', raw, 12)[0]
    doc, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    kinds = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    def read(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(data, kinds[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    out, views, accs = b'', [], []
    def write(arr, kind, comp, norm=False, stride=None, index=False, bounds=False):
        nonlocal out
        b = arr.tobytes(); b += bytes(-len(b) % 4)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(b), 'target': 34963 if index else 34962, **({'byteStride': stride} if stride else {})})
        accs.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': kind, **({'normalized': True} if norm else {})})
        if bounds: accs[-1].update(min=[int(q) for q in arr[:, :3].min(0)], max=[int(q) for q in arr[:, :3].max(0)])
        out += b
        return len(accs) - 1
    pad = lambda q, t: np.concatenate([q, np.zeros((len(q), 1))], 1).astype(t)
    for node in doc['nodes']:
        prims = doc['meshes'][node['mesh']]['primitives']
        ps = [read(p['attributes']['POSITION']) for p in prims]
        lo, hi = np.min([p.min(0) for p in ps], 0).astype(float), np.max([p.max(0) for p in ps], 0).astype(float)
        c, h = (lo + hi) / 2, float((hi - lo).max() / 2)
        node.update(translation=[float(q) for q in c], scale=[h] * 3)
        for p, pos in zip(prims, ps):
            a = p['attributes']; col = read(a['COLOR_0']).astype(float); top = {5126: 1, 5123: 65535, 5121: 255}[doc['accessors'][a['COLOR_0']]['componentType']]
            col = col / top
            if col.shape[1] == 3: col = np.concatenate([col, np.ones((len(col), 1))], 1)
            i = read(p['indices'])
            p['attributes'] = {'POSITION': write(pad(np.round((pos - c) / h * 32767), np.int16), 'VEC3', 5122, True, 8, bounds=True),
                               'NORMAL': write(pad(np.round(np.clip(read(a['NORMAL']), -1, 1) * 127), np.int8), 'VEC3', 5120, True, 4),
                               'TEXCOORD_0': write(read(a['TEXCOORD_0']), 'VEC2', 5126),
                               'COLOR_0': write(np.round(np.clip(col, 0, 1) * 255).astype(np.uint8), 'VEC4', 5121, True)}
            p['indices'] = write(i.astype(np.uint16) if i.max() < 65535 else i.astype(np.uint32), 'SCALAR', 5123 if i.max() < 65535 else 5125, index=True)
    doc.update(accessors=accs, bufferViews=views, buffers=[{'byteLength': len(out)}], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])
    j = json.dumps(doc, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(out), len(j), 0x4e4f534a) + j + struct.pack('<II', len(out), 0x004e4942) + out)


# ---- the tank ----------------------------------------------------------------------------------------------------------------------------------------

R, BASE_R, BASE, EAVE, RISE = 19.5, 20.6, 1.1, 13.1, 3.9       # shell, foundation, its top, the shell's top, the dome's rise
ORB = (R * R + RISE * RISE) / (2 * RISE)
STAIR0, SWEEP = -54, 62                                        # file degrees: the stair starts behind the +x side and climbs this far round to the front
BRIDGE_Y, HALF, DECK = -11.6, 19.6, 17.1                       # the bridge: its line, half its span, its deck
PUMPS = (-9.6, -4.8, 0, 4.8)


def dome(r): return EAVE + RISE - ORB + math.sqrt(max(0, ORB * ORB - r * r))


def shell():
    """The ribbed cladding: 84 standing ribs, a flashing at every sheet joint, a kick-out skirt at the foot."""
    n, out = 84, []
    cols = []
    for k in range(n):
        a, w = math.tau * k / n, math.tau / n
        cols += [(a, 0), (a + w * .70, 0), (a + w * .775, .145), (a + w * .925, .145)]
    rows = (BASE + .5, 6.7, 7.5, EAVE - 1.6, EAVE - .1)   # none inside a flashing, where it would bake black
    verts = [((R + d) * math.cos(a), (R + d) * math.sin(a), z) for z in rows for a, d in cols]
    m, faces, uvs = len(cols), [], []
    for j in range(len(rows) - 1):
        for i in range(m):
            k = (i + 1) % m
            faces.append((j * m + i, j * m + k, (j + 1) * m + k, (j + 1) * m + i))
            u0, u1 = cols[i][0] * R, (cols[k][0] + (math.tau if k == 0 else 0)) * R
            uvs += [(u0, rows[j]), (u1, rows[j]), (u1, rows[j + 1]), (u0, rows[j + 1])]
    out.append(hk.mesh(verts, faces, 'painted', uvs, nowear=True))
    for z in (7.1,): out.append(hk.lathe([(R + .1, z - .12), (R + .22, z - .12), (R + .22, z + .1), (R, z + .2)], 56, 'painted', nowear=True))
    out.append(hk.lathe([(R - .1, BASE), (R + .28, BASE + .06), (R + .28, BASE + .16), (R, BASE + .46)], 56, 'painted', nowear=True))
    return out


def roof():
    """A dome with a deep eave ring, 48 seams that run up to a crown, a walk ring of rail, vents."""
    out = [hk.lathe([(R - .1, EAVE - .02), (R + .42, EAVE - .02), (R + .42, EAVE + .34), (R + .3, EAVE + .34), (R + .3, EAVE + .1), (R - .3, dome(R - .3) + .02),
                     *[(q, dome(q)) for q in (17, 14.5, 12, 9.5, 5.5, 2.2)], (0, dome(0))], 96, 'painted')]
    for k in range(48):
        a, last = math.tau * k / 48, 2.2 if k % 2 == 0 else 5.5
        q = [r for r in (R - .3, 14.5, 9.5, 5.5, 2.2) if r >= last]
        out.append(hk.sweep([(r * math.cos(a), r * math.sin(a), dome(r) + .03) for r in q], [(-.09, -.06), (.09, -.06), (0, .09)], 'painted', up=(0, 0, 1), cap=False, nowear=True))
        out[-1].data.attributes.new(ROUND, 'BOOLEAN', 'FACE').data.foreach_set('value', [True] * len(out[-1].data.polygons))
    z = dome(0)
    out.append(hk.lathe([(2.3, z - .15), (2.3, z + .22, .03), (1.2, z + .3), (1.2, z + .9), (1.5, z + .9), (1.5, z + 1.02), (0, z + 1.5)], 24, 'painted'))
    for deg, r in ((150, 8), (215, 8), (270, 6.5)):   # breathers with their hoods
        p = hk.at(deg, r)
        q = dome(r)
        out.append(hk.lathe([(.34, q - .2), (.34, q + 1.1), (.62, q + 1.1), (.62, q + 1.3), (0, q + 1.65)], 12, 'painted', p))
        out.append(hk.lathe([(.6, q - .15), (.6, q + .16), (.34, q + .16)], 12, 'painted', p))
    # the rail round the eave, open where the stair comes up
    a0, a1 = STAIR0 + SWEEP + 4, STAIR0 + SWEEP + 356
    ring = [tuple(hk.at(a0 + (a1 - a0) * k / 48, R + .36, EAVE + .34).translation) for k in range(49)]
    out += rail(ring, ring[::2], toe=False)
    return out


def foundation():
    """The ring beam, the air pipes that pass through it, and the ring main with two blowers that feeds them."""
    out = [hk.lathe([(BASE_R + .5, -.2), (BASE_R + .5, .12), (BASE_R, .14), (BASE_R, .6), (BASE_R, BASE, .06), (R - .1, BASE + .02)], 80, 'concrete', segments=1)]
    for k in range(28):
        a = 6 + k * 360 / 28
        m = hk.at(a, 0, .62) @ hk.turned(y=90)
        out.append(hk.lathe([(.17, BASE_R - .05), (.17, BASE_R + .36), (.13, BASE_R + .36), (.13, BASE_R + .1), (0, BASE_R + .1)] if k % 2 else [(.17, BASE_R - .05), (.17, BASE_R + 1.15)], 6, 'steel', m, nowear=True))
    a0, a1 = 35, 300   # clear of the legs and the stair's foot
    main = [tuple(hk.at(a0 + (a1 - a0) * k / 54, BASE_R + 1.15, .62).translation) for k in range(55)]
    out.append(hk.tube(main, .27, 8, 'painted', cap=True))
    for k in range(0, 55, 6): out.append(plate(-.12, .12, -.3, .3, 0, .4, 'concrete', hk.at(a0 + (a1 - a0) * k / 54, BASE_R + 1.15)))
    for deg in (150, 210):
        m = hk.at(deg, BASE_R + 2.3)
        out.append(block(-1.0, 1.0, -1.1, 1.1, -.2, .2, 'concrete', .03, None, m))
        out += drum((0, -.75, .95), (0, .35, .95), .62, 'steel', 14, .1)
        for o in out[-1:]: o.data.transform(m)
        out.append(hk.lathe([(.3, 0), (.3, .95)], 10, 'painted', m @ T((-.1, 0, .72)) @ hk.turned(y=-90), nowear=True))
        out.append(plate(-.3, .3, .4, 1.0, .2, 1.1, 'steel', m))
    return out


def side_stair():
    """The stair round the shell: treads on brackets, two landings, a rail outside, and the head at the eave."""
    r0, r1 = R + .35, R + 1.45
    steps, out = 60, []
    path = []   # (degrees, z): climbs, rests, climbs
    rests = {20, 40}
    a, z, da, dz = STAIR0, .15, SWEEP / 72, (EAVE + .34 - .15) / steps
    for k in range(steps + 1):
        path.append((a, z))
        if k in rests:
            for i in range(6): path.append((a + da * (i + 1), z))
            a += da * 6
        a += da; z += dz
    for i, (d, h) in enumerate(path[1:], 1):
        flat = abs(h - path[i - 1][1]) < 1e-6
        m = hk.at(d, 0, h)
        out.append(tread(.21 if flat else .15, r1 - r0, 'steel', m @ T(((r0 + r1) / 2, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')))
    line = lambda r, up: [tuple(hk.at(d, r, h + up).translation) for d, h in path[::3] + ([path[-1]] if (len(path) - 1) % 3 else [])]
    for r in (r0, r1): out.append(hk.sweep(line(r, -.1), [(-.03, -.17), (.03, -.17), (.03, .17), (-.03, .17)], 'steel', up=(0, 0, 1), nowear=True))
    out += rail(line(r1, 0), toe=False)
    for d, h in path[4::8]:   # brackets off the shell
        m = hk.at(d)
        out.append(beam(m @ Vector((R, 0, h - .3)), m @ Vector((r1, 0, h - .3)), .1, .14))
        out.append(beam(m @ Vector((R, 0, h - 1.3)), m @ Vector((r1 - .1, 0, h - .35)), .09))
    out.append(block(r0 - .2, r1 + .4, -1.2, .7, -.2, .16, 'concrete', .03, None, hk.at(STAIR0 - .8)))
    return out


def bridge():
    """Two trusses on braced legs, the pumps between them, their pipes gathered in a header that runs to the left leg and down."""
    out, y0, y1 = [], BRIDGE_Y - 1.7, BRIDGE_Y + 1.7
    low, high = DECK - .3, DECK + 1.9
    bays = 12
    xs = [-HALF + 2 * HALF * k / bays for k in range(bays + 1)]
    for y in (y0, y1):
        out.append(ibeam((-HALF - 1.6, y, low), (HALF + 1.6, y, low), .3, .4, .05, cap=True))
        out.append(beam((-HALF, y, high), (HALF, y, high), .24, cap=True))
        for i, x in enumerate(xs):
            out.append(beam((x, y, low), (x, y, high), .16))
            if i < bays: out.append(beam((x, y, low + .1) if i < bays / 2 else (xs[i + 1], y, low + .1), (xs[i + 1], y, high - .1) if i < bays / 2 else (x, y, high - .1), .11))
        out.append(bar([(-HALF, y, DECK + 1.05), (HALF, y, DECK + 1.05)], .035))
    for x in xs: out.append(beam((x, y0, low), (x, y1, low), .2, .3))
    out.append(plate(-HALF - 1.6, HALF + 1.6, y0 + .05, y1 - .05, DECK - .06, DECK, 'steel'))
    for s in (-1, 1): out += rail([(s * HALF, y0, DECK), (s * (HALF + 1.6), y0, DECK), (s * (HALF + 1.6), y1, DECK), (s * HALF, y1, DECK)])
    # legs: four posts each side, braced
    for s in (-1, 1):
        xa, xb = s * (HALF - .1), s * (HALF + 1.5)
        for x in (xa, xb):
            for y in (y0, y1):
                out.append(ibeam((x, y, .3), (x, y, low - .2), .36, .36, .05))
                out.append(block(x - .55, x + .55, y - .55, y + .55, -.4, .34, 'concrete', 0))
        lift = [.5, 5.8, 11.2, low - .3]
        for q in lift[1:-1]:
            for a, b in (((xa, y0), (xb, y0)), ((xa, y1), (xb, y1)), ((xa, y0), (xa, y1)), ((xb, y0), (xb, y1))): out.append(beam((*a, q), (*b, q), .18, .24))
        for a, b in zip(lift[:-1], lift[1:]):
            out += [beam((xb, y0, a), (xb, y1, b), .12), beam((xb, y1, a), (xb, y0, b), .12), beam((xa, y0, a), (xb, y0, b), .12), beam((xb, y1, a), (xa, y1, b), .12)]
    # pumps: a lagged column down to the roof, a cast head, a tall motor with its fins and cap
    y = BRIDGE_Y + .35
    for x in PUMPS:
        q = dome(math.hypot(x, y))
        m = T((x, y, 0))
        out.append(hk.lathe([(1.15, q - .5), (1.15, q + .3, .04), (.62, q + .42), (.62, DECK - .06)], 14, 'painted', m))
        out.append(hk.lathe([(1.0, DECK), (1.0, DECK + .16), (.55, DECK + .2), (.55, DECK + 1.2), (.85, DECK + 1.22), (.85, DECK + 1.36), (.5, DECK + 1.4)], 12, 'steel', m))
        out.append(hk.lathe([(.5, DECK + 1.36), (.72, DECK + 1.6), (.72, DECK + 3.5), (.8, DECK + 3.55), (.8, DECK + 3.8), (.62, DECK + 4.0), (0, DECK + 4.1)], 12, 'painted', m))
        for k in range(6):
            g = m @ Matrix.Rotation(math.tau * k / 6, 4, 'Z')
            out.append(plate(.7, .82, -.02, .02, DECK + 1.7, DECK + 3.4, 'painted', g))
        out.append(plate(-.3, .3, -1.0, -.68, DECK + 2.0, DECK + 2.7, 'painted', m))
        out += lagged([(x, y - .4, DECK + .75), (x, y0 - .75, DECK + .75), (x, y0 - .75, DECK - .55)], .22, sides=10, bands=False)
    # the header under the deck's front edge, then down the left leg and out to the front
    h, zz = y0 - .75, DECK - .95
    out += lagged([(PUMPS[-1] + .9, h, zz), (-17, h, zz), (-17, h, 7.6), (-17, -16.4, 7.6)], .35, ends=True)
    out += lagged([(-15.6, h - .1, zz - .85), (-15.6, h - .1, 7.6), (-15.6, -16.4, 7.6)], .35, ends=True)
    for x in xs[1:9]: out.append(beam((x, y0, low - .1), (x, y0 - 1.15, zz - .42), .12, .16))
    for z in (8.9, 12.4): out.append(ibeam((-HALF, h + .45, z), (-14.9, h + .45, z), .16, .24, .03)); out.append(beam((-HALF, y0, z), (-HALF, h + .45, z), .16, .24))
    # from the stair's head at the eave: a small landing on the roof, then a flight up to the deck
    x, back, z = 17.4, -4.2, EAVE + .7
    out.append(plate(x - .6, 20.7, back - .1, -1.7, z - .12, z, 'steel'))
    out += rail([(x - .55, -1.75, z), (x - .55, back, z)]) + rail([(x + .6, back, z), (19.6, back, z)]) + rail([(x - .55, -1.75, z), (19.4, -1.75, z)])
    for q in (x - .5, 19.2):
        for y in (back + .1, -1.9): out.append(beam((q, y, z - .1), (q, y, dome(min(R - .1, math.hypot(q, y))) - .1), .12))
    out += stair((x, back, z), (x, y1 - .05, DECK), 1.0)
    return out


def near():
    return finish('salt_tank', [*shell(), *roof(), *foundation(), *side_stair(), *bridge()], stains=heat())


def heat():
    """Browned steel round each pump's throat, runs down the dome to the eave, and on the shell below."""
    out = []
    for x in PUMPS:
        y = BRIDGE_Y + .35
        q = dome(math.hypot(x, y))
        d = Vector((x * .5, y, 0)).normalized()
        out.append(dict(at=(x - d.x * 2.2, y - d.y * 2.2, q + .6), dir=(d.x, d.y, -.28), width=1.7, length=9, strength=.95))
        e = d * R
        out.append(dict(at=(e.x, e.y, EAVE + .2), width=.8, length=5, strength=.55))
    return out


def far():
    y0, y1 = BRIDGE_Y - 1.7, BRIDGE_Y + 1.7
    low, high = DECK - .3, DECK + 1.9
    out = [hk.lathe([(R + .08, BASE), (R + .08, 5), (R + .08, 9), (R + .08, EAVE)], 40, 'painted'),
           hk.lathe([(R, EAVE), (R + .42, EAVE), (R + .42, EAVE + .34), (R - .3, dome(R - .3)), (14, dome(14)), (8, dome(8)), (2, dome(2) + .3), (0, dome(0) + 1.2)], 40, 'painted'),
           hk.lathe([(BASE_R + .3, 0), (BASE_R, .15), (BASE_R, BASE), (R - .1, BASE)], 40, 'concrete')]
    n = 8
    a = [hk.at(STAIR0 + SWEEP * k / n) for k in range(n + 1)]
    z = lambda k: .15 + (EAVE + .2) * k / n
    out.append(hk.sweep([tuple(m @ Vector((R + .9, 0, z(k) - .15))) for k, m in enumerate(a)], [(-.55, -.2), (.55, -.2), (.55, .2), (-.55, .2)], 'steel', up=(0, 0, 1), nowear=True))
    out.append(hk.sweep([tuple(m @ Vector((R + 1.45, 0, z(k) + 1.0))) for k, m in enumerate(a)], [(-.05, -.07), (.05, -.07), (.05, .07), (-.05, .07)], 'steel', up=(0, 0, 1), nowear=True))
    out.append(plate(-HALF - 1.6, HALF + 1.6, y0, y1, low - .2, DECK))
    for y in (y0, y1):
        out.append(beam((-HALF, y, high), (HALF, y, high), .24, cap=True))
        for k in range(12):
            x, w = -HALF + 2 * HALF * k / 12, 2 * HALF / 12
            out.append(beam((x, y, low), (x + w, y, high) if k < 6 else (x, y, high), .16))
    for s in (-1, 1):
        for x in (s * (HALF - .1), s * (HALF + 1.5)):
            for y in (y0, y1): out.append(beam((x, y, 0), (x, y, low), .34))
        x = s * (HALF + 1.5)
        for a, b in ((.5, 8.5), (8.5, low)): out += [beam((x, y0, a), (x, y1, b), .14), beam((x, y1, a), (x, y0, b), .14)]
    y = BRIDGE_Y + .35
    for x in PUMPS:
        out.append(hk.lathe([(.8, dome(math.hypot(x, y)) - .3), (.62, DECK)], 8, 'painted', T((x, y, 0)), nowear=True))
        out.append(hk.lathe([(.6, DECK), (.6, DECK + 1.3), (.78, DECK + 1.5), (.78, DECK + 3.8), (0, DECK + 4.1)], 8, 'painted', T((x, y, 0)), nowear=True))
    h, zz = y0 - .75, DECK - .95
    out += lagged([(PUMPS[-1] + .9, h, zz), (-17, h, zz), (-17, h, 7.6), (-17, -16.4, 7.6)], .35, sides=6, bands=False)
    out += lagged([(-15.6, h - .1, zz - .85), (-15.6, h - .1, 7.6), (-15.6, -16.4, 7.6)], .35, sides=6, bands=False)
    return finish('salt_tank_far', out, stains=heat())


if __name__ == '__main__':
    folder = hk.args()[0]
    hk.reset()
    export([near(), far()], folder + '/tank.glb')

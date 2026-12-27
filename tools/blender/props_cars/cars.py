# tools/blender/props_cars/cars.py: WHAT HAD WHEELS, as two files, each with one sheet of two pictures (_c, _n .dds; _wear.py says what is in them):
#   cars.glb   the saloon, what comes off it, and what a breaker makes of it (shell, shell_low, pressed)        haul.glb   the lorry, its box and its bed, the pickup, the caravan
#   node tools/hub-assets.cjs props_cars cars        (or: blender -b --factory-startup -P cars.py -- <out> <downloads> [--side 1024] [--eye <folder>: plain pictures and the scene, for looking] [--try: a rough bake]
#   [--shape: no pictures at all, seconds])
# In the file `sheet` wears the pictures and `glasspane` is the kit's dark glass. Nose to +z, wheels on 0, metres.
import os, sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _shell import *
import _wear, _saloon, _elders, _caravan

ARGS = hk.args(); OUT = ARGS[0]; opt = lambda k, d: ARGS[ARGS.index(k) + 1] if k in ARGS else d
SIDE, EYE, TRY, SHAPE = int(opt('--side', 2048)), opt('--eye', ''), '--try' in ARGS, '--shape' in ARGS
ONLY = opt('--only', '')   # cars or haul: one of the two files
T0 = time.time(); say = lambda s: print(f'CARS {time.time() - T0:6.1f} s  {s}', flush=True)


SHARE = dict(paint=1.3, cut=.6, inner=.30, dark=.25, iron=.45, cloth=.55, rubber=.7)

def share(ob):
    """Each island is as large on the sheet as it is seen on the car: the floor's underside gets little, the paint most."""
    me = ob.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); up = list(range(len(me.polygons)))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    seen = {}
    for f in me.polygons:
        for li in f.loop_indices:
            k = (me.loops[li].vertex_index, round(float(uv[li, 0]), 5), round(float(uv[li, 1]), 5)); o = seen.setdefault(k, f.index)
            if o != f.index: up[root(f.index)] = root(o)
    tot = {}
    for f in me.polygons: s = SHARE.get(me.materials[f.material_index].name, 1) * (.35 if f.normal.z < -.7 else 1); t = tot.setdefault(root(f.index), [0, 0]); t[0] += f.area * s; t[1] += f.area
    for f in me.polygons:
        a, b = tot[root(f.index)]
        for li in f.loop_indices: uv[li] *= a / b if b else 1
    me.uv_layers.active.data.foreach_set('uv', uv.ravel())


def unwrap(objects, margin):
    """All of them on one sheet, every piece at the same size."""
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=margin, area_weight=.4, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objects: share(o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=margin, rotate=True, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')


def shell(fine=.5):
    """What a breaker has left of the saloon: no glass, no lamps, no doors on it that would open. Its foot at 0."""
    ob = _saloon.shape(fine, bare=True)['saloon']; ob.name = ob.data.name = 'shell'; ob.data.transform(Matrix.Translation(B((0, -.29, 0)))); return ob


def crushed(ob, name, stand, seed):
    """The same shell, picture and all, with its roof down: stand, how much of the cabin still stands. Below nought the whole of it is pressed to a slab."""
    q = copy(ob, name); q.data.name = name; noise = hk.noise
    for v in q.data.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y; n = noise.noise_vector(Vector((x * 1.7 + seed, y * 1.7, z * 1.7))); m = noise.noise_vector(Vector((x * 5 + seed, y * 5, z * 5)))
        if stand >= 0:
            t = max(0, y - .68); y = min(y, .68) + t * stand + (n.z * .16 + m.z * .05) * min(1, t * 4); x += n.x * .20 * min(1, t * 3); z += n.y * .20 * min(1, t * 3)
        else: k = y / 1.215; y = .02 + k * .27 + n.z * .035 + m.z * .02; x = x * 1.04 + n.x * .16 * (.4 + k) + m.x * .03; z += n.y * .20 * (.3 + k) + m.y * .03
        v.co = (x, -z, max(0, y))
    return q


FAR = dict(saloon=700, saloon_bonnet=24, saloon_door=40, wheel=60, shell=170, shell_low=150, pressed=60, lorry=900, lorry_box=60, lorry_bed=60, truck_wheel=60, pickup=700, caravan=420, caravan_door=24)
COATS = {   # by node: what is pressed in, where it parts, and how the years dealt with it
    'saloon': dict(lines=_saloon.lines, press=_saloon.press, seed=7), 'saloon_bonnet': dict(lines=_saloon.lines, press=_saloon.press, seed=7), 'saloon_door': dict(lines=_saloon.lines, press=_saloon.press, seed=7), 'wheel': dict(seed=3, low=-.5, dents=0), 'truck_wheel': dict(seed=4, low=-.5, dents=0),
    'shell': dict(lines=lambda P, N: _saloon.lines(P + np.array((0, .29, 0), np.float32), N), press=lambda P, N: _saloon.press(P + np.array((0, .29, 0), np.float32), N), seed=23, rust=.55, low=0, dents=.007),
    'lorry': dict(lines=_elders.lines_of(_elders.LORRY), press=_elders.press_of(_elders.LORRY), seed=31, low=.62), 'lorry_box': dict(lines=_elders.box_lines, press=_elders.box_press, seed=37, low=1.0, rust=.28), 'lorry_bed': dict(seed=41, low=.5), 'pickup': dict(lines=_elders.lines_of(_elders.PICKUP), press=_elders.press_of(_elders.PICKUP), seed=43, low=.42),
    'caravan': dict(lines=_caravan.lines, press=_caravan.press, seed=53, low=.45, rust=.2, dents=.002), 'caravan_door': dict(press=lambda P, N: _caravan.press(P + np.array((1.06, 0, -.76), np.float32), N), seed=53, low=.45, rust=.2, dents=.002)}


def family(name, S, twins=()):
    """One file and its sheet. twins: shapes that wear another's piece of it."""
    for k, o in S.items(): hk.shade(o, 42); say(f'{k}: {hk.triangles(o)} triangles')
    worn = [o for k, o in S.items() if not k.endswith('_glass')]; path = os.path.join(OUT, name)
    if not SHAPE:
        unwrap(worn, 3 / SIDE); say('laid out'); sheet = normal = on = None
        for i, o in enumerate(worn): o.location = B((12 * i, 0, 0))   # not in one another's shade
        bpy.context.view_layer.update()
        for i, o in enumerate(worn):
            F = _wear.bake(o, SIDE, 12 if TRY else 48, 6 if TRY else 24); F['P'] = F['P'] - np.array((12 * i, 0, 0), np.float32); a, n = _wear.coat(F, **COATS[o.name]); say(f'{o.name} worn')
            if sheet is None: sheet, normal, on = a, n, F['on']
            else: q = F['on']; sheet[q], normal[q] = a[q], n[q]; on = on | q
        for o in worn: o.location = (0, 0, 0)
        if EYE: os.makedirs(EYE, exist_ok=True); _wear.keep(os.path.join(EYE, name), sheet, normal, on)
        if not TRY: _wear.write(path, sheet, normal, on); say('packed')
    all_ = list(S.values()) + [hk.shade(t, 42) for t in twins]
    for o in [*worn, *twins]:
        repaint(o, 'sheet')
        if not TRY: all_.append(hk.far_copy(o, FAR[o.name]))
    hk.export_glb(all_, path + '.glb'); say(f'{name} done')


def cars():
    hk.reset(); S = _saloon.shape(.8); S['wheel'] = _saloon.wheel(.7); S['shell'] = shell(); hk.shade(S['shell'], 42); say('the saloon is cut'); return S


def main():
    if ONLY in ('', 'cars'):
        S = cars(); family('cars', S, twins=Late(S['shell']))
    if ONLY in ('', 'haul'):
        hk.reset(); S = {**_elders.lorry(.8), **_elders.lorry_box(), **_elders.lorry_bed(), **_elders.pickup(.8), **_caravan.shape(.8)}; S['truck_wheel'] = _saloon.wheel(.75, .5, .25, .29); S['truck_wheel'].name = 'truck_wheel'; say('the lorry, the pickup and the caravan are cut'); family('haul', S)


class Late:
    """The crushed ones are bent from the shell when it has its place on the sheet, not before."""
    def __init__(self, ob): self.ob = ob; self.got = None
    def __iter__(self):
        if self.got is None: self.got = [crushed(self.ob, 'shell_low', .42, 3), crushed(self.ob, 'pressed', -1, 9)]
        return iter(self.got)


main()

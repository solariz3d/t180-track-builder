# tools/blender/props_cars/_make.py: WHAT HAD WHEELS, made whole: two files, each with one sheet of two pictures (_c, _n .dds; _wear.py says what is in them).
#   cars.glb   the saloon, what comes off it, and what a breaker makes of it (shell, shell_low, pressed, and the same three, and a door, once more with other rust and other blows: _b; two more doors, _c and _d, with their frames bent), the racer        haul.glb   the lorry, its box and its bed, the pickup, the caravan
#   node tools/hub-assets.cjs props_cars        (or, to look: blender -b --factory-startup -P cars.py -- <out> <downloads> [--side 1024] [--eye <folder>: plain pictures] [--try: a rough bake]
#   [--shape: the .glb alone, in seconds: the same shapes come to lie on the same spots of the sheet, so the pictures there are still go with it])
# In the files `sheet` wears the pictures and `glasspane` is the kit's dark glass. Nose to +z, wheels on 0, metres.
import os, sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _shell import *
import _wear, _saloon, _elders, _caravan, _racer, _dents

ARGS = hk.args(); OUT = ARGS[0]; opt = lambda k, d: ARGS[ARGS.index(k) + 1] if k in ARGS else d
SIDE, EYE, TRY, SHAPE = int(opt('--side', 2048)), opt('--eye', ''), '--try' in ARGS, '--shape' in ARGS
HOLD = opt('--hold', '')   # a folder: the baked sheet is put by there, to be packed by a run of its own
T0 = time.time(); say = lambda s: print(f'CARS {time.time() - T0:6.1f} s  {s}', flush=True)


SHARE = dict(paint=1.3, cut=.6, inner=.30, dark=.25, iron=.45, cloth=.55, rubber=.7)
OWN = dict(racer=.8, lorry_box=.55, lorry_bed=.6, caravan=1.15, shell=.8, shell_b=.8)   # by node: a plain wall is content with less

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
    for f in me.polygons: s = OWN.get(ob.name, 1) * SHARE.get(me.materials[f.material_index].name, 1) * (.35 if f.normal.z < -.7 else 1); t = tot.setdefault(root(f.index), [0, 0]); t[0] += f.area * s; t[1] += f.area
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


def shell(fine=.42):
    """What a breaker has left of the saloon: no glass, no lamps, no doors on it that would open. Its foot at 0."""
    ob = _saloon.shape(fine, bare=True)['saloon']; ob.name = ob.data.name = 'shell'; ob.data.transform(Matrix.Translation(B((0, -.29, 0)))); return ob


def thinned(ob, most):
    hk.modifier(ob, 'DECIMATE', ratio=min(1, most / hk.triangles(ob)), use_collapse_triangulate=True); return ob


def crushed(ob, name, stand, seed):
    """The same shell, picture and all, with its roof down: stand, how much of the cabin still stands. Below nought the whole of it is pressed to a slab."""
    q = copy(ob, name); q.data.name = name; noise = hk.noise; inside = _dents.lining(q)
    for v in q.data.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y; n = noise.noise_vector(Vector((x * 1.7 + seed, y * 1.7, z * 1.7))); m = noise.noise_vector(Vector((x * 5 + seed, y * 5, z * 5)))
        if stand >= 0:
            t = max(0, y - .68); y = min(y, .68) + t * stand + (n.z * .16 + m.z * .05) * min(1, t * 4); x += n.x * .20 * min(1, t * 3); z += n.y * .20 * min(1, t * 3)
        else: y = max(0, y - (_saloon.BODY['low'](max(-2.245, min(2.245, z))) - .29)); k = min(1, y / .60); f = noise.noise(Vector((x * .8 + seed, 0, z * 2.2))); z += .10 * f * k; x += .05 * abs(noise.noise(Vector((seed, y * 9, z * 1.3)))) * (1 if x > 0 else -1); y = .012 + .315 * (1 - (1 - k) ** 1.7) + n.z * .045 * k + m.z * .020; x = x * 1.04 + n.x * .16 * (.4 + k) + m.x * .03; z += n.y * .20 * (.3 + k) + m.y * .03
        if inside[v.index] and stand >= 0: y -= .035 * min(1, max(0, y - .60) * 6)
        v.co = (x, -z, max(0, y))
    return thinned(q, 1350) if stand < 0 else q


FAR = dict(racer=750, saloon_door_c=90, saloon_door_d=90, saloon=1500, saloon_bonnet=60, saloon_door=110, saloon_door_b=110, saloon_glass=90, wheel=130, shell=600, shell_low=600, shell_b=600, shell_b_low=600, pressed=340, pressed_b=340, lorry=1500, lorry_glass=60, lorry_box=160, lorry_bed=160, truck_wheel=130, pickup=1500, pickup_glass=60, caravan=900, caravan_door=60)   # what is drawn from some 14 m on
COATS = {   # by node: what is pressed in, where it parts, and how the years dealt with it
    'saloon': dict(lines=_saloon.lines, press=_saloon.press, seed=7), 'saloon_bonnet': dict(lines=_saloon.lines, press=_saloon.press, seed=7), 'saloon_door': dict(lines=_saloon.lines, press=_saloon.press, seed=7), 'wheel': dict(seed=3, low=-.5, dents=0), 'truck_wheel': dict(seed=4, low=-.5, dents=0),
    'shell': dict(lines=lambda P, N: _saloon.lines(P + np.array((0, .29, 0), np.float32), N), press=lambda P, N: _saloon.press(P + np.array((0, .29, 0), np.float32), N), seed=23, rust=.40, low=.02, dents=.007),
    'lorry': dict(lines=_elders.lines_of(_elders.LORRY), press=_elders.press_of(_elders.LORRY), seed=31, low=.62), 'lorry_box': dict(lines=_elders.box_lines, press=_elders.box_press, seed=37, low=1.0, rust=.28), 'lorry_bed': dict(seed=41, low=.5), 'pickup': dict(lines=_elders.lines_of(_elders.PICKUP), press=_elders.press_of(_elders.PICKUP), seed=43, low=.42),
    'caravan': dict(lines=_caravan.lines, press=_caravan.press, seed=53, low=.45, rust=.2, dents=.002), 'caravan_door': dict(press=lambda P, N: _caravan.press(P + np.array((1.06, 0, -.76), np.float32), N), seed=53, low=.45, rust=.2, dents=.002)}


COATS['saloon_door_b'] = {**COATS['saloon_door'], 'seed': 131, 'rust': .52, 'burnt': 1.6}
COATS['shell_b'] = {**COATS['shell'], 'seed': 71, 'rust': .50, 'burnt': 1.5}
COATS['racer'] = dict(lines=_racer.lines, press=_racer.press, seed=61, low=-.2, rust=.36, dents=.003)
# by node: what hit it, how near together its points must lie for that, and what else bent. The parts of the saloon share its blows, so they still fit
BLOWS = {**{k: (_dents.SALOON, .15 if k == 'saloon' else .30, None) for k in ('saloon', 'saloon_door', 'saloon_door_b')}, 'saloon_bonnet': (_dents.SALOON, .15, _dents.sprung), 'shell': (_dents.WRECK, .30, None), 'shell_b': (_dents.WRECK_B, .30, None), 'racer': (_dents.RACER, .15, None)}
for _k in ('saloon', 'saloon_bonnet', 'saloon_door'): COATS[_k].update(rust=.42, low=.36)
for _k, (_b, _, _m) in BLOWS.items(): COATS[_k] = {**COATS[_k], 'folds': lambda P, b=_b: _dents.creased(P, b)}


def family(name, S, twins=()):
    """One file and its sheet. twins: shapes that wear another's piece of it."""
    for k, o in S.items():
        if k in BLOWS: _dents.thicken(o, *BLOWS[k][:2], everywhere=k in ('saloon_bonnet', 'saloon_door', 'saloon_door_b'))
        hk.shade(o, 42); say(f'{k}: {hk.triangles(o)} triangles')
    worn = [o for k, o in S.items() if not k.endswith('_glass')]; path = os.path.join(OUT, name)
    unwrap(worn, 3 / SIDE); say('laid out')
    if not SHAPE:
        sheet = normal = on = None
        for i, o in enumerate(worn): o.location = B((12 * i, 0, 0))   # not in one another's shade
        bpy.context.view_layer.update()
        one = hk.join('all', [copy(o) for o in worn]); G = _wear.bake(one, SIDE, 12 if TRY else 32, 6 if TRY else 16); bpy.data.objects.remove(one); whose = np.where(G['on'], np.round(G['P'][..., 0] / 12), -1); say('baked')   # one bake for all; whose a dot is, its place says
        for i, o in enumerate(worn):
            F = {**G, 'on': whose == i, 'P': G['P'] - np.array((12 * i, 0, 0), np.float32)}; a, n = _wear.coat(F, **COATS[o.name]); say(f'{o.name} worn')
            if sheet is None: sheet, normal, on = a, n, F['on']
            else: q = F['on']; sheet[q], normal[q] = a[q], n[q]; on = on | q
        for o in worn: o.location = (0, 0, 0)
        if EYE: os.makedirs(EYE, exist_ok=True); _wear.keep(os.path.join(EYE, name), sheet, normal, on)
        if HOLD: np.savez(os.path.join(HOLD, name + '.npz'), sheet=sheet, normal=normal, on=on); say('put by, not packed')
        elif not TRY: _wear.write(path, sheet, normal, on); say('packed')
    for k, o in S.items():
        if k == 'saloon_glass': _dents.bend(o, _dents.SALOON)
        if k in BLOWS: _dents.bend(o, BLOWS[k][0], BLOWS[k][2]); hk.shade(o, 33)
    all_ = list(S.values()) + [hk.shade(t, 33) for t in twins]
    for o in [*worn, *twins]:
        repaint(o, 'sheet')
        if not TRY: all_.append(hk.far_copy(o, FAR[o.name]))
    for k, o in S.items():
        if k.endswith('_glass') and not TRY: all_.append(hk.far_copy(o, FAR[k], thin=0))
    hk.export_glb(all_, path + '.glb'); say(f'{name} done')


class Late:
    """The crushed ones are bent from the shell when it has its place on the sheet, not before."""
    def __init__(self, a, b, doors): self.a, self.b, self.doors, self.got = a, b, doors, None
    def __iter__(self):
        if self.got is None:
            self.got = [crushed(self.a, 'shell_low', .42, 3), crushed(self.b, 'shell_b_low', .48, 17), crushed(self.a, 'pressed', -1, 9), crushed(self.b, 'pressed_b', -1, 27)]
            for d, n, how in zip(self.doors, 'cd', ('in', 'down')): q = copy(d, 'saloon_door_' + n); q.data.name = q.name; self.got.append(_dents.bend(q, [], _dents.leaf(how)))
        return iter(self.got)


def main(which):
    if which == 'cars':
        hk.reset(); S = _saloon.shape(.8); S['wheel'] = _saloon.wheel(.7); S['shell'] = shell(); S['shell_b'] = copy(S['shell'], 'shell_b'); S['shell_b'].data.name = 'shell_b'; S['saloon_door_b'] = copy(S['saloon_door'], 'saloon_door_b'); S['saloon_door_b'].data.name = 'saloon_door_b'; S.update(_racer.racer()); say('the saloon is cut'); family('cars', S, twins=Late(S['shell'], S['shell_b'], (S['saloon_door'], S['saloon_door_b'])))
    else:
        hk.reset(); S = {**_elders.lorry(.8), **_elders.lorry_box(), **_elders.lorry_bed(), **_elders.pickup(.8), **_caravan.shape(.8)}; S['truck_wheel'] = _saloon.wheel(.75, .5, .25, .29); S['truck_wheel'].name = 'truck_wheel'; say('the lorry, the pickup and the caravan are cut'); family('haul', S)

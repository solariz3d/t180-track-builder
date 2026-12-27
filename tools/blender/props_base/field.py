# tools/blender/props_base/field.py: WHAT STANDS ON THE HIDDEN AIRFIELD'S CONCRETE, on one sheet of pictures: the lorry, the tug, the fuel trailer, the stores, and the works' pickup, which the solar tower has.
# app/home/world/areas/base/field.js and app/home/world/areas/leavings.js stand them.
#   node tools/hub-assets.cjs props_base        writes field.glb, field_c.dds, field_n.dds        (HUB_LOOK=<folder>: the sheet as .png too, for the eye; HUB_QUICK=1: half size)
# The shapes are tools/blender/base/yard.py's own, the pickup tools/blender/nuclear/site.py's, cut there; here they get what a formula cannot give: rust that starts at a seam, sand where it settles, soot, oil, cloth that has bleached on top.
# What a maker would have painted is grey on the sheet and takes the copy's paint; everything else has its own colour. Panes stay `glasspane`.
import importlib.util, math, os, sys, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), os.path.join(HERE, '..', 'base')]
sys.dont_write_bytecode = True
import bmesh, bpy
import hubkit as hk
import yard
from hubkit import Look
from mathutils import Matrix
_s = importlib.util.spec_from_file_location('plant_site', os.path.join(HERE, '..', 'nuclear', 'site.py')); plant = importlib.util.module_from_spec(_s); _s.loader.exec_module(plant)   # (by its path: python has a `site` of its own)

out = hk.args()[0]; hk.reset(); K = 2 if os.environ.get('HUB_QUICK') else 1; sheet = hk.Sheet(2048 // K, 12 if K == 2 else 32); nodes, failed = [], []
RUST = ((.062, .024, .012), (.215, .080, .030)); SAND = (.34, .215, .135)


def plate(name, rust=.3, base=None, rough=.6, sand=.6, foot=1.1, oil=0.0, bare=0.0):
    """Sheet metal that is used and stands outside: chalky above, chipped along its edges, a little rust out of corners and seams with a run under it, sand low down and on every ledge. base None: painted."""
    k = Look(name); z = k.xyz()[2]; big, mid, fine = k.noise(1.1, 6), k.noise(7, 6), k.noise(80, 4); op, near, ed = k.open(.45), k.open(.08), k.edge(.010)
    up = k.step(.35, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); runs = k.mul(k.step(.52, .76, k.noise(1, 4, k.at((13, 13, .6)))), k.less(up))
    much = k.add(k.mul(big, .34), k.mul(mid, .42), k.mul(ed, .24), k.mul(k.less(near), .34), k.mul(runs, .10), k.mul(k.step(foot, 0, z), .06)); line = .66 - .16 * rust
    red = k.step(line, line + .03, much); halo = k.step(line - .07, line, much); chip = k.mul(ed, k.step(.50, .62, k.add(k.mul(mid, .6), k.mul(fine, .4))))
    r = k.mix(RUST[0], RUST[1], k.step(.32, .7, k.add(k.mul(mid, .5), k.mul(fine, .5))))
    if base is None: c = k.grey(k.mul(k.add(.39, k.mul(mid, .10), k.mul(big, .10), k.mul(up, .12)), k.less(k.mul(runs, .22))))
    else: c = k.mix(tuple(v * .7 for v in base), tuple(min(1, v * 1.25) for v in base), k.add(k.mul(mid, .6), k.mul(big, .4)))
    c = k.mix(c, (.20, .15, .11), k.mul(k.step(.55, .80, k.noise(1, 5, k.at((9, 9, .35)))), k.less(up), k.step(.35, .7, big), .55 if base else .25)); c = k.mix(c, (.16, .085, .05), k.mul(halo, .55)); c = k.mix(c, (.10, .085, .075), k.mul(chip, .75)); c = k.mix(c, r, red)
    if oil: c = k.mix(c, (.012, .010, .008), k.mul(k.step(.95, .45, k.add(near, k.mul(k.add(mid, -.5), .8))), oil))
    dust = k.mul(k.add(k.mul(k.step(foot, .1, z), .80), k.mul(up, .50), k.mul(k.less(op), .12)), k.step(.28, .62, k.add(k.mul(big, .6), k.mul(mid, .4))), sand); c = k.mix(c, SAND, dust)
    return k.out(k.shade(c, k.add(.20, k.mul(op, .35), k.mul(near, .45))), k.add(rough, k.mul(red, .88 - rough), k.mul(dust, .2)), k.mul(k.less(red), k.less(k.mul(halo, .4)), k.less(dust), k.less(chip)) if base is None else 0.0,
        k.add(k.mul(red, k.add(-.0005, k.mul(fine, .0012))), k.mul(k.noise(2.4, 2), .010)), .009, k.mul(k.less(red), k.less(dust), bare) if bare else 0.0).name


def cloth(name, base=(.155, .145, .082)):
    """Proofed canvas: its weave, its creases, bleached where it lies to the sun, dark where water stood and along the hem, sand in its folds."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.9, 5), k.noise(5, 6), k.noise(60, 3); op = k.open(.35)
    up = k.step(.1, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); fold = k.noise(1, 5, k.at((3.2, 2.2, 8)), .6)
    weave = k.mul(k.add(k.do('SINE', k.mul(k.add(x, y), 900)), k.do('SINE', k.mul(z, 900))), .25); pool = k.mul(k.step(.57, .60, big), k.step(.68, .62, big))
    c = k.mix(tuple(v * .62 for v in base), tuple(v * 1.35 for v in base), k.step(.25, .75, k.add(k.mul(big, .45), k.mul(mid, .35), k.mul(fold, .2)))); c = k.mix(c, (.40, .36, .245), k.mul(up, .50))
    c = k.mix(c, tuple(v * .45 for v in base), k.mul(pool, .55)); c = k.mix(c, SAND, k.mul(k.less(op), k.step(.35, .7, mid), .55)); c = k.shade(c, k.add(.94, k.mul(weave, .12)))
    return k.out(k.shade(c, k.add(.28, k.mul(op, .72))), .93, 0.0, k.add(k.mul(fold, .030), k.mul(mid, .006), k.mul(weave, .0003)), .006).name


def rubber(name):
    k = Look(name); z = k.xyz()[2]; mid, fine = k.noise(6, 5), k.noise(70, 3); op, near = k.open(.25), k.open(.03); c = k.mix((.016, .015, .014), (.040, .037, .034), mid)
    c = k.mix(c, SAND, k.mul(k.step(.40, .72, k.add(k.mul(mid, .55), k.mul(k.less(near), .55))), .62)); return k.out(k.shade(c, k.add(.3, k.mul(op, .7))), .88, 0.0, k.mul(fine, .0006), .010).name


def wood(name):
    k = Look(name); p = k.part(); g = k.noise(1, 6, k.at((42, 3, 42), p)); big = k.noise(2, 4, k.at((1, 1, 1), p)); op = k.open(.12); c = k.mix((.17, .105, .058), (.42, .30, .185), k.step(.25, .75, k.add(k.mul(g, .6), k.mul(big, .25), k.mul(p, .15)))); c = k.mix(c, (.33, .30, .26), k.mul(big, .45))
    return k.out(k.shade(c, k.add(.25, k.mul(op, .75))), .85, 0.0, k.mul(g, .0014), .004).name


def lens(name, colour):
    k = Look(name); u = k.noise(30, 2); return k.out(k.mix(tuple(v * .75 for v in colour), colour, u), .22, 0.0, k.mul(k.do('SINE', k.mul(k.xyz()[0], 420)), .0004), .004).name


WEARS = dict(painted=plate('coat', .34), steel=plate('chassis', .55, (.050, .046, .042), .7, 1.0, 1.0, oil=.55), white=plate('tankwhite', .30, (.56, .54, .49), .5, .55, 1.4), rust=plate('gone', 1.9, (.10, .05, .03), .85),
    canvas=cloth('canvas_'), rubber=rubber('tyre_'), timber=wood('wood_'), lamp=lens('lamp_', (.62, .60, .54)), redlamp=lens('red_', (.34, .022, .012)))


def without(ob, glass):   # the panes apart from the rest: they are no part of the sheet
    names = [m.name for m in ob.data.materials]; bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if (names[f.material_index] == 'glass') != glass], context='FACES'); bm.to_mesh(ob.data); bm.free(); return ob


# the plant's names for its stuffs, in this sheet's: its white is what is painted here
TRUCK = dict(white='painted', tyre='rubber', dark='rubber', sheet='steel', copper='steel', reflector='lamp', yellow='lamp', valvered='redlamp', seat='canvas', cabglass='glass')


def pickup():
    parts = plant.pickup()
    for o in parts:
        o.data.transform(Matrix.Rotation(math.radians(-90), 4, 'Z'))   # its nose from +x to the front
        for i, m in enumerate(o.data.materials): o.data.materials[i] = hk.material(TRUCK.get(m.name, m.name))
    return parts, None, None


def made(name, make, at, px, light):
    yard.FAR = False; parts = make()[0]; ob = hk.join(name, parts); yard.shade(ob); has = any(ob.data.materials[f.material_index].name == 'glass' for f in ob.data.polygons); pane = None
    if has: pane = ob.copy(); pane.data = ob.data.copy(); bpy.context.scene.collection.objects.link(pane); without(pane, True); without(ob, False); pane.name = name + '_pane'
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.scene.objects: o.select_set(o is ob)
    bpy.ops.object.material_slot_remove_unused()
    for i, m in enumerate(ob.data.materials): ob.data.materials[i] = bpy.data.materials[WEARS[m.name]]
    sheet.bake(ob, tuple(v // K for v in at), px // K, near=(pane,) if pane else ())
    for o, mat in ((ob, 'sheet'), (pane, 'glasspane')):
        if o: o.data.materials.clear(); o.data.materials.append(hk.material(mat)); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
    far = hk.far_copy(ob, light)
    if pane: q = pane.copy(); q.data = pane.data.copy(); bpy.context.scene.collection.objects.link(q); ob = hk.join(name, [ob, pane]); far = hk.join(name + '_far', [far, q])
    for o, n in ((ob, name), (far, name + '_far')): o.name = o.data.name = n; nodes.append(o); o.hide_render = True
    print('MADE', name, hk.triangles(ob), hk.triangles(far), flush=True)


for job in (('lorry', yard.truck, (0, 0), 1280, 900), ('trailer', yard.bowser, (1280, 0), 768, 700), ('tug', yard.tug, (1280, 768), 768, 600), ('stores', yard.stores, (0, 1280), 768, 500), ('pickup', pickup, (768, 1280), 512, 900)):
    try: made(*job)
    except Exception: failed.append(f'{job[0]}: {traceback.format_exc(limit=-3)}')
if failed: sys.exit('not made: ' + '\n'.join(failed))
sheet.write(os.path.join(out, 'field'), os.environ.get('HUB_LOOK')); hk.export_glb(nodes, os.path.join(out, 'field.glb'))

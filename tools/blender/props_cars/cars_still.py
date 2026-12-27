# tools/blender/props_cars/cars_still.py: A LOOK AT THE FILE ITSELF, near and quick: the shapes of cars.glb wearing the plain pictures, in a desert noon, on sand. For the eye, never shipped.
#   blender -b --factory-startup -P cars_still.py -- <folder with cars.glb> <eye folder (cars_c.png ...)> <out.png> [--paint r,g,b] [--view front|back|side|near] [--clay] [--size 1280x720]
import math, os, sys
sys.dont_write_bytecode = True
import bpy
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; src, eye, out = A[:3]; opt = lambda k, d: A[A.index(k) + 1] if k in A else d
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; FILE = opt('--file', 'cars'); bpy.ops.import_scene.gltf(filepath=os.path.join(src, FILE + '.glb')); D = bpy.data.objects
paint = [float(v) for v in opt('--paint', '.24,.44,.54').split(',')]


def sheet(m):
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new; out_, b = N('ShaderNodeOutputMaterial'), N('ShaderNodeBsdfPrincipled'); L(b.outputs[0], out_.inputs[0])
    if '--silver' in A and not os.path.exists(os.path.join(eye, FILE + '_n.png')): b.inputs['Base Color'].default_value = (.62, .63, .65, 1); b.inputs['Roughness'].default_value = .28; b.inputs['Metallic'].default_value = .9; return
    if '--clay' in A: b.inputs['Base Color'].default_value = (.5, .5, .5, 1); b.inputs['Roughness'].default_value = .6; return
    def pic(k, srgb):
        i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(eye, f'{FILE}_{k}.png')); i.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return i
    if '--silver' in A: b.inputs['Base Color'].default_value = (.62, .63, .65, 1); b.inputs['Roughness'].default_value = .28; b.inputs['Metallic'].default_value = .9; i = pic('n', 0); nm = N('ShaderNodeNormalMap'); L(i.outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal']); return
    c, n, m_, r = pic('c', 1), pic('n', 0), pic('m', 0), pic('r', 0); s = N('ShaderNodeSeparateColor'); L(m_.outputs[0], s.inputs[0])
    tint = N('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.inputs[6].default_value = (1, 1, 1, 1); tint.inputs[7].default_value = (*[v / .5 for v in paint], 1); L(s.outputs[0], tint.inputs[0])
    mul = N('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; L(c.outputs[0], mul.inputs[6]); L(tint.outputs[2], mul.inputs[7]); L(mul.outputs[2], b.inputs['Base Color'])
    nm = N('ShaderNodeNormalMap'); L(n.outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal']); L(r.outputs[0], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic'])


for m in bpy.data.materials:
    if m.name.startswith('sheet'): sheet(m)
    if m.name.startswith('glasspane'):
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (.12, .13, .12, 1); b.inputs['Roughness'].default_value = .12; b.inputs['Alpha'].default_value = .45
SETS = {   # what stands in the picture: node, x, y, z, turned by (degrees)
 'saloon': [(n, 0, 0, 0, 0) for n in ('saloon', 'saloon_bonnet', 'saloon_door', 'saloon_glass')] + [('wheel', k * .75, .335, z, 0 if k > 0 else 180) for k in (-1, 1) for z in (-1.36, 1.40)],
 'racer': [('racer', 0, 0, 0, 0)] + [('wheel', k * x, .36, z, 0 if k > 0 else 180) for k in (-1, 1) for z, x in ((-1.05, .72), (1.30, .70))],
 'shells': [('shell', -2.4, 0, 0, 0), ('shell_b', 0, 0, 0, 0), ('shell_low', 2.4, 0, 0, 0), ('shell_b_low', 4.8, 0, 0, 0), ('pressed', -5, 0, 0, 0), ('pressed_b', -5, .34, 0, 0)] + [('saloon_door' + s, -3.6 + 1.9 * i, -.4, 3.4, 90) for i, s in enumerate(('', '_b', '_c', '_d'))],
 'yard': [('shell', 0, 0, 0, 0), ('shell_low', 0, 1.19, .1, 2), ('shell', .05, 2.13, -.1, -3), ('shell_low', -2.3, 0, 0, 180), ('shell_low', -2.25, .94, .1, 178), ('shell', -2.3, 1.88, 0, 181)] + [('pressed', 2.6, .30 * i, .1 * (i % 2), 4 * (i % 3) - 4) for i in range(6)] + [('saloon_door', 3.4, -.4, 2.6, 60)],
 'lorry': [('lorry', 0, 0, 0, 0), ('lorry_glass', 0, 0, 0, 0), ('lorry_box', 0, 0, 0, 0)] + [('truck_wheel', k * x, .5, z, 0 if k > 0 else 180) for k in (-1, 1) for x, z in ((.95, 3.75), (.72, -2.7), (1.03, -2.7), (.72, -3.75), (1.03, -3.75))],
 'bed': [('lorry', 0, 0, 0, 0), ('lorry_glass', 0, 0, 0, 0), ('lorry_bed', 0, 0, 0, 0)] + [('truck_wheel', k * x, .5, z, 0 if k > 0 else 180) for k in (-1, 1) for x, z in ((.95, 3.75), (.72, -2.7), (1.03, -2.7), (.72, -3.75), (1.03, -3.75))],
 'pickup': [('pickup', 0, 0, 0, 0), ('pickup_glass', 0, 0, 0, 0)], 'caravan': [('truck_wheel', k * .93, .33, -1.40, 0 if k > 0 else 180) for k in (-1, 1)] + [('caravan', 0, 0, 0, 0), ('caravan_door', 1.06, 0, -.76, 25)]}
show = SETS[opt('--set', 'saloon')]; own = list(D)
for n, x, y, z, turn in show:
    w = D[n].copy(); w.scale = (.66,) * 3 if n == 'truck_wheel' and show[0][0] == 'truck_wheel' else (1, 1, 1); w.location = (x, -z, y); w.rotation_mode = 'XYZ'; w.rotation_euler = (0, 0, math.radians(turn)); S.collection.objects.link(w)
for o in own: o.hide_render = True
wheel = None
if wheel:
    for k in (-1, 1):
        for z in (-1.36, 1.40):
            w = wheel.copy(); w.location = (k * .75, -z, .335); w.rotation_mode = 'XYZ'; w.rotation_euler = (.7 * z, 0, 0 if k > 0 else math.pi); S.collection.objects.link(w)
    wheel.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=200); g = bpy.context.object; gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.55, .33, .19, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; g.data.materials.append(gm)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.2; sun.data.angle = .009; sun.data.color = (1, .94, .85); sun.rotation_euler = (math.radians(42), 0, math.radians(35)); S.collection.objects.link(sun)
S.world = bpy.data.worlds.new('sky'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.36, .52, .80, 1); S.world.node_tree.nodes['Background'].inputs[1].default_value = .9
at, to, lens = {'front': ((3.6, -5.4, 1.65), (0, -.1, .62), 42), 'back': ((-3.6, 5.6, 1.7), (0, .1, .62), 42), 'side': ((7.6, 0, 1.35), (0, 0, .68), 50), 'near': ((1.9, -2.9, 1.5), (.35, -1.2, .75), 35), 'all': ((5.2, -10.5, 5.2), (.2, -.5, .3), 38), 'back2': ((-3.4, -4.6, 1.5), (0, -.3, .6), 42), 'top': ((2.0, -4.2, 4.6), (0, -.2, .6), 45), 'far': ((6.6, -8.6, 2.3), (0, -.2, 1.3), 40), 'farback': ((-6.8, 8.8, 2.6), (0, .4, 1.4), 40), 'stack': ((7.2, -7.2, 2.6), (.4, 0, 1.4), 45), 'door': ((6.4, -2.6, 1.7), (0, .0, 1.35), 40)}[opt('--view', 'front')]
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.location = at; cam.data.lens = lens; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(cam); S.camera = cam
w, h = (int(v) for v in opt('--size', '1280x720').split('x')); S.render.resolution_x, S.render.resolution_y = w, h; S.render.engine = 'CYCLES'; S.cycles.samples = 64; S.cycles.use_denoising = True
P = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try: P.compute_device_type = kind; P.get_devices(); break
    except TypeError: continue
for d in P.devices: d.use = d.type != 'CPU'
S.cycles.device = 'GPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = -.2; S.render.filepath = out; bpy.ops.render.render(write_still=True)

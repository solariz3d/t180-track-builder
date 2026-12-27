# tools/blender/props_stop/stop_still.py: A LOOK AT A FAMILY'S FILE ITSELF, in a desert noon on pale tar, without the hub. For the eye, never shipped.
#   blender -b --factory-startup -P stop_still.py -- <folder with the .glb and its _c, _n .png (HUB_LOOK)> <name> <out.png> --stand "node,x,y,z,turn[,r,g,b[,sx,sy,sz]];..." --cam x,y,z --to x,y,z [--lens 40] [--size 1280x720] [--clay]
#   x, y, z the world's (y up); turn in degrees; r,g,b the row's paint, linear
import math, os, sys
sys.dont_write_bytecode = True
import bpy
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; src, name, out = A[:3]; opt = lambda k, d: A[A.index(k) + 1] if k in A else d; num = lambda s: [float(v) for v in s.split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=os.path.join(src, name + '.glb')); own = {o.name: o for o in bpy.data.objects}


def look(paint):
    m = bpy.data.materials.new('p'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes.new, t.links.new; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .5
    if '--clay' in A: b.inputs['Base Color'].default_value = (.5, .5, .5, 1); return m
    c, n = N('ShaderNodeTexImage'), N('ShaderNodeTexImage')
    for i, k, s in ((c, 'c', 'sRGB'), (n, 'n', 'Non-Color')): i.image = bpy.data.images.load(os.path.join(src, f'{name}_{k}.png'), check_existing=True); i.image.colorspace_settings.name = s
    s = N('ShaderNodeSeparateColor'); L(n.outputs[0], s.inputs[0]); tint, mul = N('ShaderNodeMix'), N('ShaderNodeMix'); tint.data_type = mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
    tint.inputs[6].default_value = (1, 1, 1, 1); tint.inputs[7].default_value = (*[v * 2 for v in paint], 1); L(s.outputs[2], tint.inputs[0]); L(c.outputs[0], mul.inputs[6]); L(tint.outputs[2], mul.inputs[7]); L(mul.outputs[2], b.inputs['Base Color'])
    j = N('ShaderNodeCombineColor'); L(s.outputs[0], j.inputs[0]); L(s.outputs[1], j.inputs[1]); j.inputs[2].default_value = 1; nm = N('ShaderNodeNormalMap'); L(j.outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal']); return m


for row in opt('--stand', '').split(';'):
    n, *v = row.split(','); v = [float(q) for q in v]; x, y, z, turn = v[:4]; rgb = v[4:7] or [.5] * 3; size = v[7:10] or [1] * 3; o = own[n.strip()].copy(); o.data = o.data.copy(); o.data.materials.clear(); o.data.materials.append(look(rgb))
    o.scale = (size[0], size[2], size[1]); o.location = (x, -z, y); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(turn)); S.collection.objects.link(o)
for o in own.values(): o.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=300); g = bpy.context.object; gm = bpy.data.materials.new('ground'); gm.use_nodes = True; q = gm.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (*num(opt('--ground', '.30,.24,.19')), 1); q.inputs['Roughness'].default_value = 1; g.data.materials.append(gm)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.2; sun.data.angle = .009; sun.data.color = (1, .94, .85); sun.rotation_euler = (math.radians(42), 0, math.radians(35)); S.collection.objects.link(sun)
S.world = bpy.data.worlds.new('sky'); S.world.use_nodes = True; b = S.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.36, .52, .80, 1); b.inputs[1].default_value = .9
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cx, cy, cz = num(opt('--cam', '3,1.7,5')); tx, ty, tz = num(opt('--to', '0,1,0')); cam.location = (cx, -cz, cy); cam.data.lens = float(opt('--lens', 40)); cam.rotation_euler = (Vector((tx, -tz, ty)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(cam); S.camera = cam
S.render.resolution_x, S.render.resolution_y = (int(v) for v in opt('--size', '1280x720').split('x')); S.render.engine = 'CYCLES'; S.cycles.samples = 48; S.cycles.use_denoising = True; p = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try: p.compute_device_type = kind; p.get_devices(); break
    except TypeError: continue
for d in p.devices: d.use = d.type != 'CPU'
S.cycles.device = 'GPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = -.2; S.render.filepath = out; bpy.ops.render.render(write_still=True)

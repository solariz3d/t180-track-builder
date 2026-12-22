# tools/blender/kit/tank_still.py: THE REFERENCE STILL. Loads the written tank.glb back, stands it on red sand under a physical sky, and renders with Cycles.
#   blender -b --factory-startup -P tools/blender/kit/tank_still.py -- <tank.glb> <textures folder> <output folder> [noon|low|all] [ground|car|air|all] [samples] [scale %]
# The textures folder holds CC0 surfaces from Poly Haven, one folder a name with Diffuse.jpg, Rough.jpg, nor_gl.jpg, Displacement.jpg:
#   wood_textured_concrete, worn_plaster_wall, red_sand, gravelly_sand, rust_coarse_01
# The materials below are what the loader's shader is judged against: scanned surfaces in the file's own UV metres, dirt from the COLOR_0 masks and from height.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
import bpy
import numpy as np
from mathutils import Vector, noise

CAMS = {'ground': ((11, 1.6, -8), (0, 2.9, 0)), 'car': ((-17, 1.1, -13), (0, 2.6, 0)), 'air': ((15, 15, 13), (0, 2.2, 0))}
SUNS = {'noon': (0, .3675, -.93), 'low': (.6488, .1775, -.74)}
EXPOSURE = {'noon': -4.15, 'low': -3.7}
SIZES = {'wood_textured_concrete': 1.8, 'worn_plaster_wall': 1.8, 'red_sand': 2.0, 'gravelly_sand': 2.0, 'rust_coarse_01': 1.0}   # metres a repeat
Z_UP = lambda p: Vector((p[0], -p[2], p[1]))


class Graph:
    """A material's nodes, written as calls. Sockets go in and come out; numbers and colours too."""
    def __init__(self, mat, folder):
        mat.use_nodes = True
        self.t, self.dir = mat.node_tree, folder
        self.t.nodes.clear()

    def node(self, kind, props=None, out=0, **ins):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in ins.items():
            s = n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k.replace('_', ' ')]
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            elif hasattr(s.default_value, '__len__') and not hasattr(v, '__len__'): s.default_value = [v] * len(s.default_value)
            else: s.default_value = (*v, 1) if hasattr(v, '__len__') and len(v) == 3 and len(s.default_value) == 4 else v
        return n.outputs[out]

    def math(self, op, a, b=0.0, clamp=False): return self.node('Math', dict(operation=op, use_clamp=clamp), i0=a, i1=b)
    def mul(self, a, b): return self.math('MULTIPLY', a, b)
    def add(self, a, b): return self.math('ADD', a, b)
    def ramp(self, x, lo, hi, a=0.0, b=1.0):
        return self.node('MapRange', dict(interpolation_type='SMOOTHSTEP'), Value=x, From_Min=lo, From_Max=hi, To_Min=a, To_Max=b)
    def mix(self, f, a, b, mode='MIX'):
        n = self.t.nodes.new('ShaderNodeMix'); n.data_type, n.blend_type = 'RGBA', mode
        for s, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            else: s.default_value = (*v, 1) if hasattr(v, '__len__') else v
        return n.outputs[2]
    def map(self, v, scale=(1, 1, 1), loc=(0, 0, 0), rot=0.0): return self.node('Mapping', Vector=v, Scale=scale, Location=loc, Rotation=(0, 0, rot))
    def noise(self, v, scale, detail=4, rough=.55, warp=0.0): return self.node('TexNoise', Vector=v, Scale=scale, Detail=detail, Roughness=rough, Distortion=warp)
    def tex(self, name, which, v):
        im = bpy.data.images.load(os.path.join(self.dir, name, which + '.jpg'), check_existing=True)
        if which != 'Diffuse': im.colorspace_settings.name = 'Non-Color'
        s = 1 / SIZES[name]
        return self.node('TexImage', dict(image=im), Vector=self.map(v, (s, s, s)))
    def normal(self, col, strength): return self.node('NormalMap', Color=col, Strength=strength)
    def bump(self, h, dist, normal=None, strength=1.0):
        kw = dict(Height=h, Distance=dist, Strength=strength)
        if normal: kw['Normal'] = normal
        return self.node('Bump', **kw)
    def finish(self, color, rough, normal, metal=0.0, spec=.4):
        kw = dict(Base_Color=color, Roughness=rough, Metallic=metal, Normal=normal)
        n = self.t.nodes.new('ShaderNodeBsdfPrincipled')
        n.inputs['Specular IOR Level'].default_value = spec
        for k, v in kw.items():
            s = n.inputs[k.replace('_', ' ')]
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            else: s.default_value = v
        o = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.t.links.new(n.outputs[0], o.inputs[0])


def common(g, layer):
    uv = g.node('UVMap')
    masks = g.node('SeparateColor', out=slice(None), Color=g.node('VertexColor', dict(layer_name=layer)))
    pos = g.node('NewGeometry')
    up = g.node('SeparateXYZ', out=2, Vector=g.node('NewGeometry', out=1))
    z = g.node('SeparateXYZ', out=2, Vector=pos)
    return uv, masks[0], masks[1], masks[2], pos, up, z


def hue(g, c, sat, val): return g.node('HueSaturation', Color=c, Saturation=sat, Value=val)


SAND = (.36, .135, .062)


def concrete(m, folder, layer):
    g = Graph(m, folder)
    uv, ao, wear, stain, pos, up, z = common(g, layer)
    flat = g.ramp(up, .6, .8)
    # each lift was cast against its own boards: the marks jump sideways at a joint, and the mix is a shade lighter or darker
    lift = g.add(g.math('GREATER_THAN', z, 2.07), g.math('GREATER_THAN', z, 3.79))
    shift = g.node('CombineXYZ', X=g.mul(lift, .67), Y=g.mul(lift, .41))
    duv = g.node('VectorMath', dict(operation='ADD'), i0=uv, i1=shift)
    board = g.tex('wood_textured_concrete', 'Diffuse', duv)
    other = g.tex('wood_textured_concrete', 'Diffuse', g.map(duv, loc=(.83, .57, 0)))
    big = g.noise(pos, .55, 3)
    base = g.mix(g.ramp(big, .44, .56), board, other)
    base = g.mix(1, hue(g, base, .6, 2.0), (.98, 1.0, 1.0), 'MULTIPLY')
    plain = hue(g, g.tex('worn_plaster_wall', 'Diffuse', uv), .35, .62)
    base = g.mix(g.math('MAXIMUM', flat, .22), base, plain)
    tone = g.add(g.add(.86, g.mul(g.math('SINE', g.mul(lift, 2.2)), .10)), g.mul(g.noise(pos, 1.3, 6, .65), .24))
    base = g.mix(1, base, tone, 'MULTIPLY')
    # every board in the shutter left its own shade: 15 cm across, one lift tall
    ux = g.node('SeparateXYZ', Vector=uv)
    one = g.node('TexWhiteNoise', dict(noise_dimensions='2D'), Vector=g.node('CombineXYZ', X=g.math('FLOOR', g.math('DIVIDE', ux, .15)), Y=lift))
    base = g.mix(g.math('SUBTRACT', 1, flat), base, g.mix(1, base, g.add(.80, g.mul(one, .36)), 'MULTIPLY'))
    # rain: pale and dark runs from the rim and from under each joint, narrow and tall
    runs = g.map(uv, (3.2, .16, 1))
    streak = g.noise(runs, 1.6, 7, .68, .25)
    fine = g.noise(g.map(uv, (15, .5, 1)), 1.4, 4, .6)
    high = g.ramp(g.add(z, g.mul(streak, 2.6)), 3.6, 7.4)
    dark = g.mul(g.mul(g.ramp(g.add(g.mul(streak, .75), g.mul(fine, .25)), .47, .66), g.add(.18, g.mul(high, .8))), g.math('SUBTRACT', 1, flat))
    base = g.mix(g.mul(dark, .85), base, (.085, .07, .057))
    pale = g.mul(g.ramp(g.noise(g.map(uv, (5, .25, 1), (7, 3, 0)), 1.5, 6, .65), .6, .76), g.math('SUBTRACT', 1, flat))
    base = g.mix(g.mul(pale, .4), base, (.55, .47, .39))
    # the stain mask, broken by the same runs
    s = g.math('MULTIPLY', g.ramp(stain, .02, .75), g.ramp(g.add(streak, g.mul(fine, .6)), .55, 1.0, .45, 1.25), True)
    base = g.mix(g.mul(s, .92), base, g.mix(g.ramp(g.add(stain, g.mul(fine, .35)), .3, 1.0), (.26, .105, .042), (.075, .034, .018)))
    # wear: the arris is knocked back to clean aggregate, in chips
    chip = g.mul(g.ramp(wear, .25, .9), g.ramp(g.noise(pos, 11, 5, .6), .45, .56))
    base = g.mix(g.mul(chip, .6), base, (.46, .37, .29))
    # hollows hold dirt; the desert climbs the foot and lies on every top
    base = g.mix(g.mul(g.ramp(ao, .75, .15), .55), base, (.12, .058, .032))
    rise = g.add(z, g.mul(g.add(g.mul(big, .7), g.add(g.mul(streak, .9), g.mul(g.noise(pos, 6, 7, .7), .7))), -1.5))
    foot = g.ramp(rise, .15, -1.15)
    dust = g.math('MAXIMUM', g.mul(foot, .78), g.mul(g.ramp(up, .35, .95), g.ramp(g.noise(pos, 1.7, 7, .65), .3, .68, .35, .92)))
    base = g.mix(dust, base, g.mix(g.noise(pos, 30, 3), (.30, .115, .055), (.42, .19, .10)))
    base = g.mix(.06, base, SAND)
    n = g.normal(g.tex('wood_textured_concrete', 'nor_gl', duv), g.math('SUBTRACT', 1.9, g.mul(flat, 1.5)))
    h = g.add(g.mul(g.tex('wood_textured_concrete', 'Displacement', duv), g.math('SUBTRACT', 1, flat)), g.mul(g.noise(pos, 26, 6, .65), .25))
    g.finish(base, g.add(.8, g.mul(streak, .15)), g.bump(g.add(h, g.mul(chip, -.3)), .009, n))


def steel(m, folder, layer):
    g = Graph(m, folder)
    uv, ao, wear, stain, pos, up, z = common(g, layer)
    rust = hue(g, g.tex('rust_coarse_01', 'Diffuse', uv), .82, 1.15)
    # old grey paint, mostly gone, holding on in patches away from the edges
    hold = g.mul(g.ramp(g.add(g.noise(pos, 3.3, 8, .68), g.mul(g.noise(pos, 24, 4), .22)), .56, .64), g.ramp(wear, .75, .2))
    paint = g.mix(g.noise(pos, 5, 5), (.15, .165, .16), (.27, .27, .245))
    base = g.mix(g.mul(hold, .85), rust, paint)
    base = g.mix(g.mul(g.ramp(ao, .7, .2), .6), base, (.045, .022, .013))
    base = g.mix(g.mul(stain, .5), base, (.10, .04, .017))
    dust = g.math('MAXIMUM', g.mul(g.ramp(up, .3, 1), g.ramp(g.noise(pos, 6, 5), .3, .65, .3, .85)), g.ramp(g.add(z, g.mul(g.noise(pos, 5, 7, .7), -1.1)), .1, -.6, 0, .8))
    base = g.mix(dust, base, (.37, .155, .078))
    base = g.mix(.12, base, (.37, .155, .078))
    n = g.normal(g.tex('rust_coarse_01', 'nor_gl', uv), .8)
    g.finish(base, g.add(.62, g.mul(g.tex('rust_coarse_01', 'Rough', uv), .3)), g.bump(g.add(g.mul(hold, .6), g.noise(pos, 60, 4)), .0014, n), g.mul(g.math('SUBTRACT', 1, dust), .12))


def painted(m, folder, layer):
    g = Graph(m, folder)
    uv, ao, wear, stain, pos, up, z = common(g, layer)
    cell = g.node('TexVoronoi', out=1, Vector=pos, Scale=55)
    zinc = g.mix(.12, g.mix(g.noise(pos, 7, 6, .65), (.27, .275, .27), (.47, .47, .45)), cell, 'OVERLAY')
    spot = g.ramp(g.add(g.noise(pos, 13, 7, .7), g.add(g.mul(wear, .05), g.mul(g.ramp(ao, .7, .2), .10))), .60, .68)
    base = g.mix(g.mul(spot, .85), zinc, hue(g, g.tex('rust_coarse_01', 'Diffuse', uv), .9, 1.1))
    base = g.mix(g.mul(g.ramp(ao, .7, .15), .5), base, (.09, .06, .045))
    dust = g.mul(g.ramp(up, .1, 1), g.ramp(g.noise(pos, 5, 5), .3, .65, .2, .7))
    base = g.mix(dust, base, (.37, .155, .078))
    metal = g.mul(g.math('SUBTRACT', 1, g.math('MAXIMUM', spot, dust)), .55)
    g.finish(base, g.add(.48, g.mul(g.noise(pos, 20, 4), .25)), g.bump(g.noise(pos, 45, 4), .0008), metal)


def sand(m, folder):
    g = Graph(m, folder)
    pos = g.node('NewGeometry')
    up = g.node('SeparateXYZ', out=2, Vector=g.node('NewGeometry', out=1))
    a = g.tex('red_sand', 'Diffuse', pos)
    b = g.tex('gravelly_sand', 'Diffuse', g.map(pos, rot=.6))
    far = g.noise(pos, .06, 6, .6)
    grit = g.ramp(g.add(g.noise(pos, .55, 6, .62), g.mul(far, .5)), .72, .86)
    red = g.mix(1, hue(g, a, 1.05, 1.6), (1.0, .84, .72), 'MULTIPLY')
    stony = g.mix(1, hue(g, b, .9, 1.25), (1.05, .62, .45), 'MULTIPLY')
    base = g.mix(g.mul(grit, .8), red, stony)
    base = g.mix(1, base, g.add(.72, g.mul(g.add(g.noise(pos, .9, 7, .6), g.mul(far, .6)), .36)), 'MULTIPLY')
    away = g.node('CameraData', out=1)
    base = g.mix(g.ramp(away, 60, 6500, 0, .5), base, (.36, .33, .36))   # a little air between here and the ranges
    hb = g.tex('gravelly_sand', 'Displacement', g.map(pos, rot=.6))
    n = g.normal(g.tex('red_sand', 'nor_gl', pos), .45)
    wave = g.node('TexWave', out=1, Vector=g.map(pos, rot=.5), Scale=1.5, Distortion=3.2, Detail=1, Detail_Scale=.6)
    ripple = g.mul(wave, g.ramp(g.noise(pos, .3, 3), .45, .62))
    h = g.add(g.add(g.mul(ripple, .018), g.mul(g.mul(hb, grit), .022)), g.add(g.mul(g.noise(pos, 5, 8, .6), .018), g.mul(g.noise(pos, 48, 6, .65), .006)))
    g.finish(base, .95, g.bump(h, 1.0, n), 0, .2)


def height(x, y):
    """The ground: flat lumps, a bank blown against the plinth on its lee side, low ranges far off."""
    d = math.hypot(x, y)
    n = lambda s, o=0: noise.noise((x / s + o, y / s - o, o))
    z = .10 * n(5) + .045 * n(1.7, 3) + .018 * n(.55, 9)
    lee = .5 + .5 * math.cos(math.atan2(y, x) - 2.3)
    z = z * min(1, max(.25, (d - 4) / 5)) - .02
    if d < 12: z += (.05 + .22 * lee * (.75 + .5 * n(1.4, 5))) * math.exp(-max(0, d - 4.6) / (.35 + .8 * lee)) if d > 4 else .1
    if d > 25: z += min(1, (d - 25) / 60) * (.5 * n(23, 2) + .9 * n(70, 4))
    if d > 900: z += max(0, noise.fractal((x / 1400, y / 1400, 3), 1.0, 2.1, 6) + .12) * min(1, (d - 900) / 1500) * 170
    return z


def ground(m):
    """Rings of vertices, close together at the tank and further apart with distance."""
    rs = [0]
    while rs[-1] < 9000:
        r = rs[-1]
        rs.append(r + (.5 if r < 3.5 else .055 if r < 9 else .055 * (r / 9) ** 1.25))
    n = 1100
    a = np.linspace(0, math.tau, n, endpoint=False)
    vs = [(r * c, r * s, height(r * c, r * s)) for r in rs[1:] for c, s in zip(np.cos(a), np.sin(a))]
    fs = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(rs) - 2) for i in range(n)]
    me = bpy.data.meshes.new('ground'); me.from_pydata(vs, [], fs); me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [True] * len(fs))
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('ground', me))


def litter(stone, grass):
    """Loose stones and dry tufts, so the ground has things of a known size on it."""
    rnd = random.Random(4)
    link = bpy.context.scene.collection.objects.link
    rocks, tufts = [], []
    for k in range(9):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
        o = bpy.context.object; me = o.data
        for v in me.vertices:
            p = v.co.copy()
            for q in range(11):
                c = Vector((math.sin(k * 9 + q * 5), math.cos(k * 4 + q * 7), math.sin(q * 3 + k))).normalized()
                over = p.dot(c) - .56
                if over > 0: p -= c * over * .9
            v.co = p * (1 + .12 * noise.noise(p * 2.2 + Vector((k, 0, 0))) + .07 * noise.noise(p * 5) + .04 * noise.noise(p * 13)); v.co.z *= .62
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(stone); rocks.append(me); bpy.data.objects.remove(o)
    for k in range(5):
        vs, fs = [], []
        for b in range(230):
            a, lean, tall = rnd.random() * math.tau, abs(rnd.gauss(0, .55)), rnd.uniform(.35, 1)
            x, y = rnd.gauss(0, .16), rnd.gauss(0, .16); w = .0065
            for q in range(5):
                t = q / 4; f = lean * t + .35 * t * t
                px, py, pz = x + math.cos(a) * math.sin(f) * t * tall, y + math.sin(a) * math.sin(f) * t * tall, math.cos(f) * t * tall
                ww = w * (1 - t) + .001
                vs += [(px - math.sin(a) * ww, py + math.cos(a) * ww, pz), (px + math.sin(a) * ww, py - math.cos(a) * ww, pz)]
            i = len(vs) - 10
            fs += [(i + 2 * q, i + 2 * q + 1, i + 2 * q + 3, i + 2 * q + 2) for q in range(4)]
        me = bpy.data.meshes.new('tuft'); me.from_pydata(vs, [], fs); me.materials.append(grass); tufts.append(me)
    def put(me, x, y, size, sink):
        o = bpy.data.objects.new('litter', me); link(o)
        o.location = (x, y, height(x, y) - sink * size); o.scale = [size * rnd.uniform(.8, 1.25) for _ in range(3)]
        o.rotation_euler = (rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), rnd.random() * math.tau)
    for _ in range(5200):
        r, a = 4.7 + 55 * rnd.random() ** 1.7, rnd.random() * math.tau
        x, y = r * math.cos(a), r * math.sin(a)
        if noise.noise((x / 4, y / 4, 7)) < rnd.uniform(-.35, .45): continue
        put(rnd.choice(rocks), x, y, min(.2, .008 * rnd.paretovariate(1.35)), .22)
    for _ in range(420):
        r, a = 8 + 150 * rnd.random() ** 1.3, rnd.random() * math.tau
        x, y = r * math.cos(a), r * math.sin(a)
        if noise.noise((x / 14, y / 14, 2)) < rnd.uniform(-.1, .4): continue
        put(rnd.choice(tufts), x, y, rnd.uniform(.25, .65), .03)


def simple(m, folder, a, b, scale):
    g = Graph(m, folder)
    p = g.node('NewGeometry')
    c = g.mix(g.add(g.mul(g.noise(p, scale, 6, .65), .6), g.mul(g.noise(p, .8, 2), .4)), a, b)
    g.finish(c, .9, g.bump(g.noise(p, scale * 2, 6, .65), .006), 0, .25)


def main():
    a = hk.args()
    glb, folder, out = a[:3]
    suns = list(SUNS) if len(a) < 4 or a[3] == 'all' else [a[3]]
    cams = list(CAMS) if len(a) < 5 or a[4] == 'all' else [a[4]]
    samples, scale = int(a[5]) if len(a) > 5 else 256, int(a[6]) if len(a) > 6 else 100
    hk.reset()
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=glb)
    tank = bpy.data.objects['tank']
    bpy.data.objects['tank_far'].hide_render = True
    layer = tank.data.color_attributes[0].name
    for m in tank.data.materials:
        m.use_backface_culling = False
        {'concrete': concrete, 'steel': steel, 'painted': painted}[m.name](m, folder, layer)
    red = bpy.data.materials.new('sand'); sand(red, folder); ground(red)
    stone, grass = bpy.data.materials.new('stone'), bpy.data.materials.new('grass')
    simple(stone, folder, (.16, .062, .034), (.36, .17, .10), 9); simple(grass, folder, (.23, .15, .066), (.47, .35, .18), 5)
    litter(stone, grass)

    sc.render.engine = 'CYCLES'
    pref = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        pref.compute_device_type = kind; pref.get_devices()
        cards = [d for d in pref.devices if d.type == kind]
        for d in pref.devices: d.use = d.type == kind
        if cards: sc.cycles.device = 'GPU'; break
    print('STILL device', sc.cycles.device, pref.compute_device_type)
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.denoiser = samples, True, 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces, sc.cycles.sample_clamp_indirect = 6, 20
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1600, 900, scale
    sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'None'
    sc.render.image_settings.file_format = 'PNG'
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True
    sky = w.node_tree.nodes.new('ShaderNodeTexSky')
    sky.sky_type, sky.sun_disc, sky.altitude, sky.air_density, sky.aerosol_density, sky.ozone_density = 'MULTIPLE_SCATTERING', True, 400, 1, 1.3, 1
    w.node_tree.links.new(sky.outputs[0], w.node_tree.nodes['Background'].inputs[0])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.sensor_fit, cam.data.angle, cam.data.clip_end = 'VERTICAL', math.radians(40), 20000
    for sun in suns:
        d = Z_UP(SUNS[sun]).normalized()
        sky.sun_elevation, sky.sun_rotation = math.asin(d.z), math.atan2(d.x, d.y)
        sc.view_settings.exposure = EXPOSURE[sun]
        for c in cams:
            p, t = map(Z_UP, CAMS[c])
            cam.location, cam.rotation_euler = p, (t - p).to_track_quat('-Z', 'Y').to_euler()
            cam.data.dof.use_dof, cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = True, max(2, (t - p).length - 4), 8
            sc.render.filepath = os.path.join(out, f'blender_{sun}_{c}.png')
            bpy.ops.render.render(write_still=True)
            print('STILL wrote', sc.render.filepath)


if __name__ == '__main__': main()

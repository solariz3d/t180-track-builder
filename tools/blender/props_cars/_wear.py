# tools/blender/props_cars/_wear.py: WHAT THIRTY YEARS OF SUN DID TO IT. Blender bakes what a shape knows of itself (where each dot lies, which way it looks, how much sky it sees,
# where its edges are); from that the seams, dents, rust, sand and burnt paint are drawn here, in metres on the thing and not in dots of a picture, so nothing breaks at a seam of the sheet.
#
# THE SHEET, two pictures, as app/home/world/kit/baked.js reads them:   _c rgb colour with its contact shade, a roughness     _n a, g the bumps, r how much is paint, b bare metal
# Paint is grey .5 (linear) here; the row a thing stands in gives the colour.
import math, os, sys
import bpy
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import surfaces as kit
import hubkit as hk

STUFF = ['paint', 'cut', 'inner', 'chrome', 'rubber', 'rim', 'iron', 'cloth', 'dark', 'lamp', 'redlamp', 'timber', 'zinc', 'white']


# ---- noise, by place ----------------------------------------------------------------------------------------------------------------------------------

def noise(P, size, seed, octaves=4, gain=.5):
    """Smooth noise 0..1 about .5 at points P (n, 3): lumps `size` metres wide (one number, or one an axis), finer ones on top."""
    out, amp, tot = np.zeros(len(P), np.float32), 1.0, 0.0; Q = P / np.asarray(size, np.float32)
    rnd = np.random.default_rng(seed)
    for _ in range(octaves):
        G = rnd.random((32, 32, 32), np.float32); q = Q + rnd.random(3).astype(np.float32) * 32; i = np.floor(q).astype(np.int32); f = q - i; f = f * f * (3 - 2 * f); i &= 31; j = (i + 1) & 31
        c = lambda a, b, d: G[(i, j)[a][:, 0], (i, j)[b][:, 1], (i, j)[d][:, 2]]
        x0 = (c(0, 0, 0) * (1 - f[:, 0]) + c(1, 0, 0) * f[:, 0]) * (1 - f[:, 1]) + (c(0, 1, 0) * (1 - f[:, 0]) + c(1, 1, 0) * f[:, 0]) * f[:, 1]
        x1 = (c(0, 0, 1) * (1 - f[:, 0]) + c(1, 0, 1) * f[:, 0]) * (1 - f[:, 1]) + (c(0, 1, 1) * (1 - f[:, 0]) + c(1, 1, 1) * f[:, 0]) * f[:, 1]
        out += amp * (x0 * (1 - f[:, 2]) + x1 * f[:, 2]); tot += amp; amp *= gain; Q = Q * 2.03
    return out / tot


def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blend(c, d, k): return c + (np.asarray(d, np.float32) - c) * k[:, None]


def to_line(p, q, pts):
    """How far each (p, q) is from a line through pts."""
    d = np.full(len(p), 1e9, np.float32)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        ux, uy = bx - ax, by - ay; t = np.clip(((p - ax) * ux + (q - ay) * uy) / (ux * ux + uy * uy + 1e-12), 0, 1); d = np.minimum(d, np.hypot(p - ax - t * ux, q - ay - t * uy))
    return d


# ---- what the shape knows -----------------------------------------------------------------------------------------------------------------------------

def bake(ob, side, samples=48, round_=24, bevel=.007, reach=.8):
    """The object's own facts, a picture each, top row first: P place, N way it looks, E the same with its edges rounded, T the normal of that for the sheet, ao, id, on (is anything there)."""
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.use_denoising = False
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try: prefs.compute_device_type = kind; prefs.get_devices(); break
        except TypeError: continue
    for d in prefs.devices: d.use = d.type != 'CPU'
    S.cycles.device = 'GPU'; S.render.bake.margin = 0; S.render.bake.use_clear = True
    img = bpy.data.images.new('bake', side, side, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; mats = {}
    for m in ob.data.materials:
        m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); em = t.nodes.new('ShaderNodeEmission'); bs = t.nodes.new('ShaderNodeBsdfDiffuse')
        geo = t.nodes.new('ShaderNodeNewGeometry'); bev = t.nodes.new('ShaderNodeBevel'); bev.samples = 8; bev.inputs['Radius'].default_value = bevel; ao = t.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 1; ao.inputs['Distance'].default_value = reach
        num = t.nodes.new('ShaderNodeCombineXYZ'); num.inputs[0].default_value = STUFF.index(m.name); num.inputs[1].default_value = 1; pic = t.nodes.new('ShaderNodeTexImage'); pic.image = img; t.nodes.active = pic
        t.links.new(bev.outputs[0], bs.inputs['Normal']); mats[m] = dict(t=t, out=out, em=em, bs=bs, src={'P': geo.outputs['Position'], 'N': geo.outputs['Normal'], 'E': bev.outputs[0], 'ao': ao.outputs['AO'], 'id': num.outputs[0]})
    got = {}
    def run(name, n):
        for q in mats.values():
            if name == 'T': q['t'].links.new(q['bs'].outputs[0], q['out'].inputs[0])
            else: q['t'].links.new(q['src'][name], q['em'].inputs['Color']); q['t'].links.new(q['em'].outputs[0], q['out'].inputs[0])
        S.cycles.samples = n
        with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]): bpy.ops.object.bake(type='NORMAL' if name == 'T' else 'EMIT', margin=0, use_clear=True)
        px = np.empty(side * side * 4, np.float32); img.pixels.foreach_get(px); got[name] = px.reshape(side, side, 4)[::-1].copy()
    for name, n in (('id', 1), ('P', 1), ('N', 1), ('E', round_), ('T', round_), ('ao', samples)): run(name, n)
    P, N, E = (np.stack([got[k][..., 0], got[k][..., 2], -got[k][..., 1]], 2) for k in ('P', 'N', 'E'))
    return dict(P=P, N=N, E=E, T=got['T'][..., :3] * 2 - 1, ao=got['ao'][..., 0], id=np.round(got['id'][..., 0]).astype(int), on=got['id'][..., 1] > .5, side=side)


def fill(a, on, rounds=6):
    """The colours run out past the edge of every island, so the smaller copies of the picture do not take in what is between them."""
    a = a.copy(); on = on.copy()
    for _ in range(rounds):
        s, n = np.zeros_like(a), np.zeros(on.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            r = np.roll(on, (dy, dx), (0, 1)); s += np.roll(a, (dy, dx), (0, 1)) * r[..., None]; n += r
        new = ~on & (n > 0); a[new] = s[new] / n[new][:, None]; on |= new
    a[~on] = a[on].mean(0); return a


def bumped(F, H):
    """The normal of the sheet with the heights H (metres, a picture) on it."""
    P, on = F['P'], F['on']
    def slope(axis, sign):
        fwd, bk = np.roll(on, -1, axis), np.roll(on, 1, axis); a = np.where(fwd[..., None], np.roll(P, -1, axis), P); b = np.where(bk[..., None], np.roll(P, 1, axis), P); L = np.linalg.norm(a - b, axis=2)
        h = np.where(fwd, np.roll(H, -1, axis), H) - np.where(bk, np.roll(H, 1, axis), H); n = fwd.astype(int) + bk; near = L < 4 * np.median(L[on]) * np.maximum(n, 1) / 2
        return sign * np.where(near & (L > 1e-7), h / np.maximum(L, 1e-7), 0)
    gx, gy = slope(1, 1), slope(0, -1); T = F['T']; z = np.maximum(T[..., 2], .2); n = np.stack([T[..., 0] / z - gx, T[..., 1] / z - gy, np.ones_like(z)], 2)
    return n / np.linalg.norm(n, axis=2, keepdims=True)


# ---- what the years drew --------------------------------------------------------------------------------------------------------------------------------

SAND, RUST, DEEP, PALE = (.56, .35, .22), (.165, .060, .030), (.060, .026, .018), (.29, .125, .058)
CREAM = (.60, .54, .43)   # the second colour of what has two: its own, no row changes it

def rusty(P, seed):
    a, b, c = noise(P, .16, seed, 5, .6), noise(P, .035, seed + 1, 3), noise(P, .5, seed + 2, 3)
    col = blend(np.tile(np.array(RUST, np.float32), (len(P), 1)), DEEP, step(.48, .68, a)); col = blend(col, PALE, step(.55, .75, b) * .75); return blend(col, (.17, .085, .06), step(.5, .7, c) * .5) * (.8 + .4 * noise(P, .008, seed + 3, 2))[:, None]


def coat(F, lines=(), press=None, seed=1, low=.30, rust=.34, sand=.42, dents=.004, burnt=1.0, folds=None):
    """The three pictures as arrays, colour linear. lines(P, N) -> [(distance to a gap, its width, its depth)]; low: where the ground's damp and sand begin; rust, sand 0..1; burnt: how far the sun
    has eaten the paint on what looks up; folds(P) -> (heights, how cracked), of _dents.py."""
    on = F['on']; P, N, E, ao, ID = (F[k][on].astype(np.float32) if k != 'id' else F[k][on] for k in ('P', 'N', 'E', 'ao', 'id')); n = len(P); is_ = lambda *k: np.isin(ID, [STUFF.index(q) for q in k])
    edge = np.clip((1 - (N * E).sum(1)) * 9, 0, 1) * step(.25, .6, ao); up = np.clip(N[:, 1], 0, 1); wall = 1 - np.abs(N[:, 1])
    H = np.zeros(n, np.float32); gap = np.zeros(n, np.float32); by = np.zeros(n, np.float32); body = is_('paint', 'cut', 'white')
    for d, width, deep in (lines(P, N) if lines else ()):
        d = np.where(body, d, 9.); s = step(width, width * .45, d); H -= deep * s; H += .0008 * step(width * 3, width * 1.3, d) * (1 - s); gap = np.maximum(gap, s); by = np.maximum(by, step(.10, .0, d))
    if press: H += np.where(body, press(P, N), 0)
    torn = np.zeros(n, np.float32)
    if folds: h, torn = folds(P); H += np.where(body, h, 0); torn = np.where(body, torn, 0)
    fine, mid, big, run = noise(P, .02, seed + 10, 3), noise(P, .14, seed + 11, 5, .62), noise(P, .7, seed + 12, 4), noise(P, (.022, .55, .022), seed + 13, 3)

    # paint: chalked by the sun, thin on top, gone where water stood, where it was knocked, and down from every gap
    col = np.full((n, 3), .5, np.float32) * (.86 + .28 * big)[:, None] * (.95 + .1 * fine)[:, None]; col = blend(col, (.58, .57, .55), step(.2, .9, up) * .35 * burnt); rough = .42 + .22 * step(.1, .8, up) + .10 * big
    eaten = mid + .42 * (big - .5) + rust * .34 * by * (.4 + run) + rust * .30 * step(low + .30, low, P[:, 1]) + .30 * edge + .17 * torn + burnt * rust * .27 * step(.45, .95, up) * (.35 + big) + rust * .16 * (run - .5) * wall
    soft = noise(P, .55, seed + 14, 5, .55) + .10 * step(.4, .95, up) * burnt; under = step(.55, .62, soft + .05 * (fine - .5)) * .85; chip = step(.70, .73, noise(P, .028, seed + 15, 2) + .10 * mid) * rust
    primer, bare = step(.655 - .10 * rust, .672 - .10 * rust, eaten), np.maximum(step(.675 - .10 * rust, .705 - .10 * rust, eaten), chip)
    old = rusty(P, seed + 20); paint = 1 - bare
    col = blend(col, (.50, .49, .46), under * .6); paint = paint * (1 - under * .62); breath = step(.575 - .10 * rust, .66 - .10 * rust, eaten) * (.5 + .5 * fine); col = blend(col, (.36, .22, .13), breath * .55); paint = paint * (1 - breath * .6); old = blend(old, DEEP, step(.72 - .1 * rust, .86 - .1 * rust, eaten) * .55); col = blend(col, (.21, .10, .075), primer * .8); col = col * (1 - bare)[:, None] + old * bare[:, None]; paint = paint * (1 - primer * .85); rough = rough * (1 - bare) + .93 * bare
    weep = step(.52, .78, run) * wall * np.clip(by * 1.2 + bare * .5 + .25 * step(.5, .7, big), 0, 1) * rust; col = blend(col, (.27, .115, .05), weep * .55); paint *= 1 - weep * .5
    H -= .0007 * bare * (1 + fine); H += .0006 * bare * (noise(P, .012, seed + 30, 3) - .5) * 2; dent = noise(P, .33, seed + 31, 2) - .5; H += np.where(body, dents * 2 * dent * (np.abs(dent) > .06), 0)
    metal = np.zeros(n, np.float32)

    def wears(k, c, r, m=0.0, p=0.0, own_rust=0.0):
        nonlocal col, rough, metal, paint
        if not k.any(): return
        c = np.asarray(c, np.float32); base = np.tile(c, (k.sum(), 1)) if c.ndim == 1 else c[k]; q = step(.60 - .24 * own_rust, .66 - .24 * own_rust, mid[k] + .2 * edge[k] + .12 * (fine[k] - .5)) * (own_rust > 0)
        col[k] = base * (.85 + .3 * mid[k])[:, None] * (1 - q)[:, None] + old[k] * q[:, None]; rough[k] = r + (.92 - r) * q; metal[k] = m * (1 - q); paint[k] = p * (1 - q); H[k] = .0004 * (fine[k] - .5) * 2 - .0004 * q
    wears(is_('inner'), old * .55, .95); wears(is_('chrome'), (.52, .50, .47), .30, .85, own_rust=.45 + .5 * rust); wears(is_('rubber'), (.030, .028, .027), .88); wears(is_('rim'), (.5, .5, .5), .6, 0, 1, .95)
    wears(is_('iron'), old, .93); wears(is_('cloth'), (.15, .085, .05), .97); wears(is_('dark'), (.016, .015, .014), .9); wears(is_('lamp'), (.62, .62, .58), .16); wears(is_('redlamp'), (.30, .018, .012), .22)
    wears(is_('timber'), np.array((.24, .19, .14), np.float32) * (.6 + .8 * noise(P, (.012, .012, .3), seed + 40, 3))[:, None], .92); wears(is_('zinc'), (.42, .42, .405), .5, .55, own_rust=.35 + .3 * rust); pale = is_('white'); col[pale] *= (1 + (np.array(CREAM, np.float32) / .5 - 1) * paint[pale, None]); paint[pale] = 0
    col = np.where(is_('cut')[:, None], col * .8, col)

    # sand lies on what looks up and in every corner, and is thrown up from the ground
    lie = step(.55, .95, up) * step(.42, .66, mid * .6 + big * .4) * .40 + step(.55, .15, ao) * step(-.1, .4, N[:, 1]) * .7; thrown = step(low + .42, low - .05, P[:, 1] + .22 * (mid - .5)) * .55
    s = np.clip((lie + thrown) * sand * 1.5, 0, .92) * (.75 + .5 * fine) * (1 - gap); s = np.clip(s, 0, .95); col = blend(col, SAND, s); paint *= 1 - s; rough = rough + (.95 - rough) * s; metal *= 1 - s
    col = col * (1 - .82 * gap)[:, None]; paint *= 1 - gap * .7
    # half of the shade is in the colour itself, so that it holds where the light has no word for it
    shade = ao * (1 - .7 * gap); col = col * (.45 + .55 * shade)[:, None]
    big_ = np.zeros((*on.shape, 7), np.float32); big_[on] = np.stack([*np.clip(col, 0, 1).T, np.clip(rough, .05, 1), np.clip(paint, 0, 1), shade, metal], 1); h = np.zeros(on.shape, np.float32); h[on] = H
    return big_, bumped(F, h)


# ---- out ------------------------------------------------------------------------------------------------------------------------------------------------

def write(path, sheet, normal, on):
    """<path>_c and _n .dds, each with all its smaller copies."""
    a, n = fill(sheet, on, 8), fill(normal, on, 8); was, kit.SIDE = kit.SIDE, a.shape[0]
    try:
        kit.write_dds(path + '_c.dds', b'DX10', kit.bc7, [np.concatenate([kit.to_srgb(m[..., :3]), m[..., 3:]], 2).clip(0, 1) * 255 for m in kit.levels(a[..., :4])])
        kit.write_dds(path + '_n.dds', b'DXT5', hk._bumps, [np.concatenate([m[..., :2] * .5 + .5, m[..., 2:]], 2).clip(0, 1) * 255 for m in kit.levels(np.concatenate([n[..., :2], a[..., 4:5], a[..., 6:7]], 2))])
    finally: kit.SIDE = was


def keep(path, sheet, normal, on):
    """The same as plain pictures, for the eye (never shipped)."""
    a, n = fill(sheet, on, 8), fill(normal, on, 8); side = a.shape[0]
    for name, q in (('c', kit.to_srgb(a[..., :3])), ('n', n * .5 + .5), ('m', a[..., 4:7]), ('r', np.repeat(a[..., 3:4], 3, 2))):
        i = bpy.data.images.new(name, side, side); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([q, np.ones((side, side, 1))], 2)[::-1].astype(np.float32).ravel()); i.filepath_raw = f'{path}_{name}.png'; i.file_format = 'PNG'; i.save(); bpy.data.images.remove(i)

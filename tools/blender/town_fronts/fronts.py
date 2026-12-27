# tools/blender/town_fronts/fronts.py: THE MAIN STREET'S SHEET: its brick, painted brick, rough stone, pressed tin, stall boards, paving, kerb, awning cloth, doors, and what stands on the shelves behind its panes, each made in full and
# baked flat into its rectangle (areas/town_streets/frontpanels.js says which). The hands are the houses' (../town_homes/_panels.py). After photographs of Bisbee and Tonopah; no word on it but what the hub's own letters write.
#   node tools/hub-assets.cjs town_fronts        writes fronts_c.dds, fronts_n.dds        HUB_ONLY="brick walk"  only these, for a look (HUB_LOOK=<folder> writes the sheet as .png too)
# Where there is paint the colour is a grey of about 0.5 with its wear in it. Metres; a panel lies in Blender's x (along) and z (up), looking to -y; a shelf goes back to y .25.
import json, math, os, random, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), os.path.join(HERE, '../town_homes')]
import bpy
from mathutils import Vector, noise
import hubkit as hk
from hubkit import Look
import _panels as P
from _panels import wood, stone, plaster, slab, heap, back, laps, blocks, plain, press, FLAT

SRC = open(os.path.join(HERE, '../../../app/home/world/areas/town_streets/frontpanels.js'), encoding='utf8').read()
FRONTS = json.loads(re.search(r'FRONTS = (\{.*?\n\});', SRC, re.S).group(1))
rnd = random.Random(11)
EARTH, SOOT = (.30, .185, .115), (.035, .028, .024)


# ---- looks ----
def many(k, n, cols):
    """One of these colours for each loose part."""
    s = k.node('ValToRGB', [n]); r = s.node.color_ramp; r.interpolation = 'CONSTANT'
    while len(r.elements) < len(cols): r.elements.new(.5)
    for i, c in enumerate(cols): r.elements[i].position = i / len(cols); r.elements[i].color = (*c, 1)
    return s


def brick(name, painted=False):
    """Burnt brick, each its own red, soot run down it, a mended corner, salt; painted: under two coats of paint that have come off by whole bricks and in tongues."""
    k = Look(name); x, y, z = k.xyz(); n = k.part(); big, mid, fine = k.noise(.75, 4), k.noise(6, 6), k.noise(70, 4); run = k.step(.50, .74, k.noise(1, 5, k.at((6, 6, .32))))
    c = many(k, n, [(.21, .066, .038), (.30, .098, .054), (.25, .082, .046), (.36, .135, .074), (.28, .088, .05), (.15, .05, .034), (.33, .115, .062), (.24, .085, .055), (.40, .17, .10), (.27, .09, .05)])
    c = k.shade(c, k.add(.62, k.mul(mid, .5), k.mul(fine, .3))); c = k.mix(c, (.44, .37, .30), k.mul(k.step(.60, .78, k.add(k.mul(big, .55), k.mul(mid, .45))), .38)); c = k.mix(c, SOOT, k.mul(run, .46)); c = k.mix(c, SOOT, k.mul(k.step(.55, .72, k.noise(2.2, 5)), .22))
    if not painted: return k.out(k.shade(c, k.add(.30, k.mul(k.open(.05), .70))), .93, 0.0, k.add(k.mul(mid, .003), k.mul(fine, .0016)), .004).name
    off = k.add(k.mul(big, .55), k.mul(mid, .22), k.mul(run, .10), k.mul(k.do('PINGPONG', k.mul(n, 5.3), 1.0), .15)); gone = k.step(.590, .605, off); edge = k.mul(k.step(.56, .59, off), k.less(gone))
    g = k.add(.44, k.mul(big, .10), k.mul(mid, .06), k.mul(n, .03), k.mul(edge, .07)); g = k.mul(g, k.less(k.mul(run, .30)), k.less(k.mul(k.step(.6, .74, k.noise(2.1, 5, k.at((1, 1, .5)))), .16))); c = k.mix(k.grey(g), c, gone)
    return k.out(k.shade(c, k.add(.34, k.mul(k.open(.05), .66))), k.add(.72, k.mul(gone, .2)), k.less(gone), k.add(k.mul(mid, .002), k.mul(gone, -.0012)), .005).name


def paving(name):
    """Poured slabs trodden for sixty years: cracks, gum, oil by the kerb, dirt and sand where the wall meets it (z 0)."""
    k = Look(name); x, y, z = k.xyz(); n = k.part(); big, mid, fine = k.noise(.9, 5), k.noise(6, 6), k.noise(90, 4); warp = k.node('VectorMath', {0: k.at((.75, 0, .75)), 1: k.node('VectorMath', {0: k.node('TexNoise', {'Vector': k.at(), 'Scale': 2.2, 'Detail': 5.0}, out='Color'), 1: (.7, 0, .7)}, operation='MULTIPLY')}, operation='ADD')
    d = k.node('TexVoronoi', {'Vector': warp, 'Scale': 1.0}, out='Distance', feature='DISTANCE_TO_EDGE'); crack = k.mul(k.step(.011, .002, d), k.step(.47, .56, k.noise(.8, 3)))
    gum = k.step(.075, .055, k.node('TexVoronoi', {'Vector': k.at((1, 0, 1)), 'Scale': 3.1, 'Randomness': 1.0}, out='Distance')); c = k.shade((.36, .325, .275), k.add(.62, k.mul(n, .26), k.mul(mid, .26), k.mul(fine, .26)))
    c = k.mix(c, (.13, .11, .09), k.mul(k.step(.53, .70, big), .42)); c = k.mix(c, (.17, .15, .13), k.mul(gum, .6)); c = k.mix(c, (.07, .055, .045), k.mul(k.step(.56, .66, k.noise(2.4, 5)), k.step(1.7, 2.9, z), .55)); c = k.mix(c, (.05, .04, .032), k.mul(crack, .85))
    foot = k.step(.55, 0, k.add(z, k.mul(mid, -.35))); c = k.mix(c, (.13, .09, .062), k.mul(foot, .78)); c = k.mix(c, (.40, .27, .175), k.mul(k.step(.52, .66, k.noise(1.5, 6, k.at((1, 1, 2.2)))), .42)); c = k.mix(c, (.18, .095, .05), k.mul(k.step(.60, .70, k.noise(1, 4, k.at((5, 5, .35)))), k.step(1.7, .2, z), .5))
    return k.out(k.shade(c, k.add(.25, k.mul(k.open(.03), .75))), .93, 0.0, k.add(k.mul(mid, .0025), k.mul(fine, .0012), k.mul(crack, -.006)), .008).name


def kerbed(name):
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(1.1, 5), k.noise(7, 6), k.noise(60, 4); lip = k.step(.10, .03, k.do('ABSOLUTE', k.add(z, -.17))); off = k.add(k.mul(big, .42), k.mul(mid, .36), k.mul(fine, .22), k.mul(lip, .09)); gone = k.step(.535, .55, off); old = k.step(.49, .515, off)
    c = k.mix(k.shade((.30, .052, .040), k.add(.6, k.mul(mid, .9))), (.36, .135, .11), k.mul(old, .7)); c = k.mix(c, k.shade((.33, .295, .25), k.add(.55, k.mul(mid, .5), k.mul(fine, .4))), gone); c = k.mix(c, (.04, .034, .03), k.mul(k.step(.52, .66, k.noise(1, 5, k.at((1.4, 1, 12)))), .5)); c = k.mix(c, EARTH, k.mul(k.step(.06, 0, z), .6))
    return k.out(k.shade(c, k.add(.3, k.mul(k.open(.03), .7))), .8, 0.0, k.add(k.mul(gone, -.0012), k.mul(mid, .002)), .008).name


def pressed(name, rust=.5):
    """Pressed tin or iron under many coats of paint, rust creeping out of its seams."""
    k = Look(name); x, y, z = k.xyz(); n = k.part(); big, mid, fine = k.noise(1.3, 5), k.noise(9, 6), k.noise(70, 4); near = k.open(.05); off = k.add(k.mul(big, .42), k.mul(mid, .34), k.mul(k.less(near), .26), k.mul(fine, .10)); red = k.step(.70 - .2 * rust, .72 - .2 * rust, off); halo = k.step(.62 - .2 * rust, .71 - .2 * rust, off)
    run = k.step(.52, .72, k.noise(1, 4, k.at((14, 14, .8)))); g = k.mul(k.add(.43, k.mul(mid, .10), k.mul(big, .08)), k.less(k.mul(run, .26))); c = k.mix(k.grey(g), (.24, .12, .07), k.mul(halo, .5)); c = k.mix(c, k.mix((.075, .030, .016), (.20, .078, .034), mid), red)
    return k.out(k.shade(c, k.add(.22, k.mul(near, .28), k.mul(k.open(.2), .50))), k.add(.55, k.mul(red, .35)), k.mul(k.less(red), k.less(k.mul(halo, .5))), k.mul(red, fine, .001), .004).name


def cloth(name, fold=0.0, stain=.5):
    k = Look(name); x, y, z = k.xyz(); big, mid = k.noise(1.2, 5), k.noise(8, 5); weave = k.noise(220, 2); g = k.add(.43, k.mul(big, .14), k.mul(mid, .06), k.mul(weave, .05)); g = k.mul(g, k.less(k.mul(k.step(.5, .72, k.noise(1, 5, k.at((9, 9, .7)))), .28 * stain * 2)), k.less(k.mul(k.step(.18, 0, z), .22 * stain * 2)))
    return k.out(k.shade(k.grey(g), k.add(.35, k.mul(k.open(.12), .65))), .95, .92, k.mul(weave, .0006), .004).name


def plainly(name, tone, rough=.6, vary=.5, dust=.25, cols=None, metal=0.0):
    """Things on a shelf: a colour each, dust on what looks up, dark where they stand close."""
    k = Look(name); n = k.part(); mid = k.noise(14, 4); c = many(k, n, cols) if cols else tone; c = k.shade(c, k.add(1 - vary / 2, k.mul(k.do('FRACT', k.mul(n, 13.7)), vary), k.mul(mid, .2), -.1)); up = k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2); c = k.mix(c, (.33, .27, .21), k.mul(k.step(.6, 1, up), dust))
    return k.out(k.shade(c, k.add(.12, k.mul(k.open(.10), .55), k.mul(k.open(.4), .45))), rough, 0.0, None, .003, metal).name


# ---- shapes, looking to -y ----
def box(x0, x1, z0, z1, y0, y1, mat, turn=0.0):
    """y0 its front, y1 its back."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; c, s = math.cos(turn), math.sin(turn); vs = [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    return vs, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], mat


def turned(x, y, z, prof, mat, sides=16, sq=1.0):
    """prof: (radius, height) from the foot up."""
    vs = [(x + r * math.cos(i * math.tau / sides), y + r * sq * math.sin(i * math.tau / sides), z + h) for r, h in prof for i in range(sides)]; n = len(prof)
    return vs, [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i) for j in range(n - 1) for i in range(sides)] + [tuple(range((n - 1) * sides, n * sides)), tuple(range(sides - 1, -1, -1))], mat


def disc(x, z, y, r, thick, mat, sides=24, sx=1.0):
    vs = [(x + r * sx * math.cos(i * math.tau / sides), y + d, z + r * math.sin(i * math.tau / sides)) for d in (0, thick) for i in range(sides)]; return vs, [tuple(range(sides)), tuple(range(2 * sides - 1, sides - 1, -1))] + [((i + 1) % sides, i, sides + i, sides + (i + 1) % sides) for i in range(sides)], mat


def recessed(x0, x1, z0, z1, d, mat, t=.03, y=0.0):
    """A sunk field with a bevelled rim, standing proud of y by d."""
    return [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), (x0 + t, y - d, z0 + t), (x1 - t, y - d, z0 + t), (x1 - t, y - d, z1 - t), (x0 + t, y - d, z1 - t)], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat


def shelves(W, H, rows, wall='g_wall', edge='g_wood', posts=3):
    out = [box(-1, W + 1, -1, H + 1, .25, .30, wall)]
    for i in range(rows + 1): z = i * H / rows; out.append(box(-1, W + 1, z - .022, z + .003, -.04, .25, edge))
    for i in range(posts + 1): x = i * W / posts; out.append(box(x - .015, x + .015, -1, H + 1, -.035, .25, edge))
    return out


def fill(W, H, rows, put, posts=3, **kw):
    """put(x, z, room, height) -> (parts, how wide it was); each shelf from post to post."""
    out = shelves(W, H, rows, posts=posts, **kw); h = H / rows
    for j in range(rows):
        for p in range(posts):
            x, end = p * W / posts + .03, (p + 1) * W / posts - .03
            while x < end - .04:
                parts, w = put(x, j * h + .004, end - x, h - .03)
                if w > end - x: break
                out += parts; x += w
                if rnd.random() < .07: x += rnd.uniform(.05, .16)
    return heap('shelf', out)


def bottles(x, z, room, h):
    r = rnd.uniform(.028, .045); t = min(h * .92, rnd.uniform(.20, .32)); k = rnd.choice([.55, .62, .7]); out = []
    for y in (.16, .05): out += [turned(x + r, y, z, [(r, 0), (r, t * k), (r * .75, t * (k + .07)), (r * .33, t * (k + .15)), (r * .33, t * .95), (r * .42, t * .95), (r * .42, t)], 'g_glass', 12), turned(x + r, y, z + t * .14, [(r * 1.03, 0), (r * 1.03, t * k * .55)], 'g_label', 12)]
    return out, 2 * r + .012


def tins(x, z, room, h):
    if rnd.random() < .55:
        r, t = rnd.uniform(.035, .06), rnd.uniform(.09, .15); n = max(1, min(3, int((h - .02) / t))); return [turned(x + r, .08, z + i * t, [(r * .97, 0), (r, .004), (r, t * .97), (r * .95, t)], 'g_tin', 14) for i in range(n)] + [turned(x + r, .08, z + i * t + t * .25, [(r * 1.02, 0), (r * 1.02, t * .45)], 'g_label', 14) for i in range(n)], 2 * r + .01
    w, t = rnd.uniform(.09, .22), rnd.uniform(.10, .26); t = min(t, h * .95); return [box(x, x + w, z, z + t, rnd.uniform(-.01, .05), .22, 'g_box', rnd.uniform(-.06, .06)), box(x + w * .12, x + w * .88, z + t * .45, z + t * .8, -.012, .0, 'g_label')], w + .012


def shoes(x, z, room, h):
    if rnd.random() < .5: w, t = .30, .11; n = max(1, int((h - .01) / t) - rnd.randint(0, 1)); return [box(x + rnd.uniform(0, .02), x + w, z + i * t, z + (i + 1) * t - .006, rnd.uniform(-.01, .02), .24, 'g_box') for i in range(n)] + [box(x + .10, x + .22, z + i * t + .03, z + i * t + .08, -.014, .0, 'g_label') for i in range(n)], w + .02
    out = []
    for s in (0, .13):
        L = [(0, .0), (.0, .10), (.045, .16), (.075, .15), (.10, .075), (.17, .062), (.215, .04), (.22, .0)]; y0, y1 = -.02 + s, .06 + s
        vs = [(x + a, y, z + .012 + b) for y in (y0, y1) for a, b in L]; m = len(L); out += [(vs, [tuple(range(m - 1, -1, -1)), tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], 'g_leather'), box(x - .004, x + .225, z, z + .014, y0 - .004, y1, 'g_dark')]
    return out, .27


def hats(x, z, room, h):
    r = rnd.uniform(.13, .16); t = rnd.uniform(.05, .12); m = 'g_felt'; y = .07; return [turned(x + r, y, z, [(.05, 0), (.012, .01), (.012, t), (.05, t)], 'g_wood', 10), turned(x + r, y, z + t, [(r * .9, .012), (r, .02), (r, .026), (r * .62, .018), (r * .60, .06), (r * .55, .12), (r * .36, .135), (r * .1, .118)], m, 22, .8), turned(x + r, y, z + t + .02, [(r * .635, 0), (r * .625, .03)], 'g_dark', 22, .8)], 2 * r + .03


def tools(W, H):
    out = [box(-1, W + 1, -1, H + 1, .10, .2, 'g_wood')]; out += [box(i * .2 - .098, i * .2 + .098, -1, H + 1, .085, .1, 'g_wood') for i in range(-1, 14)]; x = .10
    while x < W - .1:
        kind = rnd.choice('hammer spade saw pick coil hammer spanner lamp saw'.split()); z = H * rnd.uniform(.52, .60); m = 'g_steel'
        if kind == 'hammer':
            for q in (z - .28, z + .28): out += [box(x - .012, x + .012, q - .16, q + .14, .03, .055, 'g_haft'), box(x - .07, x + .05, q + .10, q + .15, .015, .07, m)]
            x += .19
        elif kind == 'spade': out += [box(x + .06, x + .09, .55, 1.45, .03, .06, 'g_haft'), box(x - .02, x + .17, .16, .56, .04, .055, m), box(x + .01, x + .14, 1.42, 1.46, .03, .06, 'g_haft')]; x += .26
        elif kind == 'pick': out += [box(x + .14, x + .175, .30, 1.10, .03, .065, 'g_haft'), box(x - .03, x + .34, 1.06, 1.11, .02, .075, m)]; x += .42
        elif kind == 'saw':
            for q in (z - .32, z + .12): vs = [(x, .05, q), (x + .46, .05, q + .10), (x + .46, .05, q + .15), (x, .05, q + .17), (x, .06, q), (x + .46, .06, q + .10), (x + .46, .06, q + .15), (x, .06, q + .17)]; out += [(vs, [(0, 1, 2, 3), (4, 7, 6, 5), (3, 2, 6, 7), (1, 0, 4, 5)], m), box(x - .10, x + .02, q + .01, q + .16, .03, .07, 'g_haft')]
            x += .60
        elif kind == 'coil':
            for r in (.15, .135, .12, .105): out.append(disc(x + .16, z, .03 + (.15 - r) * .2, r, .02, 'g_rope' if r in (.15, .12) else 'g_dark'))
            out.append(disc(x + .16, z, .02, .085, .03, 'g_wood')); x += .38
        elif kind == 'lamp': out += [turned(x + .08, .02, z - .15, [(.06, 0), (.065, .05), (.035, .07), (.05, .10), (.045, .19), (.03, .21), (.05, .23), (.01, .27)], 'g_red', 14)]; x += .22
        else:
            for i in range(4): out.append(box(x + i * .055, x + i * .055 + .022, z - .12 - .03 * i, z + .16, .045, .06, m)); out.append(disc(x + i * .055 + .011, z + .17, .04, .026, .02, m, 10))
            x += .28
    return heap('tools', out)


def music(W, H):
    out = shelves(W, H, 2, posts=2); h = H / 2
    def set_(x, z, w, t): return [box(x, x + w, z, z + t, -.02, .2, 'g_polish'), disc(x + w * .3, z + t * .55, -.032, t * .28, .012, 'g_cloth'), box(x + w * .58, x + w * .92, z + t * .55, z + t * .82, -.03, -.02, 'g_lit')] + [disc(x + w * q, z + t * .25, -.045, .022, .025, 'g_dark', 12) for q in (.62, .75, .88)]
    def round_(x, z, w, t): n = 14; pts = [(x + w / 2 - w / 2 * math.cos(i * math.pi / n), z + t * .45 + t * .55 * math.sin(i * math.pi / n)) for i in range(n + 1)]; pts = [(x + w, z), (x, z)][::-1] + pts[::-1]; m = len(pts); return [([(a, y, b) for y in (-.02, .2) for a, b in pts], [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [((i + 1) % m, i, m + i, m + (i + 1) % m) for i in range(m)], 'g_polish'), disc(x + w / 2, z + t * .62, -.032, t * .22, .012, 'g_cloth'), box(x + w * .3, x + w * .7, z + t * .16, z + t * .3, -.03, -.02, 'g_lit')]
    out += set_(.08, .005, .55, .34) + round_(.70, .005, .38, .50) + set_(1.30, .005, .42, .28) + round_(1.82, .005, .46, .56) + set_(1.34, .29, .36, .22)
    for i in range(34): x = .06 + i * .031; out.append(box(x, x + .026, h + .005, h + .30 + rnd.uniform(0, .02), rnd.uniform(-.01, .02), .2, 'g_box'))
    for x, s in ((1.45, 1), (1.92, .9)):   # two guitars hung on the wall
        for z, r in ((h + .17, .15), (h + .36, .115)): out.append(disc(x, z, .0, r * s, .08, 'g_haft'))
        out += [disc(x, h + .31, -.006, .042 * s, .01, 'g_dark'), box(x - .022, x + .022, h + .38, h + .72, -.012, .03, 'g_dark'), box(x - .035, x + .035, h + .70, h + .79, -.01, .03, 'g_haft'), box(x - .05, x + .05, h + .13, h + .15, -.012, .0, 'g_dark')]
    return heap('music', out)


def cups(x, z, room, h):
    q = rnd.random()
    if q < .4: r = .04; return [turned(x + r, y, z + j * .062, [(r * .6, 0), (r * .9, .02), (r, .06), (r * .9, .06), (r * .7, .02)], 'g_china', 14) for y in (.14, .04) for j in range(rnd.randint(1, 3))], 2 * r + .02
    if q < .7: r = rnd.uniform(.09, .12); return [disc(x + r, z + r, .12, r, .012, 'g_china'), disc(x + r, z + r, .112, r * .66, .01, 'g_china')], 2 * r + .015
    if q < .85: r = .07; return [turned(x + r, .08, z, [(r * .7, 0), (r, .05), (r * .95, .12), (r * .5, .17), (r * .55, .18), (r * .1, .20), (r * .15, .22)], 'g_steel', 18), box(x + 2 * r - .01, x + 2 * r + .05, z + .10, z + .125, .07, .09, 'g_steel')], 2 * r + .07
    return tins(x, z, room, h)


def papers(W, H):
    out = [box(-1, W + 1, -1, H + 1, .25, .3, 'g_wall')]; n, m = 16, 8; a, b = W / n, H * .72 / m; z0 = H * .28
    for i in range(n + 1): out.append(box(i * a - .006, i * a + .006, z0, H + .5, .0, .25, 'g_wood'))
    for j in range(m + 1): out.append(box(-1, W + 1, z0 + j * b - .006, z0 + j * b + .006, -.002, .25, 'g_wood'))
    for i in range(n):
        for j in range(m):
            for q in range(rnd.choice([0, 1, 2, 3, 3, 4])): x = i * a + .012 + rnd.uniform(0, .02) + q * .022; out.append(box(x, x + rnd.uniform(.006, .016), z0 + j * b + .008, z0 + (j + 1) * b - rnd.uniform(.02, .05), rnd.uniform(.02, .08), .22, 'g_page', rnd.uniform(-.05, .05)))
    x = .04
    while x < W - .3: w, t = rnd.uniform(.24, .34), rnd.uniform(.08, .34); k = round(t / .02); out += [box(x + rnd.uniform(0, .02), x + w + rnd.uniform(0, .02), i * .02, i * .02 + .018, rnd.uniform(-.03, .0), .22, 'g_page') for i in range(k)]; x += w + rnd.uniform(.04, .10)
    out.append(box(-1, W + 1, z0 - .05, z0 - .01, -.04, .25, 'g_wood')); return heap('papers', out)


def clothes(W, H):
    out = shelves(W, H, 1, posts=1); out.append(box(-1, W + 1, H * .93, H * .95, .02, .04, 'g_steel')); x = .06
    while x < W * .60:
        w, t = rnd.uniform(.05, .08), rnd.uniform(.7, 1.05); z1 = H * .90; n = 6; vs = []
        for j in range(n + 1): z = z1 - t * j / n; e = .02 * math.sin(j * 1.9 + x * 30); s = min(1, .35 + j * .6); vs += [(x + e * .5, -.03 * s, z), (x + w + e * .5, -.03 * s + .008, z), (x + w + e, .2, z), (x + e, .2, z)]
        out.append((vs, [(j * 4 + a, (j + 1) * 4 + a, (j + 1) * 4 + (a + 1) % 4, j * 4 + (a + 1) % 4) for j in range(n) for a in range(4)] + [(0, 1, 2, 3)], 'g_dress')); x += w + .008
    for r in range(4):   # folded, in piles
        z = r * H * .225; out.append(box(W * .62, W + 1, z - .02, z, -.03, .25, 'g_wood')); x = W * .635
        while x < W - .2: k = rnd.randint(3, 8); w = .25; out += [box(x + rnd.uniform(0, .012), x + w, z + i * .034, z + i * .034 + .031, rnd.uniform(-.02, .0), .2, 'g_dress') for i in range(k)]; x += w + .03
    return heap('clothes', out)


def jars(x, z, room, h):
    if rnd.random() < .25: w = rnd.uniform(.14, .2); return [box(x, x + w, z, z + .12, -.02, .2, 'g_haft')] + [turned(x + rnd.uniform(.04, w - .04), rnd.uniform(.02, .16), z + .11, [(.02, 0), (.034, .015), (.028, .035), (.008, .045)], 'g_ore', 7) for _ in range(6)], w + .02
    r, t = rnd.uniform(.045, .075), rnd.uniform(.16, .26); t = min(t, h * .9); return [turned(x + r, .07, z, [(r * .95, 0), (r, .01), (r, t * .7), (r * .9, t * .78)], 'g_ore', 16), turned(x + r, .07, z + t * .78, [(r * .92, 0), (r * .92, t * .12), (r * .5, t * .15), (r * .2, t * .2)], 'g_dark', 16), box(x + r * .4, x + r * 1.6, z + t * .25, z + t * .48, .07 - r - .012, .07 - r + .004, 'g_page')], 2 * r + .02


def bills(W, H):
    """Four sheets as they were pasted or pinned: a torn corner, lines of print too small to read, a picture that is only shapes."""
    out = []; n = 4; w = W / n
    for i in range(n):
        x0, x1, z0, z1 = i * w - .2 * (i == 0), (i + 1) * w + .2 * (i == 3), -.2, H + .2; out.append(([(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)], [(0, 1, 2, 3)], f'g_bill{i}')); a, b = i * w + .05, (i + 1) * w - .05
        out.append(box(a, b, H * .80, H * .92, -.002, .01, 'g_ink')); out.append(box(a + .03, b - .03, H * .72, H * .75, -.002, .01, 'g_ink'))
        if i % 2: out += [disc((a + b) / 2, H * .50, -.002, .10, .01, 'g_print'), disc((a + b) / 2 + .02, H * .50, -.004, .06, .01, 'g_ink')]
        else: out += [box(a + .05, b - .05, H * .36, H * .66, -.002, .01, 'g_print'), box(a + .12, b - .10, H * .40, H * .55, -.003, .01, 'g_ink')]
        for j in range(5): out.append(box(a + rnd.uniform(0, .03), b - rnd.uniform(0, .10), H * (.08 + j * .05), H * (.095 + j * .05), -.002, .01, 'g_ink'))
    return heap('bills', out)


def goods(W, H):
    out = [back(W, H, 'g_wood', -.2)]; x = -.1
    while x < W:
        w = rnd.uniform(.14, .30); z = 0
        while z < H: t = rnd.uniform(.12, .26); out += [box(x, x + w - .008, z, z + t - .006, rnd.uniform(-.04, .0), .2, 'g_box'), box(x + w * .2, x + w * .75, z + t * .35, z + t * .75, -.045, -.0, 'g_label')]; z += t
        x += w
    return heap('goods', out)


def cornice(W, H, mat):
    out = [back(W, H, mat)]; L = lambda z0, z1, d0, d1: out.append(([(-1, -d0, z0), (W + 1, -d0, z0), (W + 1, -d1, z1), (-1, -d1, z1), (-1, 0, z0), (W + 1, 0, z0), (W + 1, 0, z1), (-1, 0, z1)], [(0, 1, 2, 3), (5, 4, 7, 6), (4, 5, 1, 0), (3, 2, 6, 7)], mat))
    L(-.3, .055, .034, .034); L(.055, .09, .034, .012); L(H - .19, H - .15, .010, .040); L(H - .15, H + .3, .046, .046); n = 8; w = W / n
    for i in range(-1, n + 1):
        out.append(recessed(i * w + .075, (i + 1) * w - .075, .135, H - .225, .012, mat, .02)); c = (i + .5) * w; out += [disc(c, .30, -.024, .072, .02, mat, 8), disc(c, .30, -.036, .035, .02, mat, 12)]
        for a in range(8): out.append(disc(c + .085 * math.cos(a * math.tau / 8), .30 + .085 * math.sin(a * math.tau / 8), -.020, .026, .02, mat, 8))
    m = 48
    for i in range(-2, m + 2): x = i * W / m; out.append(box(x + .016, x + W / m - .016, H - .145, H - .085, -.066, 0, mat))
    return heap('cornice', out)


def stall(W, H, mat):
    out = [back(W, H, mat)]; n = 4; w = W / n
    for i in range(-1, n + 1):
        a, b = i * w, (i + 1) * w; out += [box(a - .06, a + .06, -1, H + 1, -.026, 0, mat), recessed(a + .115, b - .115, .20, H - .15, .014, mat, .045), recessed(a + .19, b - .19, .275, H - .225, .012, mat, .01, -.013)]
    out += [box(-1, W + 1, -1, .13, -.034, 0, mat), box(-1, W + 1, H - .085, H + 1, -.030, 0, mat), box(-1, W + 1, .13, .15, -.027, 0, mat)]; return heap('stall', out)


def door(W, H, mat, glazed):
    out = [back(W, H, mat)]; s, t = .13, .13; mid = .92; out += [box(-1, s, -1, H + 1, -.03, 0, mat), box(W - s, W + 1, -1, H + 1, -.03, 0, mat), box(-1, W + 1, H - t, H + 1, -.029, 0, mat), box(-1, W + 1, -1, .25, -.029, 0, mat), box(-1, W + 1, mid - .09, mid + .09, -.029, 0, mat)]
    out.append(recessed(s + .03, W - s - .03, .29, mid - .13, .018, mat, .05))
    if glazed: out.append(box(s, W - s, mid + .09, H - t, -.001, .0, 'g_night'))
    else: out += [box(W / 2 - .05, W / 2 + .05, mid, H, -.03, 0, mat), recessed(s + .03, W / 2 - .08, mid + .13, H - t - .04, .018, mat, .04), recessed(W / 2 + .08, W - s - .03, mid + .13, H - t - .04, .018, mat, .04)]
    out += [box(s + .02, W - s - .02, .06, .20, -.034, 0, 'g_brass'), box(W - .10, W - .045, mid - .05, mid + .20, -.038, 0, 'g_brass'), disc(W - .072, mid + .02, -.068, .030, .035, 'g_brass', 14)]; return heap('door', out)


def folds(W, H, mat, n, deep, sag=0.0):
    nx, nz = 160, 16; vs = []; s = rnd.random() * 9
    for j in range(nz + 1):
        for i in range(-10, nx + 11): x, z = W * i / nx, -.3 + (H + .6) * j / nz; a = math.tau * n * x / W; vs.append((x, .06 - deep * (math.cos(a + .5 * noise.noise(Vector((x * 2, s, z * .6)))) * .5 + .5) - .5 * deep * noise.noise(Vector((x * 5, s + 4, z * 1.1))) + sag * noise.noise(Vector((x * 1.7, s, z * 1.7))), z))
    m = nx + 21; ob = heap('folds', [(vs, [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(nz) for i in range(m - 1)], mat)]); ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); return ob


def soldier(W, H, mat):
    out = [back(W, H, 'f_lime', .002)]; n = 32; w = W / n
    for i in range(-1, n + 1): d = rnd.uniform(.012, .018); out.append(box(i * w + .005, (i + 1) * w - .005, .008, H * .5 - .005, -d, 0, mat)); d = rnd.uniform(.012, .018); out.append(box(i * w + .005, (i + 1) * w - .005, H * .5 + .005, H - .008, -d, 0, mat))
    return heap('soldier', out)


def tiles(W, H):
    """Small six-sided tiles, white, a dark one in the middle of each flower."""
    out = [back(W, H, 'f_grout')]; r = W / 24 / math.sqrt(3); a, b = r * math.sqrt(3), r * 1.5; rows = round(H / b)
    b = H / rows
    for j in range(-1, rows + 2):
        for i in range(-1, 26):
            x = (i + (.5 if j % 2 else 0)) * a; z = j * b; k = 'f_black' if j % 4 == 0 and i % 4 == (2 if j % 8 else 0) else 'f_white'; m = r * .93; e = [(x + m * math.cos(q), z + m * math.sin(q)) for q in [math.pi / 6 + p * math.pi / 3 for p in range(6)]]; out.append(([(a_, d, b_) for d in (-.006, 0) for a_, b_ in e], [tuple(range(6)), tuple(range(11, 5, -1))] + [((p + 1) % 6, p, 6 + p, 6 + (p + 1) % 6) for p in range(6)], k))
    return heap('tiles', out)


def ceiling(W, H, mat):
    out = [back(W, H, mat)]; n = 4; w = W / n
    for i in range(-1, n + 1):
        for j in range(-1, n + 1): x, z = i * w, j * w; out += [recessed(x + .02, x + w - .02, z + .02, z + w - .02, .014, mat, .035), disc(x + w / 2, z + w / 2, -.028, .07, .02, mat, 20), disc(x + w / 2, z + w / 2, -.038, .035, .02, mat, 12)]
    return heap('ceiling', out)


def looks():
    W = lambda n, c, **k: plainly('g_' + n, c, **k); COL = [(.30, .05, .035), (.42, .30, .10), (.05, .14, .13), (.44, .38, .28), (.07, .11, .22), (.36, .14, .04), (.10, .17, .07), (.50, .44, .34), (.17, .08, .05), (.22, .26, .28)]
    W('wall', (.10, .065, .040), rough=.85); W('wood', (.13, .068, .034), rough=.55); W('haft', (.33, .20, .09), rough=.5); W('dark', (.018, .016, .015), rough=.6, dust=.1); W('night', (.012, .012, .012), rough=.3, dust=0); W('steel', (.30, .30, .29), rough=.35, metal=.6); W('red', (.35, .04, .03), rough=.4); W('rope', (.36, .27, .15), rough=.95); W('ink', (.06, .05, .045), rough=.95, dust=0); W('print', (.32, .10, .07), rough=.95, dust=0)
    W('brass', (.20, .125, .045), rough=.4, metal=.7); W('polish', (.17, .075, .03), rough=.28, vary=.7); W('cloth', (.30, .22, .12), rough=.95); W('lit', (.50, .36, .14), rough=.4); W('china', (.50, .48, .43), rough=.25, cols=[(.52, .50, .45), (.50, .47, .40), (.30, .38, .40), (.52, .50, .45), (.46, .40, .28)]); W('page', (.52, .47, .37), rough=.95, vary=.35); W('leather', 0, rough=.4, cols=[(.13, .055, .026), (.022, .018, .016), (.24, .11, .045), (.09, .035, .02), (.30, .16, .07)])
    W('felt', 0, rough=.95, cols=[(.28, .20, .12), (.05, .042, .036), (.38, .32, .22), (.13, .085, .055), (.20, .19, .175)]); W('glass', 0, rough=.12, dust=.1, cols=[(.03, .10, .035), (.17, .065, .016), (.24, .10, .02), (.06, .07, .05), (.30, .30, .25), (.04, .06, .10)]); W('label', 0, rough=.9, cols=[(.52, .46, .34), (.46, .36, .18), (.38, .08, .05), (.50, .47, .40), (.12, .20, .17)]); W('box', 0, rough=.9, cols=COL); W('tin', 0, rough=.45, cols=COL[::-1]); W('dress', 0, rough=.95, cols=[(.44, .41, .35), (.08, .10, .16), (.27, .055, .045), (.36, .28, .17), (.05, .048, .046), (.16, .22, .21), (.46, .43, .37), (.20, .13, .08)]); W('ore', 0, rough=.8, cols=[(.10, .25, .20), (.32, .19, .07), (.20, .18, .17), (.07, .13, .24), (.40, .36, .30), (.24, .09, .05)])
    for i, c in enumerate([(.50, .43, .29), (.47, .36, .20), (.52, .47, .36), (.40, .42, .36)]):
        k = Look(f'g_bill{i}'); m = k.noise(5, 6); x, y, z = k.xyz(); c = k.shade(c, k.add(.7, k.mul(m, .5))); c = k.mix(c, (.26, .17, .09), k.mul(k.step(.55, .7, k.noise(2.2, 5)), .5)); k.out(c, .95)
    stone('f_lime', (.33, .28, .22), rough=.002); plainly('f_grout', (.10, .085, .07), dust=.0); plainly('f_white', (.42, .40, .35), rough=.35, vary=.4, dust=.25); plainly('f_black', (.05, .05, .05), rough=.35, dust=.25)


def papered(name):
    k = Look(name); x, y, z = k.xyz(); s = k.step(.42, .48, k.do('PINGPONG', k.mul(x, 5.0), .5)); d = k.node('TexVoronoi', {'Vector': k.at((1, 0, 1)), 'Scale': 10.0, 'Randomness': 0.0}, out='Distance'); f = k.step(.34, .28, d); c = k.mix((.30, .27, .17), (.19, .21, .13), s); c = k.mix(c, (.33, .13, .08), k.mul(f, .75)); c = k.shade(c, k.add(.7, k.mul(k.noise(2, 5), .5)))
    c = k.mix(c, (.22, .14, .07), k.mul(k.step(.55, .75, k.noise(1, 4, k.at((3, 3, .5)))), .5)); return k.out(c, .95).name


def gritty(name, tone, scale=45):
    k = Look(name); n, big = k.noise(scale, 4), k.noise(1, 5); d = k.node('TexVoronoi', {'Vector': k.at((1, 0, 1)), 'Scale': float(scale)}, out='Color'); s = k.node('SeparateXYZ', [d]); return k.out(k.shade(tone, k.add(.45, k.mul(s, .6), k.mul(big, .5))), .96, 0.0, k.mul(s, .012), .002).name


def make(only=()):
    sheet = hk.Sheet(2048, 24); bpy.context.scene.render.bake.margin = 0; looks()
    k = Look('knob'); k.out((.12, .08, .035), .4); k = Look('dark'); k.out((.012, .010, .009), .95); SH = lambda f, rows, posts=3: (lambda W, H: fill(W, H, rows, f, posts)); strip = lambda look: (lambda W, H: laps(W, H, 1, look, FLAT, 9, 9))
    todo = {
        'brick': lambda W, H: blocks(W, H, 56, brick('f_brick'), 'f_lime', W / 18, W / 18, .010, .010, True), 'painted': lambda W, H: blocks(W, H, 37 + 1, brick('f_painted', True), 'f_painted', W / 18, W / 18, .008, .009, True),
        'rock': lambda W, H: blocks(W, H, 7, stone('f_rock', (.31, .28, .222), rough=.013, stained=.55), 'f_lime', .42, .95, .045, .02), 'redstone': lambda W, H: blocks(W, H, 4, stone('f_red', (.27, .135, .085), rough=.011, stained=.5), 'f_lime', .36, .7, .04, .016), 'smooth': lambda W, H: blocks(W, H, 2, stone('f_smooth', (.37, .32, .245), rough=.002, stained=.6), 'f_lime', .8, 1.4, .010, .006),
        'walk': lambda W, H: heap('walk', [back(W, H, 'f_grout')] + [box(i * W / 3 + .004, (i + 1) * W / 3 - .004, j * H / 2 + .004, (j + 1) * H / 2 - .004, -.03 - rnd.uniform(0, .006), 0, paving('f_walk')) for i in range(-1, 4) for j in range(-1, 3)]),
        'kerb': lambda W, H: heap('kerb', [back(W, H, 'dark')] + [box(i * W / 2 + .006, (i + 1) * W / 2 - .006, -.2, H + .2, -.03 - rnd.uniform(0, .005), 0, kerbed('f_kerb')) for i in range(-1, 3)]),
        'cornice': lambda W, H: cornice(W, H, pressed('f_tin', .35)), 'stall': lambda W, H: stall(W, H, wood('f_stall', .20, low=.45)), 'sign': strip(wood('f_sign', .30, low=0, dirt=0)), 'signboard': lambda W, H: laps(W, H, 4, wood('f_board', .30, low=0, dirt=0, big=.8), FLAT, 2.9, 2.9, .003),
        'bottles': SH(bottles, 4), 'tins': SH(tins, 5), 'shoes': SH(shoes, 6), 'hats': SH(hats, 6, 2), 'cups': SH(cups, 5), 'jars': SH(jars, 5), 'tools': tools, 'music': music, 'papers': papers, 'clothes': clothes, 'bills': bills, 'goods': goods,
        'paper': lambda W, H: plain(W, H, papered('f_paper')), 'ceiling': lambda W, H: ceiling(W, H, pressed('f_ceil', .1)), 'shopdoor': lambda W, H: door(W, H, wood('f_door', .22, along='z', low=.5), True), 'olddoor': lambda W, H: door(W, H, wood('f_old', .34, along='z', low=.5), False),
        'curtain': lambda W, H: folds(W, H, cloth('f_curtain', stain=.2), 8, .07), 'canvas': lambda W, H: folds(W, H, cloth('f_canvas'), 3, .012, .03), 'soldier': lambda W, H: soldier(W, H, 'f_brick'), 'tiles': tiles, 'boards': lambda W, H: laps(W, H, 11, wood('f_floor', 0, (.16, .095, .05), paint=0, dirt=0), [(0, 0), (.02, 0), (.02, .97), (0, .97)], .8, 1.5, .004),
        'varnish': strip(wood('f_varnish', 0, (.30, .135, .048), paint=0, dirt=0)), 'trim': strip(wood('f_trim', .46, low=0, dirt=0, big=1.3)), 'iron': strip(pressed('f_iron', .55)), 'sill': lambda W, H: laps(W, H, 1, stone('f_sill', (.37, .325, .25), rough=.003, stained=.7), FLAT, .9, 1.4, .008), 'gravel': lambda W, H: plain(W, H, gritty('f_gravel', (.27, .225, .18), 28)),
    }
    if set(todo) != set(FRONTS): raise SystemExit(f'frontpanels.js and fronts.py differ: {set(todo) ^ set(FRONTS)}')
    for name, job in todo.items():
        if only and name not in only: continue
        x, y, w, h, W, H, _ = FRONTS[name]; press(sheet, job(W, H), name, (x, y, w, h), W, H)
    return sheet


if __name__ == '__main__':
    out = hk.args()[0]; hk.reset(); make(os.environ.get('HUB_ONLY', '').split()).write(os.path.join(out, 'fronts'), os.environ.get('HUB_LOOK'))

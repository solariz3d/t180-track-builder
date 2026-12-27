# tools/blender/props_pits/_looks.py: WHAT THE RACE CIRCUIT'S PITS ARE MADE OF, beside the enamel, rubber, glass and wood of ../props_stop/_hands.py: concrete poured against boards, paint rolled on it and
# scuffed by tyres, sheet iron with a wave in it. All of it a building in use for sixty years: swept, painted over, never cleaned at the foot. Wear is in the picture, nothing here is worked out by the hub.
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *


def cast(name, tone=(.36, .325, .27), boards='y', band=None, paint=None, foot=1.2, wet=None, soot=0.0, blocks=False, room=False):
    """Concrete. boards: the axis the shuttering ran along ('x', 'y' up, 'z', or None for a trowelled face). band: k -> 0..1, where it is painted; paint: that colour, or None for the row's own.
    foot: how high the dirt of the ground climbs. wet: k -> 0..1, where water has run. soot: how black the hands and tyres of a workshop have made it. blocks: laid of blocks 40 by 20 cm along the building, painted over. room: a garage's, open at the front: the further in, the less light has ever reached it."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.8, 6), k.noise(5, 6), k.noise(60, 4); op, near, ed = k.open(.7), k.open(.10), k.edge(.012)
    c = k.shade(tone, k.add(.66, k.mul(big, .42), k.mul(mid, .22), k.mul(fine, .10))); h = k.mul(fine, .0008)
    if boards:   # each board took the pour its own way, and left a fin where it met the next
        a, b = {'y': (x, y), 'x': (z, y), 'z': (x, z)}[boards]; across = k.add(a, k.mul(b, 1.0)) if boards != 'x' else z; n = k.mul(across, 1 / .145); one = k.node('TexWhiteNoise', {'W': k.do('FLOOR', n)}, out='Value', noise_dimensions='1D'); f = k.do('ABSOLUTE', k.add(k.do('FRACT', n), -.5))
        grain = k.noise(1, 4, k.at({'y': (55, 55, 2.2), 'x': (2.2, 2.2, 55), 'z': (55, 2.2, 55)}[boards])); fin = k.step(.485, .497, f); c = k.shade(c, k.add(.86, k.mul(one, .20), k.mul(grain, .10), k.mul(fin, -.22))); h = k.add(h, k.mul(one, .0022), k.mul(grain, .0010), k.mul(fin, .0022))
    pits = k.step(.075, .03, k.cells(16)); some = k.step(.52, .66, k.noise(2.6, 3)); c = k.shade(c, k.less(k.mul(pits, some, .45))); h = k.add(h, k.mul(pits, some, -.0035))
    if blocks: off = lambda v: k.do('PINGPONG', v, .5); row = k.do('FLOOR', k.mul(z, 5.0)); cut = k.step(.013, .005, k.do('MINIMUM', k.mul(off(k.mul(z, 5.0)), .2), k.mul(off(k.add(k.mul(y, 2.5), k.mul(k.do('PINGPONG', row, 1.0), .5))), .4))); c = k.shade(c, k.less(k.mul(cut, .30))); h = k.add(h, k.mul(cut, -.006))
    p = 0.0
    if band is not None:   # rolled on by hand, twice; gone at the corners, where wheels rub, and in flakes
        gone = k.step(.535, .575, k.add(k.mul(k.noise(9, 6), .50), k.mul(big, .16), k.mul(ed, .20), k.mul(k.step(.45, 0, z), .10))); on = k.mul(band(k), k.less(gone)); coatc = k.shade(paint or (.48, .48, .48), k.add(.80, k.mul(big, .22), k.mul(mid, .12))); c = k.mix(c, coatc, on); h = k.add(h, k.mul(on, .0006)); p = 0.0 if paint else on
    runs = k.step(.50, .78, k.noise(1, 5, k.at((7, 7, .35)))); up = k.step(.4, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); c = k.shade(c, k.less(k.mul(runs, .34, k.less(up))))
    if wet is not None: w = k.mul(wet(k), k.add(.35, k.mul(k.noise(1, 5, k.at((9, 9, .5))), .9))); c = k.mix(c, k.shade((.10, .085, .070), k.add(.6, k.mul(mid, .7))), k.do('MINIMUM', w, .85))
    c = k.mix(c, k.shade(c, .5), k.mul(k.step(.95, .5, near), .85))   # dark in every corner
    if soot: c = k.mix(c, (.030, .026, .022), k.mul(soot, k.step(.50, .74, k.add(k.mul(k.noise(2.2, 6), .6), k.mul(k.step(1.7, .1, z), .26), k.mul(fine, .10)))))
    low = k.step(foot, 0, z); d = k.mul(k.add(k.mul(low, low, .85), k.mul(up, .22)), k.step(.30, .66, k.add(k.mul(big, .45), k.mul(mid, .5)))); c = k.mix(c, EARTH, k.do('MINIMUM', d, .8)); chip = k.mul(k.step(.58, .63, k.add(k.mul(mid, .6), k.mul(ed, .22))), k.step(.3, .7, ed)); c = k.mix(c, k.shade((.47, .42, .34), k.add(.7, k.mul(fine, .5))), chip)
    keep = k.mul(p, k.less(k.do('MINIMUM', d, .8)), k.less(chip)) if not isinstance(p, float) else 0.0
    if room: c = k.shade(c, inward(k))
    return k.out(k.shade(c, k.add(.26, k.mul(op, .42), k.mul(near, .32))), k.add(.80, k.mul(mid, .10)), keep, k.add(h, k.mul(chip, -.004)), .010).name


def inward(k): return k.add(.42, k.mul(k.step(-11.0, 1.0, k.xyz()[1]), .56))


def floor(name, tone=(.27, .25, .215)):
    """A workshop's floor: smooth concrete, a car's four wheels worn into it, oil where the engine stood, a saw cut across."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.9, 6), k.noise(5, 6), k.noise(70, 4); near = k.open(.25); c = k.shade(tone, k.add(.72, k.mul(big, .35), k.mul(mid, .20)))
    away = lambda a, m: k.do('ABSOLUTE', k.add(a, -m)); lane = k.do('MINIMUM', away(x, -.76), away(x, .76)); c = k.mix(c, (.040, .037, .034), k.mul(k.step(.17, .05, lane), k.step(.30, .62, k.add(k.mul(k.noise(3, 5), .7), k.mul(fine, .25))), .62))
    for cx, cy, r in ((.10, -4.6, .85), (-.30, -6.6, .55), (.55, -9.3, .5), (-1.9, -3.0, .4), (2.3, -7.5, .45)): d = k.do('SQRT', k.add(k.mul(k.add(x, -cx), k.add(x, -cx)), k.mul(k.add(y, -cy), k.add(y, -cy)))); c = k.mix(c, (.018, .015, .012), k.mul(k.step(r, r * .35, k.add(d, k.mul(k.add(mid, -.5), .9))), .88))
    drips = k.mul(k.step(.16, .07, k.cells(4.5)), k.step(.5, .62, k.noise(1.1, 3))); c = k.mix(c, (.022, .019, .016), k.mul(drips, .8)); cut = k.step(.012, .005, k.do('MINIMUM', away(y, -6.0), away(y, -12.0))); c = k.shade(c, k.less(k.mul(cut, .7)))
    dust = k.mul(k.step(-3.2, 0.2, k.add(y, k.mul(k.add(big, -.5), 2.0))), .45); c = k.mix(c, EARTH, dust); return k.out(k.shade(k.shade(c, inward(k)), k.add(.38, k.mul(near, .62))), k.add(.52, k.mul(mid, .22), k.mul(dust, .3)), 0.0, k.add(k.mul(fine, .0004), k.mul(cut, -.005)), .004).name


def iron(name, rust=.8, base=(.40, .39, .365), paint=False, dust=.5, along='y'):
    """Sheet iron laid in lengths: dull zinc, or the row's paint gone thin; red from every lap and nail. along: the way water runs on it, in Blender's axes."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(1.1, 6), k.noise(6, 6), k.noise(70, 4); near, ed = k.open(.09), k.edge(.006); one = k.part(); s = {'y': (9, .5, 9), 'z': (9, 9, .5), 'x': (.5, 9, 9)}[along]; run = k.noise(1, 5, k.at(s, one)); up = k.step(.35, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2))
    c = k.shade((.48, .48, .48) if paint else base, k.add(.62, k.mul(big, .3), k.mul(mid, .16), k.mul(one, .22), k.mul(run, .12))); much = k.add(k.mul(big, .34), k.mul(run, .30), k.mul(mid, .22), k.mul(one, .12), k.mul(ed, .10), k.mul(k.less(near), .16)); line = .70 - .16 * rust; red = k.step(line, line + .06, much); halo = k.step(line - .09, line + .01, much)
    c = k.mix(c, (.27, .17, .105), k.mul(halo, .5)); c = k.mix(c, k.mix(RUST[0], RUST[1], k.step(.3, .7, k.add(k.mul(mid, .5), k.mul(fine, .5)))), k.mul(red, .92)); d = k.mul(up, k.step(.34, .7, k.add(k.mul(big, .5), k.mul(mid, .5))), dust); c = k.mix(c, EARTH, d); keep = k.mul(k.less(red), k.less(d))
    return k.out(k.shade(c, k.add(.38, k.mul(near, .62))), k.add(.46, k.mul(red, .42), k.mul(d, .4)), keep if paint else 0.0, k.mul(red, k.mul(fine, .0008)), .003, 0.0 if paint else k.mul(keep, .45)).name


def canvas(name, stripe=None):
    """Cloth that has been out all summer: the row's paint on it, folds, a line of dirt along each hem."""
    k = Look(name); big, mid, weave = k.noise(1.2, 5), k.noise(6, 5), k.noise(260, 2); near = k.open(.3); fold = k.noise(1, 3, k.at((5, .8, 1.2))); c = k.grey(k.add(.38, k.mul(big, .12), k.mul(mid, .06), k.mul(fold, .08), k.mul(weave, .05))); d = k.mul(k.step(.50, .74, k.add(k.mul(big, .5), k.mul(mid, .5))), .5); c = k.mix(c, (.30, .22, .15), d)
    return k.out(k.shade(c, k.add(.5, k.mul(near, .5))), .92, k.less(d), k.add(k.mul(fold, .018), k.mul(weave, .0004)), .004).name


def ribbed(x0, x1, z0, z1, y, mat, pitch=.076, deep=.018, thick=.0, axis='z', slope=lambda x, z: 0.0):
    """A sheet with a wave in it, its ridges along `axis`; slope(x, z): metres up there. One side; a second sheet a finger under it closes it."""
    n = max(2, round(((x1 - x0) if axis == 'z' else (z1 - z0)) / pitch * 2)); vs, fs = [], []
    for i in range(n + 1):
        t = i / n; w = deep * (.5 if i % 2 else -.5)
        for e in (0, 1): x, z = (x0 + (x1 - x0) * t, (z0, z1)[e]) if axis == 'z' else ((x0, x1)[e], z0 + (z1 - z0) * t); vs.append(P(x, y + slope(x, z) + w, z))
    for i in range(n): a = 2 * i; fs.append((a, a + 1, a + 3, a + 2))
    ob = hk.mesh(vs, fs, mat); up = ob.data.polygons[0].normal.z
    if up < 0: ob.data.flip_normals()
    hk.uv_box(ob); return ob

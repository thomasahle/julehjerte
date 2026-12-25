#!/usr/bin/env python3
"""Draw the paper's figures as TikZ, and check every weave in them.

    python3 figures.py        writes the *.tex files next to this script (needs shapely)

A weave is given by its two families of cuts. Which cuts are visible, which are hidden, and the
colours are computed from them, never drawn by hand; and a figure is only written if its cuts are
disjoint simple arcs between the right sides, with the number of hidden cuts the paper states.
"""
import itertools
import math
import re
from pathlib import Path

import shapely
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

HERE = Path(__file__).resolve().parent
GRID = 1e-7


# ---- lines -------------------------------------------------------------------------------------
def lines(g):
    """The line parts of a geometry."""
    if g.is_empty:
        return []
    if g.geom_type == 'LineString':
        return [g]
    return [l for part in getattr(g, 'geoms', []) for l in lines(part)]


def merged(g):
    ls = [l for l in lines(g) if l.length > 1e-5]
    if not ls:
        return []
    return lines(linemerge(MultiLineString(ls))) if len(ls) > 1 else ls


def op(name, a, b):
    return MultiLineString(lines(getattr(shapely, name)(a, b, grid_size=GRID)))


def ml(*paths):
    return MultiLineString([p if isinstance(p, LineString) else LineString(p) for p in paths])


def circle(x, y, r, a0=0.0, a1=360.0, n=72):
    m = max(2, round(n * abs(a1 - a0) / 360))
    return [(x + r * math.cos(math.radians(a0 + (a1 - a0) * i / m)),
             y + r * math.sin(math.radians(a0 + (a1 - a0) * i / m))) for i in range(m + 1)]


# ---- weaves ------------------------------------------------------------------------------------
class Cuts:
    """The two families as sets of points: a configuration, or a weave."""

    def __init__(self, a, b, size=3.0):
        self.a, self.b, self.size = a, b, size

    @property
    def seen_a(self):
        return op('difference', self.a, self.b)

    @property
    def seen_b(self):
        return op('difference', self.b, self.a)

    @property
    def hidden(self):
        return op('intersection', self.a, self.b)

    def flip(self, band):
        edge = MultiLineString([LineString(Polygon(band).exterior.coords)])
        return Cuts(op('symmetric_difference', self.a, edge), op('symmetric_difference', self.b, edge), self.size)

    def side(self, p):
        s = self.size
        for name, d in (('L', p[0]), ('R', s - p[0]), ('B', p[1]), ('T', s - p[1])):
            if abs(d) < 1e-5:
                return name
        return None

    def arcs(self, family, ends):
        """The family's arcs in order, or None if it is not disjoint simple arcs that pair up the sides."""
        out = merged(family)
        got = []
        for l in out:
            c = list(l.coords)
            if self.side(c[0]) != ends[0]:
                c.reverse()
            if (self.side(c[0]), self.side(c[-1])) != tuple(ends) or not l.is_simple:
                return None
            if any(self.side(p) for p in c[1:-1]):
                return None
            got.append(c)
        if any(LineString(p).distance(LineString(q)) < 1e-6 for p, q in itertools.combinations(got, 2)):
            return None
        i = 0 if ends == 'TB' else 1
        got.sort(key=lambda c: c[0][i] * (1 if i == 0 else -1))
        last = [c[-1][i] * (1 if i == 0 else -1) for c in got]
        return got if last == sorted(last) else None

    def check(self, k, l, hidden=None):
        a, b = self.arcs(self.a, 'TB'), self.arcs(self.b, 'LR')
        assert a is not None and len(a) == k, f'first sheet: {a and len(a)} arcs, wanted {k}'
        assert b is not None and len(b) == l, f'second sheet: {b and len(b)} arcs, wanted {l}'
        n = len(merged(self.hidden))
        assert hidden is None or n == hidden, f'{n} hidden cuts, wanted {hidden}'
        return self

    def strips(self):
        """Every face of the weave with its two strip numbers."""
        s = self.size
        left = [Polygon(c + [(0, 0), (0, s)]) for c in self.arcs(self.a, 'TB')]
        above = [Polygon(c + [(s, s), (0, s)]) for c in self.arcs(self.b, 'LR')]
        net = shapely.union_all([self.a, self.b, box(0, 0, s, s).exterior], grid_size=GRID)
        for face in polygonize(net):
            p = face.representative_point()
            yield face, sum(not g.contains(p) for g in left), sum(not g.contains(p) for g in above)

    def picture(self, phase=0):
        return unary_union([f.buffer(1e-6) for f, a, b in self.strips() if (a + b + phase) % 2])


def solve(edges, chords, k, l, size=3.0):
    """Share a picture's boundary out between the sheets, given where the hidden cuts run."""
    hidden = ml(*chords)
    switches = [Point(c[i]) for c in chords for i in (0, -1)]
    pieces = []  # per edge: its pieces in order, with the family changing at every switch
    for e in edges:
        line = LineString(e)
        closed = line.is_ring
        cuts = sorted(line.project(p) for p in switches if line.distance(p) < 1e-6)
        assert not (closed and len(cuts) % 2), 'a closed edge changes family an even number of times'
        stops = [0.0, *cuts, line.length]
        parts = [shapely.ops.substring(line, u, v) for u, v in zip(stops, stops[1:]) if v - u > 1e-9]
        pieces.append(parts)
    found = None
    for bits in itertools.product((0, 1), repeat=len(edges)):
        fam = ([*chords], [*chords])
        for parts, bit in zip(pieces, bits):
            for i, p in enumerate(parts):
                fam[(i + bit) % 2].append(p)
        w = Cuts(op('union', ml(*fam[0]), ml(*chords) if chords else ml(*fam[0])),
                 op('union', ml(*fam[1]), ml(*chords) if chords else ml(*fam[1])), size)
        try:
            w.check(k, l, len(chords))
        except AssertionError:
            continue
        found = w
        break
    assert found, 'no way to share the boundary out with these hidden cuts'
    seen = op('symmetric_difference', found.a, found.b)
    want = ml(*edges)
    assert seen.difference(want.buffer(1e-4)).is_empty and want.difference(seen.buffer(1e-4)).is_empty, 'another boundary'
    return found


# ---- TikZ --------------------------------------------------------------------------------------
def num(v):
    return f'{round(v, 3) + 0.0:.3f}'.rstrip('0').rstrip('.')


def pt(p):
    return f'({num(p[0])},{num(p[1])})'


def path(coords):
    c = [p[:2] for p in coords]
    if math.dist(c[0], c[-1]) < 1e-6:
        return '--'.join(map(pt, c[:-1])) + '--cycle'
    return '--'.join(map(pt, c))


def tidy(g):
    return g.simplify(1e-4)


def fill(region, style='tint'):
    out = []
    for poly in getattr(region, 'geoms', [region]):
        if poly.is_empty or poly.area < 1e-4:
            continue
        rings = [tidy(poly).exterior, *tidy(poly).interiors]
        out.append(f'\\fill[{style},even odd rule] ' + ' '.join(path(r.coords) for r in rings) + ';')
    return out


def stroke(g, style):
    ls = merged(g) if not isinstance(g, list) else g
    return [f'\\draw[{style}] ' + ' '.join(path(tidy(l).coords) for l in ls) + ';'] if ls else []


def frame(s):
    return [f'\\draw[frame] (0,0) rectangle ({s:g},{s:g});']


def weave(w, phase=0, width=''):
    w_ = f',{width}' if width else ''
    return [*fill(w.picture(phase)), *frame(w.size), *stroke(w.seen_a, 'seenA' + w_),
            *stroke(w.seen_b, 'seenB' + w_), *stroke(w.hidden, 'unseen' + w_)]


def scope(body, x=0.0, y=0.0, extra=''):
    return [f'\\begin{{scope}}[xshift={x:g}cm,yshift={y:g}cm{extra}]', *body, '\\end{scope}']


def label(text, x, y, style='font=\\small'):
    if y <= -.3 and re.match(r'\(|[A-Za-z]|\$3|\$h\^', text):
        style, y = style + ',anchor=base', y - .09  # captions of panels stand on one line
    return [f'\\node[{style}] at ({x:g},{y:g}) {{{text}}};']


def write(name, body, options=''):
    text = '\n'.join(['% made by figures.py: change it there', f'\\begin{{tikzpicture}}[{options}]', *body,
                      '\\end{tikzpicture}', ''])
    (HERE / f'{name}.tex').write_text(text)
    print(f'{name}: {len(text)} bytes')


# ---- the figures -------------------------------------------------------------------------------
def star():
    """A heart from juleflet.dk (Stjerne): the two sheets as cut, the woven heart, its square."""
    s = 3.0
    a_, b_, c_, d_, e_, f_ = (v * s / 100 for v in (15.354, 22.856, 43.107, 35.138, 50, 15.858))
    left = [(a_, s), (a_, s - a_), (b_, s - b_), (d_, s - c_), (f_, e_), (d_, c_), (b_, b_), (a_, a_), (a_, 0)]
    right = [(s - x, y) for x, y in left]
    top = [(s - y, s - x) for x, y in left]  # the same cuts, turned over the diagonal
    low = [(x, s - y) for x, y in top]
    w = Cuts(ml(left, right), ml(top, low), s).check(2, 2, 4)
    lobe = lambda n=40: [(s / 2 + s / 2 * math.cos(math.pi * i / n), s + s / 2 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    lobe_r = [(y, x) for x, y in lobe()]  # from the upper end of the side down
    out = []
    # the sheets, lying as they will in the heart
    sheet = lambda cuts, arch, colour, corner: [
        f'\\filldraw[{colour},draw=black!55] ' + path([*corner, *arch, corner[0]]) + ';', *stroke(ml(*cuts), 'black!75,thick')]
    turn = ',rotate=45'
    out += scope(sheet((left, right), lobe(), 'fill=paper', [(0, 0), (s, 0)]), 0, 0, turn)
    out += scope(sheet((top, low), lobe_r, 'fill=cream', [(0, 0), (0, s)]), 4.55, 0, turn)
    # the heart
    red, all_ = w.picture(0), box(0, 0, s, s)
    heart = [f'\\filldraw[fill=paper,draw=black!55] {path([(0, s), (s, s), *lobe()])}--cycle;',
             f'\\filldraw[fill=cream,draw=black!55] {path([(s, s), (s, 0), *lobe_r[::-1]])}--cycle;',
             *fill(all_, 'cream'), *fill(red, 'paper'), '\\draw[black!55] (0,0) rectangle (3,3);']
    out += scope(heart, 11.9, 0, turn)
    out += scope([*weave(w, 0), *label('$T$', 1.5, 3.3), *label('$B$', 1.5, -.3), *label('$L$', -.3, 1.5),
                  *label('$R$', 3.3, 1.5)], 16.3, .75, ',scale=1.3')
    for t, x in (('(a)', 2.27), ('(b)', 11.9), ('(c)', 18.25)):
        out += label(t, x, -.75)
    write('star', out, 'scale=.62,line join=round')


def model():
    s = 3.0
    w1 = Cuts(ml([(1.8, 3), (1.8, 1.8), (1.2, 1.2), (1.2, 0)]), ml([(0, 1.2), (1.2, 1.2), (1.8, 1.8), (3, 1.8)])).check(1, 1, 1)
    w2 = Cuts(ml([(1.5, 3), (1.5, 0)]), ml([(0, 1.5), (3, 1.5)])).check(1, 1, 0)
    out = scope([*weave(w1, 0), *label('$\\A$', 2.03, 2.68, 'font=\\small,cutA'), *label('$\\B$', .3, 1.42, 'font=\\small,cutB'),
                 *label('$0,0$', .8, 2.2, 'num'), *label('$1,1$', 2.2, .8, 'num'), *label('$1,0$', 2.45, 2.3, 'num'),
                 *label('$0,1$', .55, .6, 'num'), *label('(a)', 1.5, -.35)])
    out += scope([*weave(w2, 0), *label('$0,0$', .75, 2.25, 'num'), *label('$1,1$', 2.25, .75, 'num'),
                  *label('$1,0$', 2.25, 2.25, 'num'), *label('$0,1$', .75, .75, 'num'), *label('(b)', 1.5, -.35)], 4.2)
    bad = Polygon([(0, 0), (1.2, 0), (1.2, 3), (0, 3)], [circle(.6, 1.6, .33)]).union(box(1.8, 0, 3, 3))
    out += scope([*fill(bad), *frame(s), *stroke([LineString([(1.2, 0), (1.2, 3)]), LineString([(1.8, 0), (1.8, 3)]),
                  LineString(circle(.6, 1.6, .33))], 'gamma'), *label('(c)', 1.5, -.35)], 8.4)
    write('model', out, 'scale=1.1,line join=round')


def repair():
    """What the local conditions forbid, and how a small change puts it right (Corollary near)."""
    out = []
    s = 2.0

    def pair(x, before, after, spot, text, r=.42):
        ring = [f'\\draw[black!55,densely dotted,thick] {pt(p)} circle ({r});' for p in spot]
        clip = ['\\begin{scope}', '\\clip (-.02,-.02) rectangle (2.02,2.02);']
        for y, region, marks in ((0, before, ring), (-2.5, after, [])):
            edge = region.boundary.difference(box(0, 0, s, s).exterior.buffer(1e-6))
            out.extend(scope([*clip, *fill(region), *stroke(edge, 'gamma'), *marks, '\\end{scope}', *frame(s)], x, y))
        out.extend(label(text, x + 1, -2.85, 'font=\\footnotesize'))

    q = box(0, 0, s, s)
    cone = lambda c, a0, a1, r=4: Polygon([c, *circle(c[0], c[1], r, a0, a1, 36)]).intersection(q)
    dent = lambda c, r=.27: Polygon(circle(c[0], c[1], r)[:-1])
    # the boundary runs into a corner
    m = cone((0, 2), -60, -20)
    pair(0, m, m.difference(dent((0, 2))), [(0, 2)], '(i) a corner')
    # two edges end at one point of a side
    m = cone((1, 2), -120, -60)
    pair(3.1, m, m.difference(dent((1, 2))), [(1, 2)], '(i) two ends at a point')
    # six pieces at a point
    m = unary_union([cone((1, 1), a, a + 60) for a in (0, 120, 240)])
    pair(6.2, m, m.difference(dent((1, 1))), [(1, 1)], '(ii) six pieces')
    # a side reached too often
    m = Polygon([(.5, 2), (.5, 1.2), (0, 1.2), (0, 0), (2, 0), (2, 1.2), (1.5, 1.2), (1.5, 2)])
    pair(9.3, m, unary_union([m.difference(dent((1, 0)))]), [], '(iii) unequal sides')
    out += label('before', -.35, 1, 'font=\\small,rotate=90') + label('after', -.35, -1.5, 'font=\\small,rotate=90')
    write('repair', out, 'scale=1,line join=round')


def example():
    """The proof on one picture: an island beside a cross."""
    s, (cx, cy) = 6.0, (3.4, 2.6)
    ring = lambda a0, a1: circle(1.5, 4.3, .75, a0, a1, 72)
    p, q = ring(45, 45.001)[0], ring(-20, -19.999)[0]
    a = [(cx, 6), (cx, 4.9), p, *ring(45, -20)[1:-1], q, (cx, 3.9), (cx, cy), (2.4, cy), (cx, 1.7), (cx, 1.3), (4.4, cy),
         (5.1, cy), (cx, .7), (cx, 0)]
    island = ring(45, -20) + ring(-20, -315)[1:]
    gamma = ml([(cx, 6), (cx, 0)], [(0, cy), (s, cy)], island)
    start = Cuts(ml(a), op('symmetric_difference', gamma, ml(a)), s)
    parts = merged(start.b)
    loops = [l for l in parts if l.is_ring]
    assert len(merged(start.a)) == 1 and len(parts) == 2 and len(loops) == 1, 'wanted one arc and one loop'
    on = lambda t: (q[0] + (cx - q[0]) * t, q[1] + (3.9 - q[1]) * t)
    band = [on(.2), on(.45), (2.15, cy), (1.75, cy)]
    end = start.flip(band).check(1, 1)
    picture = unary_union([box(cx, cy, s, s), box(0, 0, cx, cy), Polygon(island)])
    assert end.picture(0).symmetric_difference(picture).area < 1e-3, 'the picture changed'
    n0, n1 = len(merged(start.hidden)), len(merged(end.hidden))
    print('example: hidden cuts', n0, '->', n1)
    out, grey = [], stroke(gamma, 'black!45,semithick')
    out += scope([*fill(picture), *frame(s), *stroke(gamma, 'gamma'), *label('(a) the picture', 3, -.8, 'font=\\footnotesize')], 0)
    out += scope([*fill(picture), *frame(s), *grey, *stroke(start.seen_a, 'seenA'), *stroke(start.hidden, 'unseen'),
                  *label('(b) the first sheet', 3, -.8, 'font=\\footnotesize')], 6.95)
    out += scope([*fill(picture), *frame(s), f'\\fill[black!30] {path([*band, band[0]])};', *stroke(start.seen_b, 'seenB'), *stroke(start.hidden, 'unseen'),
                  *label('$D$', 1.72, 3.2, 'font=\\scriptsize'), *label('$\\gamma$', .52, 4.75, 'font=\\small'),
                  *label('(c) what is left over', 3, -.8, 'font=\\footnotesize')], 13.9)
    out += scope([*weave(end), *label('(d) after one merge', 3, -.8, 'font=\\footnotesize')], 20.85)
    write('example', out, 'scale=.545,line join=round')
    return n0, n1


def surgery():
    """The tool at a switch, and a walk through two faces followed by a merge."""
    out = []
    dark = '\\fill[black!18] '
    # the tool
    before = Cuts(ml([(0, 1), (1.2, 1), (1.2, 2.3)]), ml([(2.4, 1), (1.2, 1), (1.2, 2.3)]))
    band = [(.45, 1), (.45, .3), (1.95, .3), (1.95, 1), (1.6, 1), (1.6, .62), (.8, .62), (.8, 1)]
    after = before.flip(band)
    show = lambda c: [*stroke(c.seen_a, 'seenA'), *stroke(c.seen_b, 'seenB'), *stroke(c.hidden, 'unseen')]
    names = [*label('$h$', 1.42, 1.95), *label('$U$', .45, 1.75)]
    out += scope([dark + path([*band, band[0]]) + ';', *show(before), *names, *label('$p$', 1.02, 1.2),
                  *label('$f_a$', .1, .78, 'font=\\small,cutA'), *label('$f_b$', 2.35, .78, 'font=\\small,cutB'), *label('(a) at a switch: before', 1.2, -.4, 'font=\\footnotesize')], .6)
    out += scope([*show(after), *names, *label('after', 1.2, -.4, 'font=\\footnotesize')], 5.1)
    # the walk
    h = 2.3
    c0 = Cuts(ml([(1.2, 0), (1.2, h)], [(2.4, 0), (2.4, h)]), ml([(0, 0), (0, h)], [(3.6, 0), (3.6, h)]))
    c1 = c0.flip([(0, .55), (1.2, .55), (1.2, 1.45), (0, 1.45)]).flip([(1.2, .7), (2.4, .7), (2.4, 1.3), (1.2, 1.3)])
    side = [(2.4, 1.75), (3.0, 1.75), (3.0, .85), (2.4, .85), (2.4, 1.05), (2.8, 1.05), (2.8, 1.5), (2.4, 1.5)]
    c2 = c1.flip(side)
    c3 = c2.flip([(3.0, 1.1), (3.6, 1.1), (3.6, 1.45), (3.0, 1.45)])
    ends = lambda c: sorted(tuple(sorted((round(l.coords[0][0], 1), round(l.coords[-1][0], 1)))) for l in merged(c.b))
    assert ends(c0) == ends(c1) == ends(c2) == [(0, 0), (3.6, 3.6)], 'the swaps join nothing'
    assert ends(c3) == [(0, 3.6), (0, 3.6)], 'the merge joins the two curves'
    assert len(merged(c3.a)) == 2
    tags = [*label('$\\beta_1$', 0, h + .22, 'font=\\small,cutB'), *label('$\\beta_2$', 3.6, h + .22, 'font=\\small,cutB'),
            *label('$x_1$', 1.2, h + .22, 'font=\\small,cutA'), *label('$x_2$', 2.4, h + .22, 'font=\\small,cutA')]
    foot = lambda t: label(t, 1.8, -.4, 'font=\\footnotesize')
    join = [(3.0, 1.1), (3.6, 1.1), (3.6, 1.45), (3.0, 1.45), (3.0, 1.1)]
    out += scope([*show(c0), '\\draw[black!70,thick,dotted] (0,1)--(3.6,1);', *tags, *label('$\\rho$', .6, 1.2),
                  *[t for i in range(3) for t in label(f'$U_{i}$', .6 + 1.2 * i, .3, 'font=\\scriptsize,black!70')],
                  *foot('(b) the path')], 9.9, 0)
    out += scope([*tags, dark + path([*side, side[0]]) + ';', *show(c1), *label('$D\'$', 3.24, 1.62, 'font=\\scriptsize'),
                  *foot('(c) after walking')], 0, -3.7)
    out += scope([*tags, dark + path(join) + ';', *show(c2), *foot("(d) after the swap of $D'$")], 4.95, -3.7)
    out += scope([*tags, *show(c3), *foot('(e) after the merge')], 9.9, -3.7)
    write('surgery', out, 'line join=round')


def pairing():
    """Joining the arcs at L_j and R_j."""
    out = []
    # pairing
    s = 2.3
    out += scope([*frame(s), *label('$L_j$', -.25, 1.5), *label('$R_j$', s + .27, 1.5), *label('$x$', .75, -.2), *label('$y$', 1.55, -.2),
                  '\\draw[seenB] (0,1.5) .. controls (.8,1.5) and (.75,.9) .. (.75,0) (2.3,1.5) .. controls (1.5,1.5) and (1.55,.9) .. (1.55,0);',
                  '\\draw[cutB!55,thick] (0,2) -- (2.3,2);', '\\draw[black!70,thick,dotted] (.6,1.2)--(1.7,1.2);',
                  *label("$\\omega'$", .33, .9, 'font=\\small,cutB'), *label('$\\omega$', 1.95, .9, 'font=\\small,cutB'),
                  *label('before', 1.15, -.65, 'font=\\footnotesize')])
    out += scope([*frame(s), *label('$L_j$', -.25, 1.5), *label('$R_j$', s + .27, 1.5), *label('$x$', .75, -.2), *label('$y$', 1.55, -.2),
                  '\\draw[cutB!55,thick] (0,2) -- (2.3,2);',
                  '\\draw[seenB] (0,1.5) .. controls (.7,1.5) and (.6,1.32) .. (1.15,1.32) .. controls (1.7,1.32) and (1.6,1.5) .. (2.3,1.5)'
                  ' (.75,0) .. controls (.75,.7) and (.8,1.02) .. (1.15,1.02) .. controls (1.5,1.02) and (1.55,.7) .. (1.55,0);',
                  *label('after', 1.15, -.65, 'font=\\footnotesize')], 4.4)
    write('pairing', out, 'line join=round')


def gallery():
    """A weave with the fewest hidden cuts for each picture of the table."""
    cross = lambda x, y, s=3: [[(x, s), (x, y)], [(x, y), (x, 0)], [(0, y), (x, y)], [(x, y), (s, y)]]
    grid = [[(x, y0), (x, y1)] for x in (1, 2) for y0, y1 in ((0, 1), (1, 2), (2, 3))]
    grid += [[(y, x) for x, y in e] for e in grid]
    X, Y = 2.2, .8
    on = lambda r, deg, x=1.1, y=1.9: (x + r * math.cos(math.radians(deg)), y + r * math.sin(math.radians(deg)))
    loop = lambda x, y, r, deg=0: circle(x, y, r, deg, deg + 360)
    # concentric rings: hidden cuts at right angles from ring to ring
    r1, r2, r3 = .8, .5, .2
    rings = [loop(1.1, 1.9, r, 7.5) for r in (r1, r2, r3)]
    snap = lambda r, deg: on(r, deg)  # 72-gons starting at 7.5 degrees have corners at every 5
    def ringpt(r, deg):
        c = Point(on(r, deg)); l = LineString(loop(1.1, 1.9, r, 7.5))
        q = l.interpolate(l.project(c)); return (q.x, q.y)
    P = ringpt
    # a necklace of three beads, with a pearl
    knots = [on(.55, a) for a in (30, 150, 270)]
    def bow(p, q, bulge):
        # a round arc from p to q; bulge is how far its middle is moved away from the centre of the necklace
        (x0, y0), (x1, y1) = p, q
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        d = math.hypot(mx - 1.1, my - 1.9); ux, uy = (mx - 1.1) / d, (my - 1.9) / d
        half = math.dist(p, q) / 2
        R = (half ** 2 + bulge ** 2) / (2 * abs(bulge)); sg = 1 if bulge > 0 else -1
        ox, oy = mx + ux * (bulge - sg * R), my + uy * (bulge - sg * R)
        a0, a1 = math.atan2(y0 - oy, x0 - ox), math.atan2(y1 - oy, x1 - ox)
        am = math.atan2(my + uy * bulge - oy, mx + ux * bulge - ox)
        span = (a1 - a0) % (2 * math.pi)
        if (am - a0) % (2 * math.pi) > span:
            span -= 2 * math.pi
        return [p, *[(ox + R * math.cos(a0 + span * i / 24), oy + R * math.sin(a0 + span * i / 24)) for i in range(1, 24)], q]
    beads = [bow(knots[i], knots[(i + 1) % 3], b) for i in range(3) for b in (.52, .05)]
    pearl = loop(1.1, 1.9, .13, 7.5)
    near = lambda line, p: (lambda l: (lambda q: (q.x, q.y))(l.interpolate(l.project(Point(p)))))(LineString(line))
    # outer arcs are beads[0], [2], [4] (top, lower left, lower right); inner arcs [1], [3], [5]
    neck_ch = [[near(beads[2], (.4, 1.3)), (near(beads[2], (.4, 1.3))[0], Y)], [near(beads[4], (2, 1.6)), (X, near(beads[4], (2, 1.6))[1])]]
    pearl_ch = [[near(beads[i], (1.1, 1.9)), near(pearl, near(beads[i], (1.1, 1.9)))] for i in (1, 3, 5)]
    isl = [(.6, 1.35), (.6, 2.45), (1.65, 2.45), (1.65, 1.35)]
    r = .27
    chain = [[(.6, 1.35 - r), (.6, Y)], [(.6, 1.35 + r), (.6, 2.45 - r)], [(.6 + r, 2.45), (1.65 - r, 2.45)],
             [(1.65, 2.45 - r), (1.65, 1.35 + r)], [(1.65 + r, 1.35), (X, 1.35)]]
    plus = [[(0, 2), (1, 2), (1, 3)], [(2, 3), (2, 2), (3, 2)], [(3, 1), (2, 1), (2, 0)], [(0, 1), (1, 1), (1, 0)]]
    plus_ch = [[(.4, 1), (1, .4)], [(.75, 1), (.75, 2)], [(1, 1), (2, 2)], [(1, .75), (2, .75)]]
    todo = [
        ('Cross', cross(1.5, 1.5), [], 1, 1, 0),
        ('$3\\times3$ checkerboard', grid, [], 2, 2, 0),
        ('Diagonal band', [[(1.8, 3), (1.8, 1.8), (3, 1.8)], [(0, 1.2), (1.2, 1.2), (1.2, 0)]], [[(1.2, 1.2), (1.8, 1.8)]], 1, 1, 1),
        ('Island beside a cross', [*cross(X, Y), loop(1.1, 1.9, .55)], [[(1.1, 1.35), (1.1, Y)], [(1.65, 1.9), (X, 1.9)]], 1, 1, 2),
        ('Plus sign', plus, plus_ch, 2, 2, 4),
        ('Necklace with a pearl', None, None, 1, 1, 4),
        ('Four islands', [*cross(X, Y), *[loop(x, y, r) for x, y in isl]], chain, 1, 1, 5),
        ('Three rings', [*cross(X, Y), *rings],
         [[P(r1, 270), (P(r1, 270)[0], Y)], [P(r1, 0), (X, P(r1, 0)[1])], [P(r1, 315), P(r2, 315)], [P(r1, 135), P(r2, 135)],
          [P(r2, 45), P(r3, 45)], [P(r2, 225), P(r3, 225)]], 1, 1, 6),
    ]
    out = []
    for i, (name, edges, chords, k, l, h) in enumerate(todo):
        if edges is None:
            for pair in itertools.combinations(pearl_ch, 2):
                try:
                    w = solve([*cross(X, Y), *beads, pearl], [*neck_ch, *pair], k, l)
                    break
                except AssertionError:
                    w = None
            assert w, 'no weave for the necklace'
        else:
            w = solve(edges, chords, k, l)
        w.check(k, l, h)
        # white in the top left corner, except where that hides an island
        out += scope([*weave(w, 0, 'line width=1pt'), *label(name, 1.5, -.32, 'font=\\footnotesize'),
                      *label(f'$h^*={h}$', 1.5, -.72, 'font=\\footnotesize')], 3.65 * (i % 4), -4.35 * (i // 4))
    write('gallery', out, 'scale=.98,line join=round')


def comb():
    """Smoothings of a crossing, the tree of white faces, and the comb it gives."""
    out = []
    # one crossing, kept and smoothed
    keep = Cuts(ml([(.75, 1.5), (.75, 0)]), ml([(0, .75), (1.5, .75)]), 1.5).check(1, 1, 0)
    d, m = .22, .75
    s1 = Cuts(ml([(m, 1.5), (m, m + d), (m - d, m), (m - d, m), (m, m - d), (m, 0)]), ml([(0, m), (1.5, m)]), 1.5)
    up = Cuts(ml([(m, 1.5), (m, m + d), (m + d / 2, m + d / 2), (m - d / 2, m - d / 2), (m, m - d), (m, 0)]),
              ml([(0, m), (m - d, m), (m - d / 2, m - d / 2), (m + d / 2, m + d / 2), (m + d, m), (1.5, m)]), 1.5).check(1, 1, 1)
    dn = Cuts(ml([(m, 1.5), (m, m + d), (m - d / 2, m + d / 2), (m + d / 2, m - d / 2), (m, m - d), (m, 0)]),
              ml([(0, m), (m - d, m), (m - d / 2, m + d / 2), (m + d / 2, m - d / 2), (m + d, m), (1.5, m)]), 1.5).check(1, 1, 1)
    for i, c in enumerate((keep, up, dn)):
        out += scope(weave(c), 0, 2.55 - 1.85 * i * .98)
    out += label('(a)', .75, -1.45)
    # the checkerboard and the tree
    n, s = 4, 5.0
    white_joins = {(1, 4), (4, 4), (2, 3), (1, 1), (4, 1)}
    cells = [box(i, j, i + 1, j + 1) for i in range(5) for j in range(5) if (i + j) % 2]
    tree, dual = [], []
    for x in range(1, 5):
        for y in range(1, 5):
            falling = (x + y) % 2 == 1  # the white pair lies upper left and lower right
            w = ((x - .5, y + .5), (x + .5, y - .5)) if falling else ((x - .5, y - .5), (x + .5, y + .5))
            if (x, y) in white_joins:
                tree.append(w)
    # check: white faces, those on the side of the square counted as one, joined by a spanning tree
    node = lambda p: 'out' if min(p) < 1 or max(p) > 4 else p
    seen = {}
    def root(v):
        while seen.setdefault(v, v) != v:
            v = seen[v]
        return v
    for p, q in tree:
        a, b = root(node(p)), root(node(q))
        assert a != b, 'a circle of white faces'
        seen[a] = b
    inner = [(i + .5, j + .5) for i in range(1, 4) for j in range(1, 4) if (i + j) % 2 == 0]
    assert len({root(v) for v in [*inner, 'out']}) == 1 and len(tree) == len(inner)
    body = [*[f for c in cells for f in fill(c)], *frame(s)]
    body += ['\\draw[black!35,thin] ' + ' '.join(f'({i},0)--({i},5) (0,{i})--(5,{i})' for i in range(1, 5)) + ';']
    body += ['\\draw[line width=1.6pt,black!80] ' + ' '.join(f'{pt(p)}--{pt(q)}' for p, q in tree) + ';']
    for i in range(5):
        for j in range(5):
            if (i + j) % 2 == 0:
                p = (i + .5, j + .5)
                body.append(f'\\filldraw[black!80,fill={"white" if node(p) == "out" else "black!80"},thick] {pt(p)} circle (.13);')
    out += scope([*body, *label('(b)', 2.5, -.55)], 2.6, -.8)
    # the weave
    d = .28
    A, B = [], []
    for x in range(1, 5):
        c = [(x, 5)]
        for y in range(4, 0, -1):
            falling = (x + y) % 2 == 1
            white = (x, y) in white_joins
            # the hidden cut runs across the joined pair
            sg = -1 if falling == white else 1   # -1: from upper right to lower left ... as a sign of x at the upper end
            sg = 1 if (falling == white) else -1
            c += [(x, y + d), (x + sg * d / 2, y + d / 2), (x - sg * d / 2, y - d / 2), (x, y - d)]
        A.append(c + [(x, 0)])
    for y in range(1, 5):
        c = [(0, y)]
        for x in range(1, 5):
            falling = (x + y) % 2 == 1
            white = (x, y) in white_joins
            sg = 1 if (falling == white) else -1
            c += [(x - d, y), (x - d / 2, y - sg * d / 2), (x + d / 2, y + sg * d / 2), (x + d, y)]
        B.append(c + [(5, y)])
    w = Cuts(ml(*A), ml(*B), s).check(4, 4, 16)
    pic = w.picture(0)
    assert pic.geom_type == 'Polygon' and not pic.interiors, 'the black faces are not one disc'
    whites = box(0, 0, s, s).difference(pic)
    assert all(g.intersection(box(0, 0, s, s).exterior).length > .1 for g in whites.geoms if g.area > 1e-3), 'a white piece is cut off'
    out += scope([*weave(w, 0, 'line width=1pt'), *label('(c)', 2.5, -.55)], 8.6, -.8)
    write('comb', out, 'scale=.86,line join=round')


def gadget():
    """The graph X, with its diamond, and a Hamilton path between each two terminals."""
    ring = ['000', '010', '011', '111', '101', '100']
    pos = {v: (math.cos(math.radians(90 + 60 * i)), math.sin(math.radians(90 + 60 * i))) for i, v in enumerate(ring)}
    pos['110'] = (0, 0)
    a, b = pos['000'], pos['100']
    n = ((a[0] + b[0]), (a[1] + b[1])); ln = math.hypot(*n); n = (n[0] / ln, n[1] / ln)
    at = lambda t, off=0: (a[0] + (b[0] - a[0]) * t + off * n[0], a[1] + (b[1] - a[1]) * t + off * n[1])
    pos.update(d1=at(.2, .1), d2=at(.5, .36), d3=at(.5, -.1), d4=at(.8, .1))
    E = [('000', '010'), ('010', '011'), ('011', '111'), ('111', '101'), ('101', '100'), ('110', '010'), ('110', '111'),
         ('110', '100'), ('000', 'd1'), ('d1', 'd2'), ('d1', 'd3'), ('d2', 'd3'), ('d2', 'd4'), ('d3', 'd4'), ('d4', '100')]
    has = {frozenset(e) for e in E}
    D = ['d1', 'd2', 'd3', 'd4']
    paths = [['000', *D, '100', '101', '111', '110', '010', '011'], ['000', *D, '100', '110', '010', '011', '111', '101'],
             ['011', '010', '000', *D, '100', '110', '111', '101']]
    term = ('000', '011', '101')
    degree = {v: sum(v in e for e in E) for v in pos}
    assert all(d == (2 if v in term else 3) for v, d in degree.items())
    for p in paths:
        assert sorted(p) == sorted(pos) and all(frozenset(e) in has for e in zip(p, p[1:])), p
        assert p[0] in term and p[-1] in term
    # every Hamilton path between two terminals uses the edge into the diamond
    nb = {v: [w for e in E if v in e for w in e if w != v] for v in pos}
    def walk(p):
        if len(p) == len(pos):
            if p[-1] in term:
                yield p
            return
        for w in nb[p[-1]]:
            if w not in p:
                yield from walk([*p, w])
    every = [p for t in term for p in walk([t])]
    assert every and all(frozenset(('000', 'd1')) in {frozenset(e) for e in zip(p, p[1:])} for p in every)
    print('gadget: Hamilton paths between terminals', len(every) // 2)
    out = []
    for i, p in enumerate([None, *paths]):
        body = []
        for v in term:
            x, y = pos[v]
            body.append(f'\\draw[black!45,thick] {pt((x, y))}--{pt((1.45 * x, 1.45 * y))};')
        body.append('\\draw[black!45,thick] ' + ' '.join(f'{pt(pos[u])}--{pt(pos[v])}' for u, v in E) + ';')
        if p:
            x0, y0 = pos[p[0]]; x1, y1 = pos[p[-1]]
            body.append('\\draw[cutA,line width=1.7pt] ' + '--'.join(pt(q) for q in [(1.45 * x0, 1.45 * y0), *[pos[v] for v in p], (1.45 * x1, 1.45 * y1)]) + ';')
        body += [f'\\fill {pt(pos[v])} circle (.055);' for v in pos]
        if not p:
            for v in ring + ['110']:
                x, y = pos[v]
                spot = {'000': (-.27, 1.12), '110': (0, -.2), '011': (-.62, -.38), '101': (.62, -.38)}.get(v, (1.3 * x, 1.2 * y))
                body += label(f'${v}$', *spot, 'font=\\scriptsize')
            body += ['\\draw[paper,line width=1.7pt] ' + f'{pt(pos["000"])}--{pt(pos["d1"])};', *label("$e'$", .02, .78, 'font=\\scriptsize,paper')]
        out += scope([*body, *label('(' + 'abcd'[i] + ')', 0, -1.55)], 3.35 * i)
    write('gadget', out, 'scale=1.12,line join=round,line cap=round')


def sides():
    """The free choice at an edge of the matching, and how the two families meet on e."""
    out = []
    m, z, w = (0, 0), [(-1.1, 1), (-1.1, -1)], [(1.1, 1), (1.1, -1)]
    tri = f'\\fill[tint] {path([m, *z, m])} {path([m, *w, m])};'
    off = .05
    for i, (p, q) in enumerate((('cutA', 'cutB'), ('cutB', 'cutA'))):
        # at z the family q turns back at the midpoint and p runs straight on; at w the other way round
        body = [tri, f'\\draw[{q},line width=1.3pt] {pt(z[1])}--(0,0)--{pt(z[0])};', f'\\draw[{p},line width=1.3pt] {pt(z[1])}--{pt(z[0])};',
                f'\\draw[{p},line width=1.3pt] {pt(w[1])}--(0,0)--{pt(w[0])};', f'\\draw[{q},line width=1.3pt] {pt(w[1])}--{pt(w[0])};',
                '\\fill (0,0) circle (.06);', *[f'\\fill {pt(v)} circle (.06);' for v in (*z, *w)],
                *label('$\\Delta_z$', -.72, 0, 'font=\\footnotesize'), *label('$\\Delta_w$', .74, 0, 'font=\\footnotesize'),
                '\\draw[black!60,->] (-1.45,-.6)--(-1.45,.6);', '\\draw[black!60,->] (1.45,-.6)--(1.45,.6);']
        if i == 0:
            body += label('$C$', -1.68, 0, 'font=\\footnotesize') + label('$C$', 1.68, 0, 'font=\\footnotesize') + label('(a) one choice', 0, -1.6)
        else:
            body += label('the other', 0, -1.6)
        out += scope(body, 3.9 * i)
    for i, flip in enumerate((True, False)):
        lo, hi = [(-.8, -1), (.8, -1)], [(-.8, 1), (.8, 1)]
        up = (hi[1], hi[0]) if flip else (hi[0], hi[1])
        body = [f'\\fill[tint] {path([m, *lo, m])} {path([m, *hi, m])};',
                f'\\draw[cutA,line width=1.3pt] {pt(lo[0])}--(0,0)--{pt(up[0])};', f'\\draw[cutB,line width=1.3pt] {pt(lo[1])}--(0,0)--{pt(up[1])};',
                '\\fill (0,0) circle (.06);', *label('$\\Delta_x$', 0, -.72, 'font=\\footnotesize'), *label('$\\Delta_y$', 0, .74, 'font=\\footnotesize'),
                *label('(b) crossing at $e$' if flip else 'only touching', 0, -1.6)]
        out += scope(body, 7.3 + 2.9 * i)
    write('sides', out, 'line join=round')


def chain():
    """Three copies of a picture along the diagonal."""
    q, s, c = 3, 6.0, 1.1
    at = [(.75 + 1.7 * i, 6 - .75 - c - 1.7 * i) for i in range(q)]
    mid = c / 2
    A, B = [(at[0][0] + mid, 6)], [(0, at[0][1] + mid)]
    boxes = []
    for i, (x, y) in enumerate(at):
        top, bottom, left, right = (x + mid, y + c), (x + mid, y), (x, y + mid), (x + c, y + mid)
        first, second = (A, B) if i % 2 == 0 else (B, A)
        first += [top, bottom]
        second += [left, right]
        if i + 1 < q:
            nx, ny = at[i + 1]
            first.append((bottom[0], ny + mid))
            second.append((nx + mid, right[1]))
        boxes.append((x, y))
    A.append((at[-1][0] + mid, 0)); B.append((6, at[-1][1] + mid))
    w = Cuts(ml(A), ml(B), s).check(1, 1, 0)
    body = [*fill(w.picture(0)), *frame(s), *stroke(w.a, 'seenA'), *stroke(w.b, 'seenB')]
    for i, (x, y) in enumerate(boxes):
        body += [f'\\filldraw[fill=white,draw=black!70,thick] {pt((x, y))} rectangle {pt((x + c, y + c))};',
                 *label('$M$', x + mid, y + mid, 'font=\\footnotesize')]
    body += label('$T$', at[0][0] + mid, 6.3) + label('$L$', -.3, at[0][1] + mid) + label('$B$', at[-1][0] + mid, -.32) + label('$R$', 6.3, at[-1][1] + mid)
    write('chain', body, 'scale=.72,line join=round')


if __name__ == '__main__':
    for f in (star, model, repair, example, surgery, pairing, gallery, comb, gadget, sides, chain):
        f()

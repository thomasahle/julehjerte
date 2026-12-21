/**
 * The guide's drawings ("Sådan gør du"), as the shapes a pen would draw. The
 * paper is drawn as paper: folded sheets show both layers, a strip is a loop
 * with an opening, and everything lies on a table seen a little from the side.
 */
import { Sketch, camera, turned, moved, type Drawing, type Fill, type Line, type Pt, type Pt3 } from './sketch.ts';

const range = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const rect = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;

/** A half as the template prints it, `w` wide: square below, rounded on top, the fold at y = 0. */
const half = (w: number) => `M${-w / 2} 0V${-w}A${w / 2} ${w / 2} 0 0 1 ${w / 2} ${-w}V0`;
/** The two inner lines of that half, from the fold to where the round top begins. */
const inner = (w: number) => `M${-w / 6} 0V${-w}M${w / 6} 0V${-w}`;

/** The template of a half on its sheet, the fold line dashed: printed, or `drawn` by hand. */
function template(s: Sketch, w: number, drawn = false) {
	s.path(half(w) + inner(w), 'none', drawn ? 'thin' : 'print');
	s.path(`M${-w / 2 - 4} 0H${w / 2 + 4}`, 'none', drawn ? 'dash' : 'print-dash');
}

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
	`M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;

/**
 * A pair of scissors cutting, the pivot at the origin and the tips towards -y, opened by `open` degrees.
 * One blade goes `under` the paper: draw that before the paper, and the rest `over` it afterwards.
 */
function scissors(s: Sketch, open: number, part: 'under' | 'over') {
	// Right-handed: seen from above, the blade to the right of the cut is the one on top.
	for (const side of [-1, 1]) {
		const at = (points: string) => points.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${+(Number(x) * side).toFixed(2)} ${y}`);
		s.with(turned((side * open) / 2), () => {
			// One blade: a straight edge, a curved back and the ground face between them.
			const blade = () => {
				s.path(at('M0,-54C3.4,-42 5.6,-22 5,-5L4.2,5L-3.6,7L-1.6,-4Z'), 'steel');
				s.path(at('M0.2,-49L1.5,-7'), 'none', 'thin');
			};
			// Across the pivot its handle, one piece from the neck round the finger hole.
			const handle = () =>
				s.path(
					at('M3.8,3C2.2,10 -1.2,15 -2,24C-1.6,35 -4.4,45.5 -12,46.5C-20.5,47.5 -24.6,39 -23.4,29.5C-22.2,20.5 -14,16 -9.6,11.5C-7.4,9 -6,6.4 -5,2.4Z') +
						at('M-6.6,24C-6.4,32 -8.4,40.4 -12.6,40.8C-17.2,41.2 -19.2,35.6 -18.4,30C-17.6,24.4 -13.4,20 -10.4,18.8C-8,18 -6.7,20.4 -6.6,24Z'),
					'handle'
				);
			if (part === 'under') {
				if (side === -1) blade();
				return;
			}
			handle();
			if (side === 1) blade();
		});
	}
	if (part === 'over') {
		s.path(ellipse(0, 0, 2.3, 2.3), 'white', 'thin');
		s.path('M-1.2 0.9L1.2 -0.9', 'none', 'thin');
	}
}

/** A paper clip over an edge at the origin, its long side towards +y. */
function paperclip(s: Sketch) {
	s.path('M-2 -3V9A2.6 2.6 0 0 0 3.2 9V-4.5A3.9 3.9 0 0 0 -4.6 -4.5V11', 'none', 'thin');
}

/** A pencil standing on its point at the origin, leaning towards -y. */
function pencil(s: Sketch) {
	s.path(rect(-2.8, -60, 2.8, -9), 'handle');
	s.path('M0 -60V-9', 'none', 'thin');
	s.path('M-2.8 -9L-1 -3.2H1L2.8 -9Z', 'white-shade');
	s.path('M-1 -3.2L0 0L1 -3.2Z', 'dark');
	s.path(rect(-2.8, -65, 2.8, -60), 'red');
}

/** A tablet lying on the table, its screen lit and empty. */
function tablet(s: Sketch, see: ReturnType<typeof camera>) {
	const body = (x: number, y: number, r: number) =>
		`M${-x + r} ${-y}H${x - r}A${r} ${r} 0 0 1 ${x} ${-y + r}V${y - r}A${r} ${r} 0 0 1 ${x - r} ${y}H${-x + r}A${r} ${r} 0 0 1 ${-x} ${y - r}V${-y + r}A${r} ${r} 0 0 1 ${-x + r} ${-y}Z`;
	s.with(see.flat(0), () => {
		shadow(s, body(46, 62, 6));
		s.path(body(46, 62, 6), 'steel');
	});
	s.with(see.flat(2.5), () => {
		s.path(body(46, 62, 6), 'dark');
		s.path(rect(-42, -56, 42, 56), 'white', 'none');
	});
}

/** What a flat thing's shadow leaves on the table beside it. */
const shadow = (s: Sketch, d: string) => s.with(moved(-3.2, 3.6), () => s.path(d, 'shade', 'none'));

/** How much the upper layer of folded paper springs up from the lower, for each unit from the fold. */
const SPRING = 0.075;

/**
 * Folded paper, the fold nearest at y = `fold`: the upper layer of `outline` springs open about it, so the
 * lower one shows beside it, less and less towards the fold. What lies on top is drawn with the matrix returned.
 */
function folded(s: Sketch, see: ReturnType<typeof camera>, fold: number, outline: string, between?: () => void) {
	s.with(see.flat(0), () => {
		shadow(s, outline);
		s.path(outline, 'red-shade');
	});
	between?.();
	s.with(see.tipped(fold, SPRING), () => s.path(outline, 'red'));
	return see.tipped(fold, SPRING, 1.5);
}

/** The paper folded with the fold nearest, and the template laid on it: its dashed line on the fold. */
function placing(s: Sketch, drawn = false) {
	// The same sheet twice on one table: first it is folded, the near half lifted over onto the far one,
	// then it lies folded, the fold nearest, with the template on top.
	const see = camera(-9, 58, 0.98, 164, 78);
	const [wide, deep, lift] = [40, 106, (148 * Math.PI) / 180];
	const fold = ([x, y, z]: Pt3) => see([x - 110, y - 46, z]);
	const flap = (x: number, r: number, angle: number): Pt3 => [x, r * Math.cos(angle), r * Math.sin(angle)];
	const side = (angle: number) => [flap(-wide, 0, angle), flap(wide, 0, angle), flap(wide, deep, angle), flap(-wide, deep, angle)].map(fold);
	// The shadow lies straight under the lifted half, a little to the left as the others do.
	const under: Pt3[] = [[-wide, 0, 0], [wide, 0, 0], [wide - 4, deep * Math.cos(lift), 0], [-wide - 4, deep * Math.cos(lift), 0]];
	s.points(under.map(fold), 'shade', 'none');
	s.points(side(0), 'red-shade');
	s.points(side(lift), 'red');
	// The arrow is drawn on the page, not in the room: round beside the paper, from the lifted edge to the far one.
	const [from, to] = [fold(flap(-wide - 4, deep, lift)), fold(flap(-wide - 5, deep, 0))];
	const over: Pt = [Math.min(from[0], to[0]) - 26, (from[1] + to[1]) / 2 - 4];
	s.arrow(range(10).map((t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * over[k] + t ** 2 * to[k]) as Pt));
	s.with(folded(s, see, 46, rect(-wide, 46 - deep, wide, 46)), () => {
		s.with(turned(-1, 0, 46), () => {
			s.path(rect(-29, -59, 29, 45), drawn ? 'sheer' : 'white');
			s.with(moved(0, 43), () => template(s, 46, drawn));
		});
		// Over the edge that all the layers reach, or they would hold nothing.
		for (const x of [-20, 20]) s.with(moved(x, -57), () => paperclip(s));
	});
	const below = see([4, -46, 0]);
	s.label(below[0], below[1] + 19, 'guideLabelFoldLine', 'note', 50);
}

/**
 * The cut-out half, still folded and with the template still on it, as the inner lines are cut
 * up from the fold: the first is cut, the second on its way.
 */
function cutLines(s: Sketch, drawn = false) {
	// Turned as you hold it to cut: the fold towards the scissors.
	const see = camera(35, 58, 1.25, 91, 71);
	const w = 66;
	// The second cut has only begun, and ends where the blades cross.
	const reach = 52 - w * 0.16;
	const cutting = (part: 'under' | 'over') =>
		s.with(see.flat(5), () => s.with(moved(w / 6 + 0.6, reach + 5), () => s.with(turned(3), () => scissors(s, 18, part))));
	// Each strip is a loop with its fold nearest, at `foot`.
	const strips = (gap: number, foot = 52) => {
		let d = `M${-w / 2} ${foot}`;
		for (const [i, x] of [-w / 6, w / 6].entries()) d += `H${x - gap}L${x} ${i === 0 ? 52 - w : reach}L${x + gap} ${foot}`;
		return `${d}H${w / 2}V${52 - w}A${w / 2} ${w / 2} 0 0 0 ${-w / 2} ${52 - w}Z`;
	};
	cutting('under');
	s.with(folded(s, see, 52, strips(1)), () => {
		// The template was cut out with the paper, and lies on it as it did: its lines show where to cut.
		s.with(turned(-1, 0, 52), () => {
			s.path(strips(1, 49.5), drawn ? 'sheer' : 'white');
			// The second line is still to be cut to its end.
			s.path(`M${w / 6} ${reach}V${52 - w}`, 'none', drawn ? 'thin' : 'print');
		});
		for (const angle of [-62, 28]) s.with(moved(0, 52 - w), () => s.with(turned(angle), () => s.with(moved(0, 3 - w / 2), () => paperclip(s))));
	});
	s.with(see.flat(3), () => {
		s.arrow([
			[w / 2 + 14, 50],
			[w / 2 + 14, 4]
		]);
	});
	cutting('over');
	s.label(200, 95, 'guideLabelFromFold', 'note', 34);
}

/** The half circle over the side of a heart's checks: the white half's round end, or the red one's. */
const roundEnd = (white: boolean) =>
	range(24).map((t): Pt => {
		const [a, b] = [1.5 * (1 - Math.cos(Math.PI * t)), 3 + 1.5 * Math.sin(Math.PI * t)];
		return white ? [a, b] : [b, a];
	});

/**
 * The front of the woven heart. `at` places a point given, in checks, by its distances from the lower left and
 * the lower right edge. No line where a strip leaves its own round end: they are one piece of paper.
 */
function front(s: Sketch, at: (p: number, q: number) => Pt, line: Line = 'ink') {
	const along = (p0: number, q0: number, p1: number, q1: number) => range(8).map((t) => at(p0 + (p1 - p0) * t, q0 + (q1 - q0) * t));
	const ends = [true, false].map((white) => roundEnd(white).map(([p, q]) => at(p, q)));
	// Their colour runs in under the squares, so no gap shows along the join.
	s.points([...ends[0], at(2.9, 2.5), at(0.1, 2.5)], 'white', 'none');
	s.points([...ends[1], at(2.5, 2.9), at(2.5, 0.1)], 'red', 'none');
	for (const i of [0, 1, 2]) {
		for (const j of [0, 1, 2]) {
			const sides = [along(i, j, i + 1, j), along(i + 1, j, i + 1, j + 1), along(i + 1, j + 1, i, j + 1), along(i, j + 1, i, j)];
			s.points(sides.flatMap((side) => side.slice(0, -1)), (i + j) % 2 === 0 ? 'red' : 'white', 'none');
		}
	}
	for (const k of [1, 2]) {
		s.points(along(k, 0, k, 3), 'none', line, false);
		s.points(along(0, k, 3, k), 'none', line, false);
	}
	// Between a round end and the squares only where the other colour lies on top.
	s.points(along(3, 1, 3, 2), 'none', line, false);
	s.points(along(0, 3, 1, 3), 'none', line, false);
	s.points(along(2, 3, 3, 3), 'none', line, false);
	s.points([...along(0, 0, 0, 3).slice(0, -1), ...ends[0].slice(0, -1), ...ends[1].slice().reverse(), ...along(3, 0, 0, 0).slice(1, -1)], 'none', line, true);
}

/** The finished heart's front, lying flat with its point towards +y: `cell` is one check. */
function woven(s: Sketch, cell: number, line: Line = 'ink') {
	s.with(turned(45, 0, 0), () => front(s, (p, q) => [(1.5 - q) * cell, (1.5 - p) * cell], line));
}

/**
 * The same preparation without a printer: open the heart's tracing page on a
 * tablet, trace it onto thin paper, and use the tracing as the template.
 */
export function trace(step: number): Drawing {
	const s = new Sketch(240, 180, 7 + step);
	const see = camera(-12, 58, 1.2, 120, 92);
	if (step === 1) {
		// The heart's own page, with the button that opens the tracing.
		tablet(s, see);
		s.with(see.flat(2.5), () => {
			s.with(moved(0, -22), () => woven(s, 9.5, 'thin'));
			const button = (x0: number, x1: number) => `M${x0 + 4} 14H${x1 - 4}A4 4 0 0 1 ${x1} 18V28A4 4 0 0 1 ${x1 - 4} 32H${x0 + 4}A4 4 0 0 1 ${x0} 28V18A4 4 0 0 1 ${x0 + 4} 14Z`;
			s.path(button(-37, -9), 'red', 'thin');
			// The words on the other button, too small to read.
			s.path(rect(-31, 21.6, -15, 24.4), 'white', 'none');
			s.path(button(-5, 33), 'white');
			s.label(14, 26.5, 'traceFromScreen', 'button', 18);
			s.path('M-37 42H22M-37 48H31', 'none', 'print');
			s.arrow(range(8).map((t): Pt => [(1 - t) ** 2 * 74 + 2 * t * (1 - t) * 68 + t ** 2 * 37, (1 - t) ** 2 * -6 + 2 * t * (1 - t) * 24 + t ** 2 * 23]));
		});
	} else if (step === 2) {
		// The template on the screen, thin paper taped over it, and the lines drawn so far.
		const w = 50;
		tablet(s, see);
		s.with(see.flat(2.5), () => s.with(moved(0, 34), () => s.path(half(w) + inner(w) + `M${-w / 2 - 4} 0H${w / 2 + 4}`, 'none', 'ink')));
		const soFar = `M${w / 2} 0V${-w}A${w / 2} ${w / 2} 0 0 0 ${-w * 0.35} ${-w - w * 0.357}`;
		s.with(see.flat(3.5), () => {
			s.with(turned(2), () => {
				s.path(rect(-62, -52, 60, 50), 'sheer');
				// A piece of tape over each end of the paper's edges on the tablet.
				for (const [tx, ty, turn] of [[-30, -52, -8], [28, -52, 6], [-27, 50, 5], [30, 50, -7]]) {
					s.with(moved(tx, ty), () => s.with(turned(turn), () => s.path(rect(-4, -8, 4, 8), 'handle', 'thin')));
				}
			});
			s.with(moved(0, 34), () => s.path(soFar, 'none', 'cut'));
		});
		const [x, y] = see([-w * 0.35, -(34 - w - w * 0.357), 3.5]);
		s.with(moved(x, y), () => s.with(turned(38), () => pencil(s)));
	} else if (step === 3) {
		placing(s, true);
	} else {
		cutLines(s, true);
	}
	return s.done(10);
}

/** A printer at the back of the table, blank paper in its tray and the printed template coming out in front. */
function printer(s: Sketch) {
	const see = camera(-14, 48, 1, 112, 84);
	const [wide, near, far, top] = [56, 14, 58, 30];
	const round = (x0: number, y0: number, x1: number, y1: number, r: number) =>
		`M${x0 + r} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1} ${y0 + r}V${y1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}H${x0 + r}A${r} ${r} 0 0 1 ${x0} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z`;
	s.with(see.flat(0), () => shadow(s, rect(-wide, -far, wide, -near + 1)));
	// The support at the back, and the paper leaning on it.
	const lean = (x: number, up: number, y = far - 8): Pt => see([x, y + up * 0.42, top + up]);
	s.points([lean(-37, 0), lean(37, 0), lean(34, 40), lean(-34, 40)], 'steel');
	s.points([lean(-29, 0, far - 11), lean(29, 0, far - 11), lean(29, 48, far - 11), lean(-29, 48, far - 11)], 'white');
	// The body: its side, its top and its front.
	s.points(([[wide, near, 0], [wide, far, 0], [wide, far, top], [wide, near, top]] as Pt3[]).map(see), 'steel');
	s.with(see.flat(top), () => {
		s.path(rect(-wide, -far, wide, -near), 'white');
		// The slot the paper stands in, and the seam of the lid.
		s.path(rect(-39, -far + 5, 39, -far + 11), 'dark');
		s.path(`M${-wide} ${-near - 13}H${wide}`, 'none', 'thin');
		// The panel: a little screen and two buttons.
		s.path(round(-46, -near - 9.6, -24, -near - 3.4, 1.6), 'dark', 'thin');
		s.path(ellipse(34, -near - 6.5, 3, 3), 'white', 'thin');
		s.path(ellipse(44, -near - 6.5, 3, 3), 'red', 'thin');
	});
	s.with(see.upright(near), () => {
		s.path(rect(-wide, -top, wide, 0), 'white-shade');
		s.path(round(-43, -19, 43, -3, 3), 'dark');
	});
	// The tray, and on it the sheet, out over the table.
	s.with(see.flat(3), () => {
		s.path(`M-40 ${-near}V4Q-40 8 -36 8H36Q40 8 40 4V${-near}Z`, 'steel');
	});
	s.with(see.flat(0), () => shadow(s, rect(-32, 14, 32, 84)));
	s.with(see.flat(4), () => {
		s.path(rect(-32, -near, 32, 84), 'white', 'none');
		s.path(`M-32 ${-near}V84H32V${-near}`, 'none');
		s.with(moved(0, 68), () => template(s, 44));
	});
	s.label(178, 146, '100 %', 'strong', 16);
}

/**
 * The four preparation steps: print the template, fold the paper and lay the
 * template on the fold, cut the outline, cut the strips up from the fold.
 */
export function prepare(step: number): Drawing {
	const s = new Sketch(240, 180, step * 1.3);
	if (step === 1) {
		printer(s);
	} else if (step === 2) {
		placing(s);
	} else if (step === 3) {
		const see = camera(-10, 58, 1.22, 112, 92);
		const w = 52;
		// The cut has come up the right side and `round` degrees over the top; the scissors stand there, along the line.
		const round = (74 * Math.PI) / 180;
		const along = (angle: number): Pt => [(w / 2) * Math.cos(angle), -w - (w / 2) * Math.sin(angle)];
		const [x, y] = [along(round)[0], along(round)[1] + 51];
		// The line is cut as far as the blades have closed, a little behind their crossing.
		const [cx, cy] = along(round - 0.42);
		const cutting = (part: 'under' | 'over') =>
			s.with(see.flat(5), () => s.with(moved(x, y), () => s.with(turned(-86, 0, 0, 0.86), () => s.with(moved(0, 10), () => scissors(s, 22, part)))));
		s.with(folded(s, see, 52, rect(-40, -59, 40, 52), () => cutting('under')), () => {
			s.with(turned(-1.2, 0, 52), () => {
				s.path(rect(-30, -58, 30, 51.5), 'white');
				s.with(moved(0, 51), () => {
					template(s, w);
					s.path(`M${w / 2} 0V${-w}A${w / 2} ${w / 2} 0 0 0 ${cx} ${cy}`, 'none', 'cut');
				});
			});
			for (const x of [-20, 20]) s.with(moved(x, -56), () => paperclip(s));
		});
		cutting('over');
	} else {
		cutLines(s);
	}
	return s.done(10);
}

/**
 * One crossing, seen close up: the loop of one colour held open, and the other
 * colour's folded strip passed through the opening.
 *
 * The white strip comes from the left and the red one from behind, as the
 * halves lie when weaving. `open` is the colour whose loop is held open.
 */
export function crossing(open: 'red' | 'white'): Drawing {
	const s = new Sketch(420, 270, open === 'red' ? 2 : 5);
	const see = camera(33, 38, 1.55, 214, 148);
	const half = 21;
	// Along the open strip: `fold` is its free end, `far` runs on to the half.
	const [fold, far] = [72, -190];
	const lift = (u: number) => {
		// The upper layer rises from the fold, highest over the crossing.
		const t = (fold - u) / (fold + 96);
		return t >= 1 ? 2 : 2 + 30 * Math.sin(Math.PI * Math.min(1, t)) ** 1.5;
	};
	// Along the strip that passes through: its fold leads, the layers close up there.
	const [tip, tail] = [78, -230];
	const gap = (u: number) => 1 + 4.5 * Math.min(1, (tip - u) / 40) ** 0.6;

	// White runs along x, red along y towards the viewer (its fold is nearest).
	const along = (colour: 'red' | 'white', u: number, w: number, z: number): Pt3 => (colour === 'white' ? [u, w, z] : [w, -u, z]);
	const through = open === 'red' ? 'white' : 'red';
	const band = (colour: 'red' | 'white', from: number, to: number, height: (u: number) => number, n = 40): Pt[] => {
		const us = range(n).map((t) => from + (to - from) * t);
		return [...us.map((u) => see(along(colour, u, -half, height(u)))), ...us.reverse().map((u) => see(along(colour, u, half, height(u))))];
	};

	// The open loop's lower layer lies flat; little of it shows, all of it in shade.
	s.points(band(open, far, fold, () => 0, 8), `${open}-shade`);
	// The strip passing through: lower layer, then upper, joined at the leading fold.
	s.points(band(through, tail, tip, () => 1, 8), `${through}-shade`);
	s.points(band(through, tail, tip, gap, 24), through);
	// In the shade of the open loop.
	s.points(band(through, -half, half, gap, 4), 'shade', 'none');
	// The open loop's upper layer arches over it.
	s.points(band(open, far, fold, lift), open);

	// Which way the strip is pushed.
	const side = open === 'red' ? -half - 20 : half + 22;
	s.arrow([-128, -66].map((u) => see(along(through, u, side, 0))));
	return s.done();
}

/**
 * The weave from the front after the first `row` white strips: the red half
 * comes from above and the white one from the left. Strips still to be woven
 * lie loose, swung towards you.
 */
export function rows(strip: number, crossed = 3): Drawing {
	const s = new Sketch(420, 270, 4);
	// All of them share one frame: the heart stays where it is from step to step.
	const frame = new Sketch(420, 270, 4);
	for (const each of [1, 2, 3]) for (const c of [1, 2, 3]) weave(frame, each, c);
	s.keep(frame.extent());
	weave(s, strip, crossed);
	return s.done(10);
}

/** The two halves as they are laid to begin: the white one from the left, the red one from above. */
export function laid(): Drawing {
	const s = new Sketch(420, 270, 6);
	const see = camera(-7, 62, 1.12, 208, 136);
	const cell = 30;
	const edge = 1.5 * cell;
	// One half with its strips towards +x, the round end at x = 0; the lower layer beside the upper as it lies folded.
	const half = (colour: 'red' | 'white', place: (x: number, y: number) => Pt, [dx, dy]: Pt) => {
		const arc = range(24).map((t): Pt => [-edge * Math.sin(Math.PI * t), -edge * Math.cos(Math.PI * t)]);
		const sheet = (spread: number) => [...arc, [3 * cell, edge] as Pt, [3 * cell, -edge] as Pt].map(([x, y]): Pt => {
			const [px, py] = place(x, y);
			const far = (spread * (3 * cell - x)) / (4.5 * cell);
			return [px + dx * far, py + dy * far];
		});
		s.with(see.flat(0), () => {
			s.points(sheet(1).map(([x, y]): Pt => [x - 4, y + 4]), 'shade', 'none');
			s.points(sheet(1), `${colour}-shade`);
		});
		s.with(see.flat(1.5), () => {
			s.points(sheet(0), colour);
			for (const y of [-cell / 2, cell / 2]) s.points([place(3 * cell + 0.4, y - 0.7), place(0, y), place(3 * cell + 0.4, y + 0.7)], 'dark', 'thin');
		});
	};
	half('red', (x, y) => [78 - y, -22 + x], [5, 1]);
	half('white', (x, y) => [-86 + x, 22 + y], [0, 5]);
	s.with(see.flat(3), () => {
		for (const i of [0, 1, 2]) s.label(-86 - (i === 1 ? 24 : 16), 22 + (i - 1) * cell + 5, String(i + 1), 'ink', 6);
		s.arrow([
			[-52, 82],
			[-8, 82]
		]);
	});
	return s.done(10);
}

/**
 * Draws the weave while white `strip` (1 to 3) is woven, just after its crossing with red strip `crossed`.
 * What moved last carries the arrow. A red strip that came through a white one stays on top of those that wait.
 */
function weave(s: Sketch, strip: number, crossed = 3) {
	// The white strips woven all the way, and how far the next one has come.
	const row = crossed === 3 ? strip : strip - 1;
	const partly = crossed === 3 ? 0 : crossed;
	// White lies on top where a red strip went through it.
	const whiteOnTop = (r: number, col: number) => (r + col) % 2 === 1;
	const redMoved = whiteOnTop(strip - 1, crossed - 1);
	const see = camera(-7, 62, 1.52, 236, 142);
	const cell = 30;
	const edge = 1.5 * cell;
	const at = (i: number) => -edge + cell * i;
	const past = 3.8;
	// A red strip that has met a white one lies in front of those that wait, and is drawn for itself from `top`:
	// where it came out from under a white strip, or all the way from its round end.
	const own = [0, 1, 2].map((col) => {
		const done = [0, 1, 2].filter((r) => r < row || (r === row && col < partly));
		if (row === 3 || done.length === 0) return undefined;
		const under = done.filter((r) => whiteOnTop(r, col)).pop();
		return under === undefined ? -edge : at(under + 1);
	});
	// The fold lies outside the third white strip, which it goes round.
	const foot = edge + 5;
	const feet = own.map((top) => top ?? foot);
	// A half is a folded sheet: the lower layer shows beside the upper one, less and less towards the fold.
	const [aside, down] = [0.034, 0.016];
	const redHalf = (dx = 0, dy = 0, ends = feet) => {
		const arc = range(24).map((t): Pt => [-edge * Math.cos(Math.PI * t), -edge - edge * Math.sin(Math.PI * t)]);
		const strips = [2, 1, 0].flatMap((col): Pt[] => [[at(col + 1), ends[col]], [at(col), ends[col]]]);
		// From a corner round to it again, so the round end runs smoothly into both sides.
		return [...strips.slice(-1), ...arc, ...strips.slice(0, -1)].map(([x, y]): Pt => {
			const far = Math.min(foot - y, foot + edge);
			return [x + dx * far, y + dy * far];
		});
	};
	const whiteHalf = `M${-edge} ${-edge}A${edge} ${edge} 0 0 0 ${-edge} ${edge}L${edge} ${edge}V${-edge}Z`;
	// The half's round end runs on in the near side of its third strip: one line, not two that meet.
	const round = range(24).slice(0, -1).map((t): Pt => [-edge - edge * Math.sin(Math.PI * t), -edge * Math.cos(Math.PI * t)]);
	s.with(see.flat(0), () => {
		shadow(s, strip < 3 ? `${whiteHalf.split('L')[0]}Z` : whiteHalf);
		s.points(redHalf(0, 0, [0, 1, 2].map((col) => (row < 3 && !redMoved && col === crossed - 1 ? feet[col] : foot))).map(([x, y]): Pt => [x - 4, y + 4]), 'shade', 'none');
		if (strip === 3) {
			// The third strip lies between the two red layers, so the lower white one closes up to run in there.
			const lower = [...round.map(([x, y], i): Pt => [x, y + 1.5 + 4 * (1 - (i / round.length) ** 5)]), [-edge, edge + 1.6] as Pt, [-edge + 8, edge + 1.8] as Pt];
			s.points([...lower, [-edge + 8, -edge]], 'white-shade', 'none');
			s.points(lower, 'none', 'ink', false);
		}
		s.points(redHalf(aside, down), 'red-shade');
	});
	s.with(see.flat(1.5), () => {
		s.path(`M${-edge} ${-edge}A${edge} ${edge} 0 0 0 ${-edge} ${edge}Z`, 'white', 'none');
		s.path(`M${-edge} ${-edge}A${edge} ${edge} 0 0 0 ${-edge} ${edge}`, 'none');
		// The woven white strips reach a little past the red half; the first and the third come out between its layers.
		for (let r = 0; r < row; r += 2) s.path(rect(at(2), at(r) + 0.6, edge + past, at(r + 1) - 0.6), 'white');
		s.points(redHalf(), 'red');
		// The cuts between the red strips, a little open at the fold.
		for (const col of [1, 2]) {
			const [x, end] = [at(col), Math.min(feet[col - 1], feet[col])];
			if (end === foot) s.path(`M${x - 0.7} ${foot + 0.4}L${x} ${-edge}L${x + 0.7} ${foot + 0.4}`, 'dark', 'thin');
			else if (end > -edge) s.path(`M${x} ${-edge}V${end}`, 'none');
		}
		for (let r = 0; r < (partly > 1 ? row + 1 : row); r++) {
			for (const col of r < row ? [0, 1, 2] : [0]) {
				if (!whiteOnTop(r, col)) continue;
				if (col > 0) s.path(rect(at(col), at(r), at(col + 1) + (col === 2 ? past : 0), at(r + 1)), 'white');
				else {
					// One piece with the round end: no line between them.
					s.path(rect(-edge - 1.6, at(r), at(1), at(r + 1)), 'white', 'none');
					s.path(`M${-edge} ${at(r)}H${at(1)}V${at(r + 1)}H${-edge}`, 'none');
				}
			}
		}
	});
	// A loose white strip bends away from the weave, more the later its turn.
	const loose = (r: number, swing: number, x0 = -edge - 1.5, long = 96) => {
		const y0 = at(r) + cell / 2;
		const [x2, y2] = [x0 + long * Math.cos(swing), y0 + long * Math.sin(swing)];
		const centre = range(16).map((t): Pt => {
			const u = 1 - t;
			return [u * u * x0 + 2 * u * t * (x0 + 0.48 * long) + t * t * x2, u * u * y0 + 2 * u * t * y0 + t * t * y2];
		});
		const normal = (i: number): Pt => {
			const [ax, ay] = centre[Math.max(0, i - 1)];
			const [bx, by] = centre[Math.min(centre.length - 1, i + 1)];
			const l = Math.hypot(bx - ax, by - ay);
			return [-(by - ay) / l, (bx - ax) / l];
		};
		const sideLine = (k: number) => centre.map(([x, y], i): Pt => [x + k * normal(i)[0] * (cell / 2), y + k * normal(i)[1] * (cell / 2)]);
		return [sideLine(-1), sideLine(1)];
	};
	const strips = [2, 1].filter((r) => r >= row + (partly > 0 ? 1 : 0)).map((r) => {
		const [upper, lower] = loose(r, ((14 + 15 * (r - 1)) * Math.PI) / 180);
		// Its loop stands a little open along the near side, and is closed at its fold.
		const under = lower.map(([x, y], i): Pt => {
			const t = i / (lower.length - 1);
			const gap = r === 2 ? 5 * (1 - t ** 3) : 3.6 * Math.sin(Math.PI * t) ** 0.8;
			return [x - 0.3 * gap * Math.min(1, 4 * t), y + gap];
		});
		// It begins at the red half's edge, not over it.
		const before = r === 2 ? round.map(([x, y], i): Pt => [i ? x : x - 1, y]) : [];
		return { upper, lower: [...before, ...lower], under: [...before.slice(4).map(([x, y]): Pt => [x, y + 5]), ...under] };
	});
	// The strip being woven: flat as far as it has come, and its loose end bent up out of the others' way.
	// Where a red strip went through it last, that strip is `column` and the white loop still stands open.
	const open = partly > 0 && redMoved;
	// It starts out of sight under the red strip it came through, or where the red one came through it.
	const start = open ? (partly === 1 ? -edge - 1.5 : at(partly - 1)) : at(partly) - 16;
	// The strip that lets the other one in comes to meet it: the white one bends up already at the crossing.
	const bend = open ? at(partly) - 0.55 * cell : at(partly);
	const strand = () => {
		const [upper, lower] = loose(row, partly === 1 ? -0.62 : -0.42, bend, edge + past + 1 - bend);
		const flat = (y: number) => range(4).slice(0, -1).map((t): Pt => [start + (bend - start) * t, y]);
		const [top, near] = [[...flat(at(row)), ...upper], [...flat(at(row + 1)), ...lower]];
		const under = near.map(([x, y], i): Pt => {
			const t = i / (near.length - 1);
			// Inside a red loop, or round a red strip that has come through, the third strip keeps within the folds.
			const inside = strip === 3 ? Math.min(1, Math.max(0, (x - at(partly)) / 12)) : 1;
			const gap = (open ? 7 : 4.5) * Math.sin(Math.PI * t) ** 0.7 * inside + (1 - inside) * (open ? 2.2 : 0.8);
			return [x + 0.3 * gap, y + gap];
		});
		// Along the middle of its loose end.
		const middle = [5, 9, 13].map((k): Pt => [(upper[k][0] + lower[k][0]) / 2, (upper[k][1] + lower[k][1]) / 2]);
		return { upper: top, lower: near, under, middle };
	};
	const weaving = partly > 0 ? strand() : undefined;
	/** Draws a layer of a red strip in front. One that lets a white strip in swings its end over to `meet` it. */
	const redStrip = (col: number, layer: 'lower' | 'upper', { meet = 0, tuck = 0 } = {}) => {
		if (own[col] === undefined) return;
		const top = own[col] - tuck;
		const whole = own[col] === -edge;
		// It swings from the crossing down.
		const from = Math.max(top, at(strip - 1));
		const middle = range(30).map((t): Pt => {
			const y = top + (foot - top) * t;
			return [at(col) + cell / 2 - meet * Math.max(0, (y - from) / (foot - from)) ** 2, y];
		});
		const side = (k: number) =>
			middle.map(([x, y], i): Pt => {
				const [a, b] = [middle[Math.max(0, i - 1)], middle[Math.min(middle.length - 1, i + 1)]];
				const slope = (a[0] - b[0]) / (b[1] - a[1]);
				// Full width where it joins what lies above it, and a little free of its neighbours at the end.
				const half = cell / 2 - (0.9 * (y - top)) / (foot - top);
				return [x + k * half, y + k * slope * half];
			});
		// One piece with its round end: no line across, and its outer sides run on in the half's.
		const above = (c: number): Pt[] => (whole && Math.abs(at(c)) === edge ? [[at(c), top - 1.8]] : []);
		let outline = [...above(col), ...side(-1), ...side(1).reverse(), ...above(col + 1)];
		if (layer === 'lower') {
			// The same strip of the lower layer, all the way down to the fold where the two are one. The loop
			// stands a little more open below a white strip that it lets in.
			outline = outline.map(([x, y]): Pt => {
				const far = Math.max(0, foot - y);
				const below = Math.min(1, Math.max(0, (y - from) / (foot - from)));
				return [x + aside * far + (meet ? 2.6 * Math.sin(Math.PI * below) : 0), y + (y < foot ? down * far : 0)];
			});
		}
		const fill = layer === 'lower' ? 'red-shade' : 'red';
		if (whole && layer === 'upper') s.path(rect(at(col), top - 1.8, at(col + 1), top + 1.8), fill, 'none');
		s.points(outline, fill, 'none');
		s.points(outline, 'none', 'ink', !whole);
	};
	/** The woven white strips again where a red strip's lower layer lies under them: their squares, and their ends. */
	const whiteOver = () => {
		for (let r = 0; r < row; r++) {
			for (const col of [1, 2]) if (whiteOnTop(r, col)) s.path(rect(at(col), at(r), at(col + 1) + (col === 2 ? past : 0), at(r + 1)), 'white');
			if (!whiteOnTop(r, 2)) s.path(rect(own[2] === -edge ? at(2) : edge, at(r) + 0.6, edge + past, at(r + 1) - 0.6), 'white');
		}
	};
	// By the third strip there is little left to swing: the fold must stay outside the white strip all the way across.
	const meet = [12, 12, 2.5][strip - 1];
	/** The red strip that has just come out through the open white loop, with its arrow. */
	const comesOut = (col: number) => {
		// It runs on up inside the open loop, under the white strip that bends away over it.
		const tuck = weaving ? 10 : 0;
		if (weaving && own[col + 1] === undefined) redStrip(col, 'lower', { tuck });
		redStrip(col, 'upper', { tuck });
		const [x, top] = [at(col) + cell / 2, own[col] ?? foot];
		// On the strip, or below it where little of it is out.
		const [from, to] = foot - top > 15 ? [top + 8, foot - 7] : [foot + 8, foot + 27];
		s.arrow([
			[x, from],
			[x, to]
		]);
	};
	// A red strip that lies over the ends of the cuts hides them.
	const trim = ([x, y]: Pt): Pt => [Math.abs(x + edge + 1.5) < 1.4 && Math.abs(y) < edge - 3 ? -edge + (own[0] === -edge ? 2.4 : 0) : x, y];
	const lowerLayer = ({ lower, under }: (typeof strips)[number]) => {
		s.points([...lower.slice(-under.length), ...under.slice().reverse()], 'white-shade', 'none');
		s.points(under.map(trim), 'none', 'ink', false);
	};
	const upperLayer = ({ upper, lower }: (typeof strips)[number]) => {
		const outline = [...lower, ...upper.slice().reverse()];
		s.points(outline, 'white', 'none');
		// No line where the strip leaves its round end; its sides begin at the red half's edge.
		s.points(outline.map(trim), 'none', 'ink', false);
	};
	s.with(see.flat(1.5), () => {
		// All the lower layers first: every one of them lies under every upper one.
		strips.forEach(lowerLayer);
		strips.forEach(upperLayer);
		const now = crossed - 1;
		// From the bottom up: the red strips' lower layers, the white strips in them, their upper layers.
		const others = [2, 1, 0].filter((col) => col !== now);
		others.forEach((col) => redStrip(col, 'lower'));
		if (!redMoved) redStrip(now, 'lower', { meet });
		else if (!weaving) redStrip(now, 'lower');
		if (row < 3) whiteOver();
		others.forEach((col) => redStrip(col, 'upper'));
		if (redMoved) {
			if (weaving) lowerLayer(weaving);
			comesOut(now);
			if (weaving) upperLayer(weaving);
			return;
		}
		if (weaving) {
			lowerLayer(weaving);
			upperLayer(weaving);
		}
		redStrip(now, 'upper', { meet });
		if (weaving) s.arrow(weaving.middle);
	});
	s.with(see.flat(3), () => {
		// The strip this step weaves: its number on a badge, and an arrow if it has just come out at the far side.
		const now = strip - 1;
		const y = at(now) + cell / 2;
		if (crossed === 3 && !redMoved) {
			s.arrow([
				[edge + past + 6, y],
				[edge + past + 32, y]
			]);
		}
		for (const i of [0, 1, 2]) {
			const x = -edge - (i === 1 ? 24 : 16);
			if (i === now) s.points(range(33).slice(1).map((t): Pt => [x + 8.4 * Math.cos(2 * Math.PI * t), at(i) + cell / 2 + 9.4 * Math.sin(2 * Math.PI * t)]), 'dark', 'none');
			s.label(x, at(i) + cell / 2 + 5, String(i + 1), i === now ? 'light' : 'ink', 6);
		}
	});
}

/**
 * The finished heart as the basket it is, seen a little from the side and from above. Front and back are the
 * same folded sheets, so they are one along the two lower edges and stand apart above them, most at the notch.
 */
export function finished(handle = true): Drawing {
	// Framed as the rows are: it is the last drawing of their row.
	const s = new Sketch(280, 180, 9);
	if (!handle) {
		// In the same place without its handle.
		const frame = new Sketch(280, 180, 9);
		basket(frame, true);
		s.keep(frame.extent());
	}
	basket(s, handle);
	// It opens like a bag: the back away from the front.
	if (!handle) s.arrow([[112, 46], [118, 34], [130, 25], [144, 21]]);
	return s.done(8);
}

function basket(s: Sketch, handle: boolean) {
	const size = 78;
	const cell = size / 3;
	const open = 14;
	// What stands further back is drawn a little to the right and higher; the heart itself stays upright.
	const [aside, above] = [0.55, 0.42];
	/** `u` across, `v` up from the lower tip, `out` towards the viewer. */
	const see = (u: number, v: number, out: number): Pt => [120 + u - aside * out, 168 - v + above * out];
	// A place on the front (1) or the back (-1), by its distances from the lower left and the lower right edge.
	const rise = (d: number) => Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, d / size)));
	const on = (side: number) => (p: number, q: number) => see((p - q) * Math.SQRT1_2, (p + q) * Math.SQRT1_2, side * open * rise(p) * rise(q));
	const [near, far] = [1, -1].map((side) => (p: number, q: number) => on(side)(p * cell, q * cell));
	// The inside of the back. Behind a red square of the outside lies the white strip that went through it,
	// one piece with the white round end.
	s.points(roundEnd(false).map(([p, q]) => far(p, q)), 'red-shade');
	s.points([far(2, 2), far(3, 2), far(3, 3), far(2, 3)], 'white-shade', 'none');
	s.points(roundEnd(true).map(([p, q]) => far(p, q)), 'white-shade', 'none');
	s.points(roundEnd(true).map(([p, q]) => far(p, q)), 'none', 'ink', false);
	s.points([far(3, 3), far(3, 2)], 'none', 'ink', false);
	// The handle: a strip glued inside the front, over in a half circle, and glued inside the back.
	const [wide, tall, reach] = [5.4, 25, open - 1];
	const notch = size * Math.SQRT2;
	const foot = 19;
	const strip = (from: number, to: number): Pt[] => {
		const line = range(48).map((t): Pt => {
			// 0 to 1 up the front, 1 to 2 over, 2 to 3 down the back.
			const along = from + (to - from) * t;
			if (along <= 1) return [reach, notch - foot + (tall + foot) * along];
			if (along >= 2) return [-reach, notch + tall - (tall + foot) * (along - 2)];
			const turn = (along - 1) * Math.PI;
			return [reach * Math.cos(turn), notch + tall + reach * Math.sin(turn)];
		});
		return [...line.map(([out, v]) => see(-wide, v, out)), ...line.reverse().map(([out, v]) => see(wide, v, out))];
	};
	// Past here the strip turns its inner side to us.
	const over = 1 + 0.5 + Math.atan(above) / Math.PI;
	if (handle) {
		s.points(strip(over, 3), 'red-shade');
		s.points(strip(0, over), 'red');
	}
	front(s, near);
	// Dotted, the end of the handle that is glued to the inside of the front.
	const hidden = ([[-wide, 4], [-wide, -foot], [wide, -foot], [wide, 4]] as Pt[]).map(([u, v]) => see(u, notch + v, reach));
	if (handle) s.points(hidden, 'none', 'dash', false);
}

/** The weaving from two loose halves to the finished heart, a drawing for each step of the guide. */
export const weaving: (() => Drawing)[] = [
	laid,
	...[1, 2, 3].flatMap((strip) => [1, 2, 3].map((crossed) => () => rows(strip, crossed))),
	() => finished(false),
	() => finished()
];

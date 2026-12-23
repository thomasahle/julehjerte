import { describe, it, expect } from 'vitest';
import { linkOf } from './fixtures/link';
import { slow } from './slow.test-helpers';
import { generate } from './generate';
import {
	compile,
	fourPortMotif,
	ray,
	hasCounterContact,
	ConstructionError,
	generateFigure,
	generateCheckedText,
	FRAMES,
	type Frame,
	type TextFrame,
	inside,
	type Font,
	type Ring,
	type Edge,
	type Point,
	framedGate,
	ringGate,
	connectCellGrid,
	frameRing,
	spreadPorts,
	contourChain,
	forest,
	forgetIslandPorts,
	islandPortsSince,
	islandsAtExtremesSeen
} from './geometry';
import {
	normalizeHeartDesign,
	serializeHeartDesign,
	serializeHeartToSVG
} from '$lib/utils/heartDesign';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
import { rasterizeDesign } from '$lib/paint/rasterize';
import { findFingersWithIssues, intersectionMarginPx } from '$lib/editor/curveIssues';
import { gridClearanceScale } from '$lib/geometry/clearance';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import { serializeTemplateToSVG } from '$lib/utils/templateSvg';
import { renderHeartSvgMarkup } from '$lib/rendering/heartSvg';

import { defaults, readGeneratorState, largestScale } from './state';
import star from '../../../static/generator/motifs/star.json';
import tree from '../../../static/generator/motifs/tree.json';
import heart from '../../../static/generator/motifs/heart.json';
import flower from '../../../static/generator/motifs/flower.json';
import cat from '../../../static/generator/motifs/ph-cat.json';
import diamond from '../../../static/generator/motifs/diamond.json';
import { shippedFont } from './fonts.test-helpers';

const [nunito, bree, oswald, cinzel, kalam, righteous] = await Promise.all(['nunito', 'breeserif', 'oswald', 'cinzel', 'kalam', 'righteous'].map(shippedFont));
const colors = { left: '#fffdf5', right: '#b72f2b' };
const fonts = {
	nunito,
	bree,
	oswald,
	cinzel,
	kalam,
	righteous
} as unknown as Record<string, Font>;
const text = (
	value: string,
	font = fonts.nunito,
	textFrame: TextFrame = 'woven'
) =>
	generate({ mode: 'text', name: value, text: value, font, colors, textFrame });
const figure = (
	contours: Ring[],
	frame: Frame = 'circle',
	style: 'rays' | 'check' = 'rays'
) =>
	generate({ mode: 'figure', name: 'Figure', contours, colors, frame, style });
const circle = (radius: number, x = 0, y = 0): Ring =>
	Array.from({ length: 80 }, (_, i) => [
		x + radius * Math.cos((i * 2 * Math.PI) / 80),
		y + radius * Math.sin((i * 2 * Math.PI) / 80)
	]);

describe('constructive figure generator', () => {
	it('keeps the first forward ray hit and reports a missing visible attachment', () => {
		const ring: Ring = [[0, 0], [10, 0], [10, 10], [0, 10]];
		expect(ray(ring, [-2, 5], 0).point).toEqual([0, 5]);
		expect(ray(ring, [0, 5], 0).point).toEqual([10, 5]);
		expect(() => ray(ring, [0, 5], Math.PI)).toThrow('No visible contour port');
	});
	it('meets a motif at its point where a ray lands beside one, so the default heart opens with no red cut', () => {
		// The default star's upper ray met it 0.9 units below a point: the cut ran
		// up to the point and back, the paper beside the ray a needle 1.49 units
		// across where Tegn asks 1.5 (its red cut).
		for (const style of ['rays', 'check'] as const) {
			const { design } = figure(star.contours as Ring[], 'circle', style);
			const margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize), gridClearanceScale(design.gridSize.x, design.gridSize.y));
			expect(findFingersWithIssues(design.fingers, margin).size, style).toBe(0);
		}
	});
	it('meets a motif beside its first corner where a ray lands at the end of its last side', () => {
		// The diamond at half size: a ray hits its ring at index n, past the last corner.
		for (const style of ['rays', 'check'] as const)
			expect(generate({ mode: 'figure', name: 'Figure', contours: diamond.contours as Ring[], colors, frame: 'circle', style, scale: .5 }).hardToCut, style).toBeFalsy();
	});
	it('distinguishes a touching counter from separate touching silhouettes', () => {
		const square: Ring = [[0, 0], [10, 0], [10, 10], [0, 10]];
		const touching: Ring = [[5, 0], [7, 3], [3, 3]];
		expect(hasCounterContact([square, touching])).toBe(true);
		expect(hasCounterContact([square, touching.map(([x, y]) => [x, y + .1])])).toBe(false);
		expect(hasCounterContact([square, [[10, 10], [12, 10], [12, 12], [10, 12]]])).toBe(false);
	});

	it('checks practical cut candidates with the caller’s retained-path validator', () => {
		const ring: Ring = [[40, 40], [60, 40], [60, 60], [40, 60]];
		const gates: Ring = [[30, 30], [70, 30], [70, 70], [30, 70]];
		expect(() => fourPortMotif([], [ring], gates, [Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, -Math.PI / 4], 1.5, [0, 1, 2, 3], () => false, { practical: true })).toThrow(ConstructionError);
	});
	for (const frame of FRAMES)
		for (const style of ['rays', 'check'] as const)
			it(`${frame} / ${style} preserves the star`, () => {
				const { design } = figure(star.contours as Ring[], frame, style);
				expect(design.fingers.length).toBeGreaterThan(4);
				expect(design).not.toHaveProperty('rightCutouts');
				const mask = rasterizeDesign(design, 240);
				// Independent source-art point classification inside the motif's disc.
				for (let y = 85; y < 155; y++)
					for (let x = 85; x < 155; x++) {
						const p: [number, number] = [
							((x + 0.5) * 100) / 240,
							((y + 0.5) * 100) / 240
						];
						const u: [number, number] = [
							((p[0] - p[1]) * Math.SQRT1_2) / 49,
							((p[0] + p[1] - 100) * Math.SQRT1_2) / 49
						];
						if (inside(u, star.contours[0] as Ring))
							expect(mask.data[y * 240 + x]).toBe(1);
					}
			});
	slow('constructs enclosed symbol details using ordinary open cuts', () => {
		expect(figure(tree.contours as Ring[]).design).not.toHaveProperty(
			'rightCutouts'
		);
		expect(figure(heart.contours as Ring[]).design).not.toHaveProperty(
			'rightCutouts'
		);
		expect(figure(cat.contours as Ring[]).design).not.toHaveProperty(
			'rightCutouts'
		);
	});
	// The flower with the slow tests: its heart's hidden cuts are drawn anew eight times over (see `shortened`), 4.7 s
	// of a test's 5 on the build's machine.
	for (const [what, rings, test] of [
		['a flower', flower.contours, slow],
		['a hole', [circle(0.45), circle(0.25)], it],
		['nested islands', [circle(0.45), circle(0.28), circle(0.12)], it],
		['separate components', [circle(0.13, -0.25), circle(0.13, 0.25)], it]
	] as const)
		test(`weaves ${what} without cut-outs`, () => {
			const result = figure(rings as unknown as Ring[]);
			expect(result.design).not.toHaveProperty('rightCutouts');
			expect(result.recipe).toBe('nested');
		}, test === slow ? 30000 : undefined);
	slow('warns that an excessively thin ring is hard to cut instead of refusing it', () => {
		const result = figure([circle(0.45), circle(0.444)]);
		expect(result.hardToCut?.letters).toEqual([]);
		expect(result.hardToCut?.spacing).toBeLessThan(1);
	}, 30000);
	it('uses each visible edge in one sheet and each shared edge in both', () => {
		const r = generateFigure(star.contours as Ring[]);
		for (const [index, edge] of r.edges.entries()) {
			const counts = [
				r.geometry.A_overlap_paths,
				r.geometry.B_overlap_paths
			].map(
				(paths) =>
					paths.flat().filter((ref) => ref.curve === String(index)).length
			);
			expect(counts).toEqual(
				edge.family === 'AB' ? [1, 1] : edge.family === 'A' ? [1, 0] : [0, 1]
			);
		}
		expect(() => compile([...r.edges, r.edges[0]])).toThrow(ConstructionError);
		const cycle: Edge[] = [
			[
				[45, 45],
				[55, 45]
			],
			[
				[55, 45],
				[55, 55]
			],
			[
				[55, 55],
				[45, 55]
			],
			[
				[45, 55],
				[45, 45]
			]
		].map(([from, to]) => ({
			from: from as [number, number],
			to: to as [number, number],
			family: 'A',
			kind: 'outline'
		}));
		expect(() => compile([...r.edges, ...cycle])).toThrow(/Closed/);
	});
	it('runs many gates\' legs straight from the circle to the paper\'s edge', () => {
		// Five gates in a corner the heart's middle runs through (a pig's
		// panels in the rays, a text's letters in the circle): each leg is one
		// straight cut from the circle to the paper's edge, with no step
		// aside on the way (a jog in the picture), square to the edge in the
		// checks, and legs of one sheet never cross.
		const ring = frameRing('circle', 70), count = 5, step = Math.PI / 2 / count;
		const crosses = (a: Edge, b: Edge) => {
			const side = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
			return side(a.from, a.to, b.from) * side(a.from, a.to, b.to) < 0 && side(b.from, b.to, a.from) * side(b.from, b.to, a.to) < 0;
		};
		for (const fan of [.72, 1]) for (const quadrant of [0, 2]) {
			const edges: Edge[] = [];
			for (let i = 0; i < count; i++)
				framedGate(edges, ring, quadrant * Math.PI / 2 + (i + .5) * step, step * .3, fan, step);
			const legs = edges.filter(e => [e.from, e.to].some(p => Math.hypot(p[0] - 50, p[1] - 50) > 35 + 1e-6));
			expect(legs.length, `${fan} ${quadrant}`).toBe(2 * count);
			for (const leg of legs) {
				const [on, out] = Math.hypot(leg.from[0] - 50, leg.from[1] - 50) < 35 + 1e-6 ? [leg.from, leg.to] : [leg.to, leg.from];
				expect(Math.hypot(on[0] - 50, on[1] - 50), `${fan} ${quadrant}`).toBeCloseTo(35, 1);
				expect(out[leg.family === 'A' ? 1 : 0] % 100, `${fan} ${quadrant}`).toBeCloseTo(0, 6);
				if (fan === 1) expect(out[leg.family === 'A' ? 0 : 1], `${quadrant}`).toBeCloseTo(on[leg.family === 'A' ? 0 : 1], 6);
			}
			for (const [i, a] of legs.entries()) for (const b of legs.slice(i + 1))
				if (a.family === b.family) expect(crosses(a, b), `${fan} ${quadrant}`).toBe(false);
		}	});
	it('sets a crowded gate where the paper beside its cuts is widest', () => {
		// Eight letters' gates in one corner of the circle frame: the second
		// gate's arc starts 1.2 units from the first gate's leg where the gate
		// is midway along it, and both are cut on one sheet. The gate moves
		// along its arc, away from that leg, as far as the paper needs; three
		// gates have room enough and stay midway.
		const ring = frameRing('circle', 80);
		const gates = (count: number) => {
			const step = Math.PI / 2 / count, edges: Edge[] = [];
			return Array.from({ length: count }, (_, i) => {
				const angle = Math.PI + (i + .5) * step, gate = framedGate(edges, ring, angle, step * .3, 1, step);
				return Math.atan2(gate[1] - 50, gate[0] - 50) + (gate[1] < 50 ? 2 * Math.PI : 0) - angle;
			});
		};
		for (const moved of gates(3)) expect(moved).toBeCloseTo(0, 6);
		const eight = gates(8), step = Math.PI / 2 / 8;
		// Away from the leg it runs along: the first gates forward, the last back.
		expect(eight[1]).toBeGreaterThan(.2 * step * .3);
		expect(eight[6]).toBeLessThan(-.2 * step * .3);
		for (const moved of eight) expect(Math.abs(moved)).toBeLessThan(step * .3);
	});
	it('gives a cell whose gate lies on the ring the ring\'s own gate, moved or not', () => {
		// A branched text's outer cells end on the ring. Where a crowded gate
		// moves along its arc the cell's gate must move with it: left midway,
		// a hidden cut would join the two along the ring's own cut, which the
		// cut check refuses (Cinzel LOVE in the circle then came out hard to cut).
		const ring = frameRing('circle', 80), inner = (k: number): Point => [50 + k, 50 - k];
		for (const count of [3, 8]) {
			const cells = [Array.from({ length: count }, (_, col) => [
				ringGate(ring, 0, col, count, 'check', true), col === count - 1 ? ringGate(ring, 1, 0, 1, 'check', true) : inner(col + .5),
				ringGate(ring, 2, col, count, 'check', true), col ? inner(col - .5) : ringGate(ring, 3, 0, 1, 'check', true)])];
			const edges: Edge[] = [];
			connectCellGrid(edges, cells, ring, 'check', true);
			// Neighbouring cells share their gate here, so no hidden cut is left at all.
			expect(edges.filter(e => e.family === 'AB')).toHaveLength(0);
			expect(edges.length).toBeGreaterThan(0);
		}
	});
});

describe('hidden cuts meeting an outline', () => {
	it('moves one of two that meet it nearer each other than the gap apart along it', () => {
		// A square's outline, cut on one sheet from one hidden cut to the
		// other the short way (B) and on the other sheet the long way (A):
		// sheet A's paper hung between the two by one unit.
		const p: Point = [45, 40], q: Point = [46, 40];
		const loop: Point[] = [q, [50, 40], [50, 50], [40, 50], [40, 40], p];
		const edges: Edge[] = [
			{ from: [45, 30], to: p, family: 'AB', kind: 'shared' },
			{ from: [46, 30], to: q, family: 'AB', kind: 'shared' },
			{ from: p, to: q, family: 'B', kind: 'outline' },
			...loop.slice(1).map((to, i): Edge => ({ from: loop[i], to, family: 'A', kind: 'outline' }))
		];
		const spread = spreadPorts(edges, 2.5)!;
		expect(spread.ports).toHaveLength(1);
		const ends = spread.edges.filter(e => e.kind === 'shared').map(e => e.to);
		// The hidden cuts still start where they did, one now ending further
		// along the outline, the two a gap apart.
		expect(spread.edges.filter(e => e.kind === 'shared').map(e => e.from)).toEqual([[45, 30], [46, 30]]);
		expect(ends.every(e => e[1] === 40 && e[0] > 40 && e[0] < 50)).toBe(true);
		expect(Math.abs(ends[0][0] - ends[1][0])).toBeGreaterThanOrEqual(2.5);
		expect(Math.abs(ends[0][0] - ends[1][0])).toBeLessThan(3);
		// The outline between them is sheet B's, the rest sheet A's, all of it
		// still there.
		const outline = spread.edges.filter(e => e.kind === 'outline'), length = (es: Edge[]) =>
			es.reduce((sum, e) => sum + Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]), 0);
		const [low, high] = ends.map(e => e[0]).sort((a, b) => a - b);
		for (const e of outline)
			expect(e.family, `${e.from} ${e.to}`).toBe(e.from[1] === 40 && e.to[1] === 40 &&
				Math.min(e.from[0], e.to[0]) >= low - 1e-9 && Math.max(e.from[0], e.to[0]) <= high + 1e-9 ? 'B' : 'A');
		expect(length(outline)).toBeCloseTo(40);
		expect(length(outline.filter(e => e.family === 'B'))).toBeCloseTo(high - low);
	});

	it('leaves hidden cuts a gap apart, and ones with no room to move, as they are', () => {
		const ring = (p: Point, q: Point, family: 'A' | 'B'): Edge[] => [
			{ from: [p[0], 30], to: p, family: 'AB', kind: 'shared' },
			{ from: [q[0], 30], to: q, family: 'AB', kind: 'shared' },
			{ from: p, to: q, family, kind: 'outline' },
			{ from: q, to: [q[0], 41], family: family === 'A' ? 'B' : 'A', kind: 'outline' },
			{ from: [q[0], 41], to: [p[0], 41], family: family === 'A' ? 'B' : 'A', kind: 'outline' },
			{ from: [p[0], 41], to: p, family: family === 'A' ? 'B' : 'A', kind: 'outline' }
		];
		expect(spreadPorts(ring([40, 40], [44, 40], 'B'), 2.5)).toBeUndefined();
		// A sliver of an island, a unit across: nowhere along it is a gap from both.
		expect(spreadPorts(ring([40, 40], [41, 40], 'B'), 2.5)).toBeUndefined();
	});
});

describe('letter construction and export', () => {
	for (const value of ['ANNA', 'JUL', 'ÅSE', 'BØ', 'Anna', 'A+M', 'AOBØ'])
		(['BØ', 'Anna', 'AOBØ'].includes(value) ? slow : it)(`constructs ${value}`, () => {
			const result = text(value);
			expect(result.design.name).toBe(value);
			expect(result.design.gridSize.x).toBeGreaterThan(1);
		});
	for (const [name, font] of Object.entries(fonts))
		it(`constructs JUL in ${name}`, () => {
			expect(text('JUL', font).design.fingers.length).toBeGreaterThan(4);
		});
	slow('keeps both frames functional and visibly different', () => {
		const dense = text('ANNA'),
			air = text('ANNA', fonts.nunito, 'air');
		expect(dense.design).not.toHaveProperty('rightCutouts');
		expect(air.design).not.toHaveProperty('rightCutouts');
		expect(rasterizeDesign(dense.design, 100).data).not.toEqual(
			rasterizeDesign(air.design, 100).data
		);
	});
	it('preserves counters and colours through save, sharing and SVG import', () => {
		const { design } = text('ANNA');
		const roundtrips = [
			normalizeHeartDesign(serializeHeartDesign(design)),
			parseHeartFromSVG(serializeHeartToSVG(design))
		];
		for (const restored of roundtrips) {
			expect(restored).not.toHaveProperty('rightCutouts');
			expect(restored?.colors).toEqual(colors);
			const a = rasterizeDesign(design, 200).data,
				b = rasterizeDesign(restored!, 200).data;
			expect(
				a.reduce((n, v, i) => n + Number(v !== b[i]), 0) / a.length
			).toBeLessThan(0.002);
		}
		expect(serializeTemplateToSVG(design, ['left', 'right'])).not.toContain(
			'fill="#ddd"'
		);
		const preview = new DOMParser().parseFromString(
			renderHeartSvgMarkup(design, colors),
			'image/svg+xml'
		);
		expect(preview.querySelector('parsererror')).toBeNull();
	});
	it('rejects empty text and unavailable glyphs without dropping characters', () => {
		expect(() => text('   ')).toThrow(ConstructionError);
		expect(() => text('A♥B')).toThrow(ConstructionError);
	});
});

describe('saved generator inputs', () => {
	it('round-trips a Danish name and clamps untrusted link inputs', () => {
		const value = {
			...defaults,
			mode: 'text',
			text: 'ÆØÅ',
			font: 'kalam'
		};
		expect(
			readGeneratorState(linkOf(value))
		).toEqual(value);
		const bad = readGeneratorState(
			linkOf({
						motif: '../../secret',
						font: '<script>',
						scale: 999,
						paperWidth: 0,
						palette: -1,
						text: 'ABCDEFGHIJKLM'
					})
		);
		expect(bad.motif).toBe('star');
		expect(bad.font).toBe('nunito');
		expect(bad.scale).toBe(largestScale(bad.style));
		expect(bad).not.toHaveProperty('paperWidth');
		expect(bad.text).toBe('ABCDEFGHIJ');
		expect(readGeneratorState('#scale=broken&style=')).toEqual(defaults);
	});
});

describe('framed words', () => {
	for (const frame of FRAMES)
		it(frame, () => {
			const { design } = text('ANNA', fonts.nunito, frame);
			expect(design.gridSize.x).toBeGreaterThanOrEqual(6);
			expect(design.gridSize.y).toBeGreaterThanOrEqual(6);
		});
	it('routes counters through exactly coincident edges in both sheets', () => {
		const r = generateCheckedText('AOBØ', fonts.nunito);
		const shared = r.edges.flatMap((e, i) =>
			e.family === 'AB' ? [String(i)] : []
		);
		expect(shared.length).toBeGreaterThan(12);
		for (const id of shared)
			for (const paths of [
				r.geometry.A_overlap_paths,
				r.geometry.B_overlap_paths
			]) {
				expect(paths.flat().filter((ref) => ref.curve === id)).toHaveLength(1);
			}
	});
});

it('preserves the font baseline across accents and lowercase letters', () => {
	for (const word of ['ÅSE', 'Anna']) {
		const r = generateCheckedText(word, fonts.nunito);
		const source = [...word].flatMap((c) =>
			fonts.nunito.glyphs[c].contours.flat()
		);
		const actual = r.artwork
			.flat()
			.map(([x, y]) => (x + y - 100) * Math.SQRT1_2);
		const lo = Math.min(...source.map((p) => p[1])),
			hi = Math.max(...source.map((p) => p[1]));
		const scale = (Math.max(...actual) - Math.min(...actual)) / (hi - lo);
		const offset = actual[0] - source[0][1] * scale;
		for (let i = 0; i < source.length; i++)
			expect(actual[i]).toBeCloseTo(source[i][1] * scale + offset, 5);
	}
});

describe('island ports entered at their extremes', () => {
	it('keeps each port once, as last entered', () => {
		// The small motifs enter the same ports again and again: kept as often,
		// a blender's ran past the most an array holds.
		forgetIslandPorts();
		const island = forest([[[40, 40], [44, 40], [44, 44], [40, 44]]])[0];
		const chain = () => contourChain([], [island], 0, [30, 42], [60, 42]);
		chain();
		const seen = islandsAtExtremesSeen();
		expect(seen).toBe(2);
		chain();
		expect(islandsAtExtremesSeen()).toBe(2 * seen);
		expect(islandPortsSince(0)).toHaveLength(seen);
		expect(islandPortsSince(seen)).toHaveLength(seen);
		expect(islandPortsSince(2 * seen)).toEqual([]);
		forgetIslandPorts();
		expect(islandsAtExtremesSeen()).toBe(0);
	});
});

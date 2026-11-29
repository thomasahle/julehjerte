import { it, expect } from 'vitest';
import { slow } from './slow.test-helpers';
import { backgroundJunctions, clipContours, componentSeamGate, filledSeamGate, generatePanelFigure, mirrorImageOf, mirrorOnly, panelDividers, panelSeamGuard, squareJunctions } from './panels';
import { convertValidatedCutGeometry } from '$lib/inverse/toHeartDesign';
import { type Ring, type Point, inside, uprightToSheet } from './geometry';
import cat from '../../../static/generator/motifs/ph-cat.json';
import dove from '../../../static/generator/motifs/pin-dove.json';
import penguin from '../../../static/generator/motifs/mdi-penguin.json';
import church from '../../../static/generator/motifs/mdi-church.json';
import { normalizeContours } from './contours';
const square = (r: number): Ring => [
	[-r, -r],
	[r, -r],
	[r, r],
	[-r, r]
];
it('opens a hole onto a divider without filling or deleting it', () => {
	const rings = [square(10), square(4)],
		parts = clipContours(rings, 0, true);
	expect(parts).toHaveLength(1);
	expect(inside([-2, 0], parts[0])).toBe(false);
	expect(inside([-8, 0], parts[0])).toBe(true);
});
for (const [name, rings, divider] of [
	['two touching islands', [
		square(2).map(([x, y]): Point => [x - 2, y - 2]),
		square(2).map(([x, y]): Point => [x + 2, y + 2])
	], 2],
	['a counter touching its parent', [
		[[-4, -4], [4, -4], [4, 4], [-4, 4], [-4, 0]],
		[[-4, 0], [0, -2], [2, 0], [0, 2]]
	], 1],
	['three islands meeting on the divider', [
		[[0, 0], [-4, -6], [-5, -3]],
		[[0, 0], [-6, -1], [-6, 1]],
		[[0, 0], [-5, 3], [-4, 6]]
	], 0]
] as [string, Ring[], number][])
	it(`preserves the even-odd artwork when clipping ${name}`, () => {
		const filled = (point: Point, contours: Ring[]) => contours.reduce((v, ring) => v ^ Number(inside(point, ring)), 0);
		for (const input of [rings, rings.map(r => [...r].reverse()).reverse()])
			for (const left of [false, true]) {
				const clipped = clipContours(input, divider, left);
				for (const ring of clipped)
					expect(new Set(ring.map(p => p.join(','))).size).toBe(ring.length);
				for (let y = -6.13; y < 6; y += .31) for (let x = -6.17; x < 6; x += .31)
					expect(filled([x, y], clipped)).toBe(Number(left ? x <= divider : x >= divider) * filled([x, y], rings));
			}
	});
it('joins both clipped neighbours through paper rather than a counter', () => {
	const rings = [square(10), square(4)];
	const left = clipContours(rings, 0, true), right = clipContours(rings, 0, false);
	const gate = filledSeamGate(left, 0, 0, 0);
	// Both six-unit intervals are equally wide; the upper one wins consistently.
	expect(gate).toEqual(uprightToSheet([0, -7]));
	expect(filledSeamGate(right.map(r => [...r].reverse()).reverse(), 0, 0, 0)).toEqual(gate);
	const swap = (r: Ring): Ring => r.map(([x, y]) => [y, x]);
	expect(filledSeamGate(left.map(swap), 1, 0, 0)).toEqual(uprightToSheet([-7, 0]));
});
it('selects the wider filled seam and leaves an absent seam alone', () => {
	const rings = [square(10), square(4).map(([x, y]) => [x, y + 2] as [number, number])];
	expect(filledSeamGate(clipContours(rings, 0, true), 0, 0, 8)).toEqual(uprightToSheet([0, -6]));
	expect(filledSeamGate(rings, 0, 0, 0)).toBeUndefined();
});
it('gives a small nested island an agreed gate on both sides of a divider', () => {
	// A medallion, a surrounding motif and a small counter. Cutting through
	// the centre opens the counter into an isolated filled component.
	const rings = [square(10), square(6), square(2)];
	for (const input of [rings, rings.map(r => [...r].reverse()).reverse()])
		for (const left of [false, true]) {
			const parts = clipContours(input, 0, left);
			expect(componentSeamGate(parts, 0, 0, 0)).toEqual(uprightToSheet([0, 0]));
			const swap = (r: Ring): Ring => r.map(([x, y]) => [y, x]);
			expect(componentSeamGate(parts.map(swap), 1, 0, 0)).toEqual(uprightToSheet([0, 0]));
		}
	expect(componentSeamGate(rings, 0, 0, 0)).toBeUndefined();
});
slow('spreads cat details across several cuts', () => {
	const r = generatePanelFigure(cat.contours as Ring[], 'circle', 70, 0.7);
	const { design } = convertValidatedCutGeometry(r.geometry, {
		name: 'Cat',
		tolerance: 0.025
	});
	expect(design.gridSize.x).toBeGreaterThanOrEqual(4);
	expect(design.gridSize.y).toBeGreaterThanOrEqual(4);
	const lengths = [
		...r.geometry.A_overlap_paths,
		...r.geometry.B_overlap_paths
	].map((path) =>
		path.reduce((sum, ref) => {
			const p = r.geometry.curves[ref.curve].control_points;
			return sum + Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]);
		}, 0)
	);
	// At 100 mm paper width, the old four-port cat had a 268 mm cutting path.
	expect(Math.max(...lengths)).toBeLessThan(230);
});

it('moves dividers away from near-coincident tips without creating narrow panels', () => {
	const vertices = [-9, -5.01, -5, -3, 0, .01, 2, 5, 5.01, 7];
	const dividers = panelDividers(vertices, -10, 10, 4);
	expect(dividers).toEqual([-4, 1.005, 6.005]);
	expect(panelDividers([...vertices].reverse(), -10, 10, 4)).toEqual(dividers);
	const boundaries = [-10, ...dividers, 10];
	expect(Math.min(...boundaries.slice(1).map((p, i) => p - boundaries[i]))).toBeGreaterThan(2.5);
	// Without a useful gap near the nominal seam, retain the uniform position.
	expect(panelDividers([-10, 10], -10, 10, 4)).toEqual([-5, 0, 5]);
});

it('permits a shared cut only at the gate belonging to its internal seam', () => {
	const gates = [[0, -10], [10, 0], [0, 10], [-10, 0]].map(p => uprightToSheet(p as Point));
	const allowed = panelSeamGuard(gates, [-10, 10, 10, -10], [true, true, false, false]);
	for (const point of [[0, 0], [0, -10], [10, 0], [-10, 4], [4, 10]])
		expect(allowed(uprightToSheet(point as Point))).toBe(true);
	for (const point of [[4, -10], [10, 4], [10, -10]])
		expect(allowed(uprightToSheet(point as Point))).toBe(false);
	// An external side's silhouette contact can fall on an internal seam.
	// That does not turn it into the agreed gate for the internal side.
	gates[2] = uprightToSheet([10, 4]);
	expect(allowed(gates[2])).toBe(false);
});

it('limits an irregular piece’s seam guard to its actual clipped edge', () => {
	const contours = [square(5).map(uprightToSheet)],
		gates = [[0, -5], [8, -5], [0, 5], [-5, 0]].map(p => uprightToSheet(p as Point)),
		allowed = panelSeamGuard(gates, [-5, 5, 5, -5], [true, false, false, false], contours);
	expect(allowed(gates[0])).toBe(true);
	expect(allowed(gates[1])).toBe(true);
	// A different gate still cannot attach to the clipped edge itself.
	for (const x of [-5, -2, 2, 5]) expect(allowed(uprightToSheet([x, -5]))).toBe(false);
	gates[1] = uprightToSheet([2, -5]);
	expect(allowed(gates[1])).toBe(false);
});

it('leaves clearance beside a clipped seam while retaining its agreed gate', () => {
	const contours = [square(5).map(uprightToSheet)],
		gates = [[0, -5], [8, -5], [0, 5], [-5, 0]].map(p => uprightToSheet(p as Point)),
		allowed = panelSeamGuard(gates, [-5, 5, 5, -5], [true, false, false, false], contours, 1);
	expect(allowed(gates[0])).toBe(true);
	expect(allowed(gates[1])).toBe(true);
	expect(allowed(uprightToSheet([2, -4.5]))).toBe(false);
	expect(allowed(uprightToSheet([2, -3.5]))).toBe(true);
	expect(allowed(uprightToSheet([5.5, -5.5]))).toBe(false);
	expect(allowed(uprightToSheet([6, -6]))).toBe(true);
});

it('finds points of a motif\'s background whose seams cross its outline nearly square', () => {
	// The narrowest angle a level or upright seam through p makes with an
	// edge of the outline it crosses.
	const narrowest = (rings: Ring[], p: Point) => Math.min(Math.PI / 2, ...rings.flatMap(r => r.flatMap((a, i) => {
		const b = r[(i + 1) % r.length];
		return ([0, 1] as const).flatMap(axis => (a[axis] - p[axis]) * (b[axis] - p[axis]) > 0 || a[axis] === b[axis] ? []
			: [Math.acos(Math.min(1, Math.abs(b[1 - axis] - a[1 - axis]) / Math.hypot(b[0] - a[0], b[1] - a[1])))]);
	})));
	const rings = normalizeContours(dove.contours as Ring[]), near = backgroundJunctions(rings), square = squareJunctions(rings);
	expect(square.length).toBeGreaterThan(0);
	for (const p of square) expect(rings.filter(r => inside(p, r)).length % 2).toBe(0);
	expect(narrowest(rings, square[0])).toBeGreaterThan(Math.max(...near.map(p => narrowest(rings, p))));
});

// Each edge's mirror image across the heart's middle, in the other paper, is an edge too.
const ownMirrorImage = (edges: { from: Point; to: Point; family: string }[]) => {
	const name = (from: Point, to: Point, family: string) => [from, to].map(p => p.map(x => x.toFixed(6)).join(',')).sort().join(' ') + ' ' + family;
	const names = new Set(edges.map(e => name(e.from, e.to, e.family)));
	return edges.every(e => names.has(name([e.from[1], e.from[0]], [e.to[1], e.to[0]], e.family === 'A' ? 'B' : e.family === 'B' ? 'A' : e.family)));
};
it('makes a mirrored motif two panels cannot take apart as its own mirror image', () => {
	// The penguin's eyes were each joined to the seam between them, at one point from both sides, and the
	// two panels refused; its three-strip heart cut its beak and belly, on the middle, in one paper more
	// than the other, with a template for each lobe.
	const figure = generatePanelFigure(penguin.contours as Ring[], 'circle', 70, .7, { columns: 2, rows: 1 });
	expect(ownMirrorImage(figure.edges)).toBe(true);
	expect(mirrorOnly(figure)).toBe(true);
});
it('offers a mirrored motif two panels take apart as its own mirror image too', () => {
	const figure = generatePanelFigure(church.contours as Ring[], 'circle', 70, .7, { columns: 2, rows: 1 });
	const mirrored = mirrorImageOf(figure);
	expect(mirrored && ownMirrorImage(mirrored.edges)).toBe(true);
	// Not on a seam off its middle, nor for a motif that is not its own mirror image.
	expect(mirrorImageOf(generatePanelFigure(church.contours as Ring[], 'circle', 70, .7, { columns: 3, rows: 1 }))).toBeUndefined();
	expect(mirrorImageOf(generatePanelFigure(dove.contours as Ring[], 'circle', 70, .7, { columns: 2, rows: 1 }))).toBeUndefined();
});

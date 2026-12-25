import { expect, it } from 'vitest';
import { generate, generateDrawn } from './generate';
import { slow } from './slow.test-helpers';
import type { Point, Ring } from './geometry';
import { eased, placementOf } from './easeOutline';
import pinCat from '../../../static/generator/motifs/pin-cat.json';
import { rasterizeDesign } from '$lib/paint/rasterize';
import rabbit from '../../../static/generator/motifs/mdi-rabbit.json';
import tree from '../../../static/generator/motifs/tree.json';

const apart = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);

it('moves a straight side whole and bends a curve, no point far', () => {
	const square: Ring = [[20, 20], [60, 20], [60, 60], [20, 60]];
	// A push at the middle of a side takes both its corners along.
	const [moved] = eased([square], [[{ at: [40, 20], by: [0, -1] }]]);
	expect(moved[0]).toEqual([20, 19]);
	expect(moved[1]).toEqual([60, 19]);
	expect(moved.slice(2)).toEqual(square.slice(2));
	const circle: Ring = Array.from({ length: 120 }, (_, k) => [50 + 30 * Math.cos(k * Math.PI / 60), 50 + 30 * Math.sin(k * Math.PI / 60)]);
	const push = { at: circle[0], by: [1.2, 0] as Point };
	const [once] = eased([circle], [[push]]), [often] = eased([circle], Array.from({ length: 6 }, () => [push]));
	expect(once[0][0]).toBeCloseTo(81.2, 1);
	expect(once[60]).toEqual(circle[60]);
	expect(Math.max(...often.map((p, k) => apart(p, circle[k])))).toBeLessThanOrEqual(1.7 + 1e-9);
	// No kink: neighbours move almost alike.
	expect(Math.max(...once.map((p, k) => apart([p[0] - circle[k][0], p[1] - circle[k][1]], [once[(k + 1) % 120][0] - circle[(k + 1) % 120][0], once[(k + 1) % 120][1] - circle[(k + 1) % 120][1]])))).toBeLessThan(.35);
});

it('parts two sides too near each other, each push moving only its own', () => {
	// Two squares 1 apart, pushed from the middle between them.
	const left: Ring = [[20, 40], [49.5, 40], [49.5, 60], [20, 60]], right: Ring = [[50.5, 40], [80, 40], [80, 60], [50.5, 60]];
	const from: Point = [50, 50];
	const [l, r] = eased([left, right], [[{ at: [49.5, 50], by: [-.3, 0], from }, { at: [50.5, 50], by: [.3, 0], from }]]);
	expect(l[1][0]).toBeCloseTo(49.2, 6);
	expect(l[2][0]).toBeCloseTo(49.2, 6);
	expect(r[0][0]).toBeCloseTo(50.8, 6);
	expect(r[3][0]).toBeCloseTo(50.8, 6);
});

it('eases the outline aside where a tree in the checks passes near the board\'s lines', () => {
	// Hard to cut as drawn; the quickest of the hearts freed.
	const heart = generate({ mode: 'figure', name: 'Tree', contours: tree.contours as Ring[], style: 'strips', board: 3, frame: 'circle', frameSize: 70, gap: 3, colors: { left: '#ffffff', right: '#b91313' }, scale: .8 });
	expect(heart.hardToCut).toBeUndefined();
	expect(heart.scale).toBe(.8);
});

it('finds how a motif lies on the sheet, there and back', () => {
	const motif: Ring[] = [[[0, 0], [1, 0], [1, 2]], [[-1, 0], [0, 3], [-2, 1], [-3, 0]]], turn = ([x, y]: Point): Point => [50 + 7 * (x - y), 40 + 7 * (x + y)];
	const { to, back } = placementOf(motif, [[[0, 0], [9, 0], [9, 9], [0, 9]], ...motif.map(ring => ring.map(turn))])!;
	for (const p of motif.flat()) {
		expect(apart(to(p), turn(p))).toBeLessThan(1e-9);
		expect(apart(back(to(p)), p)).toBeLessThan(1e-9);
	}
	expect(placementOf(motif, [[[0, 0], [9, 0], [9, 9], [0, 9]]])).toBeUndefined();
});

slow('eases a hard figure in a frame aside, the frame and its size as they were', () => {
	// The cat's tail meets its body in a notch the double border leaves on one sheet.
	const request = { mode: 'figure' as const, name: 'Cat', contours: pinCat.contours as Ring[], style: 'layers' as const, colors: { left: '#ffffff', right: '#b91313' }, scale: .7, gap: 3 };
	const drawn = generateDrawn(request), heart = generate(request);
	expect(drawn.hardToCut).toBeDefined();
	expect(heart.hardToCut).toBeUndefined();
	expect([heart.design.gridSize, heart.scale]).toEqual([drawn.design.gridSize, drawn.scale]);
	const [a, b] = [drawn, heart].map(({ design }) => rasterizeDesign(design, 200).data);
	expect(a.filter((cell, k) => cell !== b[k]).length / a.length).toBeLessThan(.005);
}, 60000);

slow('lets a wedge go to the next tip of a rabbit eased aside', () => {
	const heart = generate({ mode: 'figure', name: rabbit.name, contours: rabbit.contours as Ring[], style: 'wedges', frame: 'circle', frameSize: 70, gap: 3, colors: { left: '#ffffff', right: '#b91313' }, scale: .9 });
	expect(heart.hardToCut).toBeUndefined();
	// None of its own: as large as asked.
	expect(heart.scale).toBeUndefined();
}, 60000);

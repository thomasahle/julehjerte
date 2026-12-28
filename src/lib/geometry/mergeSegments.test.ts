import { describe, expect, it } from 'vitest';
import type { BezierSegment, Vec } from '$lib/types/heart';
import { bezierPoint, splitBezierAt } from './cubic';
import { mergeSegments } from './mergeSegments';

const seg = (...n: number[]): BezierSegment => ({ p0: { x: n[0]!, y: n[1]! }, p1: { x: n[2]!, y: n[3]! }, p2: { x: n[4]!, y: n[5]! }, p3: { x: n[6]!, y: n[7]! } });
const apart = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
/** How far `made` lies from the curve `was`, at most. */
const strays = (made: BezierSegment, was: BezierSegment[]) => {
	const line = was.flatMap((s) => Array.from({ length: 401 }, (_, k) => bezierPoint(s, k / 400)));
	return Math.max(...Array.from({ length: 41 }, (_, k) => Math.min(...line.map((p) => apart(p, bezierPoint(made, k / 40))))));
};

describe('two segments made one', () => {
	const shapes: [string, BezierSegment][] = [
		['an arch', seg(0, 0, 20, 60, 90, 60, 120, 0)],
		['an S', seg(0, 0, 60, 50, 40, -50, 120, 0)],
		['a curve with a handle at one end alone', seg(0, 0, 0, 0, 90, 60, 120, 0)],
		['a lopsided one', seg(0, 0, 5, 40, 100, 10, 120, 30)]
	];
	it.each(shapes.flatMap(([name, s]) => [0.1, 0.35, 0.5, 0.8].map((t) => ({ name, s, t }))))('give back $name split at $t', ({ s, t }) => {
		const made = mergeSegments(...splitBezierAt(s, t));
		for (const key of ['p0', 'p1', 'p2', 'p3'] as const) expect(apart(made[key], s[key])).toBeLessThan(1e-6);
	});

	it('make a straight line of two straight pieces at an angle', () => {
		expect(mergeSegments(seg(0, 0, 0, 0, 50, 20, 50, 20), seg(50, 20, 50, 20, 100, 0, 100, 0))).toEqual(seg(0, 0, 0, 0, 100, 0, 100, 0));
	});

	it('lie near the curve they were, where one segment cannot be the same, and leave its ends the way it did', () => {
		const [a, b] = splitBezierAt(shapes[0]![1], 0.4);
		// the node pulled up a little and its handles with it
		const up = (p: Vec) => ({ x: p.x, y: p.y + 6 });
		const was = [{ ...a, p2: up(a.p2), p3: up(a.p3) }, { ...b, p0: up(b.p0), p1: up(b.p1) }];
		const made = mergeSegments(was[0]!, was[1]!);
		expect(strays(made, was)).toBeLessThan(3);
		expect(made.p1.x / made.p1.y).toBeCloseTo(a.p1.x / a.p1.y, 9);
		expect((120 - made.p2.x) / made.p2.y).toBeCloseTo((120 - b.p2.x) / b.p2.y, 9);
	});
});

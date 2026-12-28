import { describe, expect, it } from 'vitest';
import type { BezierSegment, Finger, Vec } from '$lib/types/heart';
import { bezierPoint, splitBezierAt } from '$lib/geometry/cubic';
import { bent, gripAt } from './bendCurve';

const arch: BezierSegment = { p0: { x: 0, y: 0 }, p1: { x: 40, y: 12 }, p2: { x: 80, y: 12 }, p3: { x: 120, y: 0 } };
const turned: BezierSegment = { ...arch, p2: { x: 80, y: -12 } };
const straight: BezierSegment = { ...arch, p1: arch.p0, p2: arch.p3 };
const cut = (segments: BezierSegment[], nodeTypes: Finger['nodeTypes'] = {}): Finger => ({ id: 'L-1', lobe: 'left', segments, nodeTypes });
const near = (a: Vec, b: Vec, by = 1e-9) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(by);
/** Whether the handles of the node after the first segment lie on one line through it, one on each side. */
const inLine = ([a, b]: BezierSegment[]) => {
	const u = { x: a!.p2.x - a!.p3.x, y: a!.p2.y - a!.p3.y }, v = { x: b!.p1.x - b!.p0.x, y: b!.p1.y - b!.p0.y };
	expect(Math.abs(u.x * v.y - u.y * v.x)).toBeLessThan(1e-6);
	expect(u.x * v.x + u.y * v.y).toBeLessThan(0);
};

describe('a cut bent by the curve', () => {
	it.each([0.2, 0.5, 0.7])('goes where it is pulled, held at %s, its ends where they were', (t) => {
		const by = { x: 3, y: 10 };
		const [made] = bent(cut([arch]), { segment: 0, t }, by, 'off').segments;
		const was = bezierPoint(arch, t);
		near(bezierPoint(made!, t), { x: was.x + by.x, y: was.y + by.y });
		near(made!.p0, arch.p0);
		near(made!.p3, arch.p3);
	});

	it('bends a straight piece without handles, from where it is held', () => {
		const grip = gripAt([straight], 0, { x: 36, y: 0 });
		expect(grip.t).toBeCloseTo(0.3, 2);
		const [made] = bent(cut([straight]), grip, { x: 0, y: 10 }, 'off').segments;
		near(bezierPoint(made!, grip.t), { x: 120 * grip.t, y: 10 }, 1e-6);
	});

	it('leaves a corner as it is, and turns the handle past a smooth node', () => {
		const pieces = splitBezierAt(arch, 0.5);
		const corner = bent(cut(pieces), { segment: 0, t: 0.5 }, { x: 0, y: 8 }, 'off').segments;
		near(corner[1]!.p1, pieces[1].p1);
		const smooth = bent(cut(pieces, { '1': 'smooth' }), { segment: 0, t: 0.5 }, { x: 0, y: 8 }, 'off').segments;
		inLine(smooth);
		near(smooth[1]!.p2, pieces[1].p2);
	});

	it.each([
		['mirrored', 'sym', arch, (p: Vec) => ({ x: 120 - p.x, y: p.y })],
		['turned', 'anti', turned, (p: Vec) => ({ x: 120 - p.x, y: -p.y })]
	] as const)('keeps a %s cut its own image, in one piece and in two', (_, within, shape, mate) => {
		for (const pieces of [[shape], splitBezierAt(shape, 0.5)]) {
			const by = { x: 1, y: 7 };
			const grip = { segment: 0, t: pieces.length === 1 ? 0.25 : 0.5 };
			const made = bent(cut(pieces, { '1': 'smooth' }), grip, by, within).segments;
			const [first, last] = [made[0]!, made.at(-1)!];
			near(last.p2, mate(first.p1));
			near(last.p1, mate(first.p2));
			if (made.length === 2) inLine(made);
			const was = bezierPoint(pieces[0]!, grip.t), now = bezierPoint(first, grip.t);
			expect(now.y - was.y).toBeGreaterThan(3);
		}
	});

	it('hardly moves a turned cut held near its middle, which stays where it is', () => {
		const [made] = bent(cut([turned]), { segment: 0, t: 0.5 }, { x: 0, y: 20 }, 'anti').segments;
		near(made!.p1, turned.p1);
	});
});

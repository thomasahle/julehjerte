import { describe, expect, it } from 'vitest';
import type { Finger } from '$lib/types/heart';
import { bezierPoint } from '$lib/geometry/cubic';
import { insertNodeInFinger } from './commands';

const p0 = { x: 0, y: 0 };
const p3 = { x: 90, y: 0 };
const cut = (p1: { x: number; y: number }, p2: { x: number; y: number }): Finger => ({
	id: 'L-1',
	lobe: 'left',
	segments: [{ p0, p1, p2, p3 }],
	nodeTypes: { '1': 'corner' }
});

describe('a node added to a cut', () => {
	it.each([
		['bent at both ends', cut({ x: 10, y: 40 }, { x: 80, y: 70 })],
		['bent at the start alone', cut({ x: 10, y: 40 }, { ...p3 })],
		['bent at the end alone', cut({ ...p0 }, { x: 80, y: 70 })]
	])('leaves a curve %s as it was, the node smooth on it', (_, finger) => {
		const t = 0.3;
		const { finger: made, insertedAnchorIdx } = insertNodeInFinger(finger, 0, t)!;
		expect(insertedAnchorIdx).toBe(1);
		expect(made.segments).toHaveLength(2);
		for (let k = 0; k <= 1; k += 0.1) {
			for (const [piece, at] of [[made.segments[0]!, t * k], [made.segments[1]!, t + (1 - t) * k]] as const) {
				const p = bezierPoint(piece, k);
				const q = bezierPoint(finger.segments[0]!, at);
				expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(1e-9);
			}
		}
		expect(made.nodeTypes).toEqual({ '1': 'smooth', '2': 'corner' });
	});

	it('is a corner without handles on a straight piece without handles, which stays straight', () => {
		const { finger } = insertNodeInFinger(cut({ ...p0 }, { ...p3 }), 0, 0.5)!;
		const node = { x: 45, y: 0 };
		const [a, b] = finger.segments;
		expect([a!.p2, a!.p3, b!.p0, b!.p1]).toEqual([node, node, node, node]);
		expect(finger.segments.flatMap((s) => [s.p0.y, s.p1.y, s.p2.y, s.p3.y]).every((y) => y === 0)).toBe(true);
		expect(finger.nodeTypes).toEqual({ '2': 'corner' });
	});
});

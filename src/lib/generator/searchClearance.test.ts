import { expect, it } from 'vitest';
import type { Finger, HeartDesign, Vec } from '$lib/types/heart';
import { hardSpots } from './easeOutline';
import { findSearchIssues, searchIssuePlaces } from './searchClearance';

const line = (id: string, lobe: 'left' | 'right', y: number): Finger => ({ id, lobe,
	segments: [{ p0: { x: 100, y }, p1: { x: 200, y }, p2: { x: 300, y }, p3: { x: 400, y } }] }) as Finger;
const near = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

it('says where the cuts are too near each other, just where the rule finds them so', () => {
	const fingers = [line('a', 'left', 200), line('b', 'left', 205), line('c', 'left', 300), line('d', 'right', 302)];
	const places = searchIssuePlaces(fingers, 8);
	expect(places.length).toBeGreaterThan(0);
	for (const [a, b] of places) {
		expect(near(a, b)).toBeCloseTo(5, 3);
		expect([a.y, b.y].sort((p, q) => p - q)).toEqual([expect.closeTo(200, 3), expect.closeTo(205, 3)]);
	}
	expect([...findSearchIssues(fingers, 8)].sort()).toEqual(['a', 'b']);
	// Far enough apart, and across the two sheets, nothing.
	expect(searchIssuePlaces(fingers, 4)).toEqual([]);
	expect(findSearchIssues(fingers, 4).size).toBe(0);
});

it('gives each hard place once, on the 100-wide square', () => {
	const design = { gridSize: { x: 3, y: 3 }, fingers: [line('a', 'left', 200), line('b', 'left', 205)] } as unknown as HeartDesign;
	const spots = hardSpots(design, 3);
	expect(spots.length).toBeGreaterThan(0);
	for (const [k, [p, q]] of spots.entries()) for (const [r, s] of spots.slice(k + 1))
		expect(Math.hypot((p[0] + q[0] - r[0] - s[0]) / 2, (p[1] + q[1] - r[1] - s[1]) / 2)).toBeGreaterThan(1);
});

import { describe, expect, it } from 'vitest';
import catalog from '$lib/data/heart-designs.json';
import type { BezierSegment, Finger, HeartDesign } from '$lib/types/heart';
import { inferOverlapRect } from './overlapRect';
import { weldSharedCuts } from './weldSharedCuts';

const line = (x0: number, y0: number, x3: number, y3: number): BezierSegment => ({
	p0: { x: x0, y: y0 }, p1: { x: x0 + (x3 - x0) / 3, y: y0 + (y3 - y0) / 3 }, p2: { x: x0 + 2 * (x3 - x0) / 3, y: y0 + 2 * (y3 - y0) / 3 }, p3: { x: x3, y: y3 }
});
const finger = (id: string, lobe: 'left' | 'right', segments: BezierSegment[]): Finger => ({ id, lobe, segments });
const round = (v: number) => Number(v.toFixed(3));

describe('welding shared cuts', () => {
	it('gives two cuts a hair apart the same numbers, whichever way each runs and however it is paced', () => {
		const left = finger('l', 'left', [line(0, 100, 100, 100), line(100, 100, 200, 150), line(200, 150, 300, 150)]);
		// The same middle piece, the other way round, a hair off, its handles at its ends.
		const twin: BezierSegment = { p0: { x: 200.2, y: 150.1 }, p1: { x: 200.2, y: 150.1 }, p2: { x: 100.1, y: 99.8 }, p3: { x: 100.1, y: 99.8 } };
		const right = finger('r', 'right', [line(200.2, 0, 200.2, 150.1), twin, line(100.1, 99.8, 100.1, 300)]);
		const { fingers, welded } = weldSharedCuts([left, right], .6, round);
		// The two twins and the four pieces beside them.
		expect(welded).toBe(6);
		const a = fingers[0]!.segments[1]!, b = fingers[1]!.segments[1]!;
		expect(b).toEqual({ p0: a.p3, p1: a.p2, p2: a.p1, p3: a.p0 });
		expect(a.p0).toEqual({ x: 100.05, y: 99.9 });
		// The pieces beside them follow, so each cut is still one line.
		for (const f of fingers) for (let k = 1; k < f.segments.length; k++) expect(f.segments[k]!.p0).toEqual(f.segments[k - 1]!.p3);
		// Nothing else moved.
		expect(fingers[0]!.segments[0]!.p0).toEqual({ x: 0, y: 100 });
		expect(fingers[1]!.segments[2]!.p3).toEqual({ x: 100.1, y: 300 });
	});

	it('puts a piece of a cut on the line of a longer piece it runs along', () => {
		// One paper cuts the line in one piece, the other in two, a hair to the side.
		const whole = finger('l', 'left', [line(0, 100, 300, 100)]);
		const broken = finger('r', 'right', [line(0, 100.2, 120, 100.3), line(120, 100.3, 300, 100.1)]);
		const { fingers, welded } = weldSharedCuts([whole, broken], .6, round);
		expect(welded).toBe(2);
		expect(fingers[0]).toEqual(whole);
		expect(fingers[1]!.segments.map(s => [s.p0, s.p3])).toEqual([[{ x: 0, y: 100 }, { x: 120, y: 100 }], [{ x: 120, y: 100 }, { x: 300, y: 100 }]]);
	});

	it('leaves alone cuts that are one already, cuts farther apart, and pieces too short to tell from their neighbours', () => {
		const same = [finger('l', 'left', [line(0, 100, 300, 100)]), finger('r', 'right', [line(300, 100, 0, 100)])];
		expect(weldSharedCuts(same, .6).welded).toBe(0);
		const apart = [finger('l', 'left', [line(0, 100, 300, 100)]), finger('r', 'right', [line(0, 101, 300, 101)])];
		expect(weldSharedCuts(apart, .6)).toEqual({ fingers: apart, welded: 0 });
		const short = [finger('l', 'left', [line(0, 100, 2, 100)]), finger('r', 'right', [line(0, 100.2, 2, 100.2)])];
		expect(weldSharedCuts(short, .6).welded).toBe(0);
	});

	it('finds nothing left to weld in the gallery', () => {
		// The gallery's data is welded as it is made (scripts/generate-heart-data.mjs): a heart drawn anew with a
		// hidden cut a hair apart in the two papers would show thin lines in its picture.
		for (const [id, raw] of Object.entries(catalog)) {
			const design = raw as HeartDesign, overlap = inferOverlapRect(design.fingers, design.gridSize);
			expect(weldSharedCuts(design.fingers, .002 * Math.max(overlap.width, overlap.height), round).welded, id).toBe(0);
		}
	});
});

import { describe, expect, it } from 'vitest';
import heartDesigns from '$lib/data/heart-designs.json';
import davidSvg from './fixtures/david.svg?raw';
import type { HeartDesign } from '$lib/types/heart';
import { splitBezierAt } from '$lib/geometry/cubic';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
import { calculateDifficulty } from '$lib/utils/difficultyRating';

const heart = (id: string) => (heartDesigns as unknown as Record<string, HeartDesign>)[id]!;
const score = (id: string) => calculateDifficulty(heart(id)).score;

describe('the difficulty rating', () => {
	it('puts well-known hearts where a weaver does', () => {
		expect(calculateDifficulty(heart('classic-3x3')).level).toBe('beginner');
		// Many strips, but straight and even ones: they slide.
		expect(calculateDifficulty(heart('tragt')).level).toBe('medium');
		// Two strips a side, but hooked ones, threaded round one another.
		expect(calculateDifficulty(heart('squares')).level).toBe('hard');
		expect(calculateDifficulty(parseHeartFromSVG(davidSvg, 'david.svg')!).level).toBe('expert');
	});

	it('orders hearts as the weaver did', () => {
		expect(score('fiskeskael')).toBeGreaterThan(score('hvirvel') * 0.99);
		expect(score('lilje2')).toBeGreaterThan(score('gitterhjerte'));
		expect(score('kagome')).toBeGreaterThan(score('hermanngitter'));
		expect(score('venus')).toBeGreaterThan(score('hermanngitter'));
	});

	it('does not depend on how many curves a cut is drawn with', () => {
		for (const id of ['superellipser', 'tulipan', 'squares']) {
			const design = heart(id);
			const split = {
				...design,
				fingers: design.fingers.map((finger) => ({
					...finger,
					segments: finger.segments.flatMap((segment) => splitBezierAt(segment, 0.4))
				}))
			};
			expect(calculateDifficulty(split).score / score(id), id).toBeCloseTo(1, 1);
		}
	});

	it('counts a finger of paper by its length over its width', () => {
		// The classic heart with a tongue, `long` by `wide` mm, out of the middle of one cut.
		const classic = heart('classic-3x3');
		const unit = (3 * 75) / 80;
		const weaving = (long: number, wide: number) => {
			const design = {
				...classic,
				fingers: classic.fingers.map((finger, i) => {
					if (i !== 0) return finger;
					const start = finger.segments[0]!.p0;
					const end = finger.segments.at(-1)!.p3;
					const flat = finger.lobe === 'left';
					const at = (t: number, out: number) => ({
						x: start.x + (end.x - start.x) * t + (flat ? 0 : out * unit),
						y: start.y + (end.y - start.y) * t + (flat ? out * unit : 0)
					});
					const half = wide / 80 / 2;
					const corners = [at(0, 0), at(0.5 - half, 0), at(0.5 - half, long), at(0.5 + half, long), at(0.5 + half, 0), at(1, 0)];
					const segments = corners.slice(1).map((p3, k) => ({ p0: corners[k]!, p1: corners[k]!, p2: p3, p3 }));
					return { ...finger, segments };
				})
			};
			return calculateDifficulty(design).weaving;
		};
		// As long, but thinner: nothing else about the weaving gets harder. 3 seconds for each time it is longer than wide.
		expect((weaving(14, 4) - weaving(14, 7)) * 60).toBeGreaterThan(3);
		expect(weaving(14, 4)).toBeGreaterThan(weaving(8, 4));
	});

	it('counts the cutting of two different templates for more', () => {
		// The same heart with one cut of one half moved a little: no longer one template.
		const design = heart('tragt');
		const moved = design.fingers.find((finger) => finger.lobe === 'right')!.id;
		const shifted = {
			...design,
			fingers: design.fingers.map((finger) =>
				finger.id !== moved
					? finger
					: {
							...finger,
							segments: finger.segments.map((s) => ({
								p0: { ...s.p0, x: s.p0.x + 20 },
								p1: { ...s.p1, x: s.p1.x + 20 },
								p2: { ...s.p2, x: s.p2.x + 20 },
								p3: { ...s.p3, x: s.p3.x + 20 }
							}))
						}
			)
		};
		expect(calculateDifficulty(shifted).cutting / calculateDifficulty(design).cutting).toBeGreaterThan(1.6);
	});

	it('rates a heart without cuts, or with a broken one, as a number', () => {
		const empty = { ...heart('classic-3x3'), fingers: [] };
		expect(calculateDifficulty(empty).level).toBe('beginner');
		const point = { x: 300, y: 300 };
		const broken = {
			...empty,
			fingers: [{ ...heart('classic-3x3').fingers[0]!, segments: [{ p0: point, p1: point, p2: point, p3: point }] }]
		};
		expect(Number.isFinite(calculateDifficulty(broken).score)).toBe(true);
	});
});

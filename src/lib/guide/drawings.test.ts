import { describe, expect, it } from 'vitest';
import { crossing, prepare, rows, trace, weaving } from './drawings';
import { flatten } from './sketch';
import { translations } from '$lib/i18n';

const all = {
	'prepare 1': prepare(1),
	'prepare 2': prepare(2),
	'prepare 3': prepare(3),
	'prepare 4': prepare(4),
	'trace 1': trace(1),
	'trace 2': trace(2),
	'trace 3': trace(3),
	'trace 4': trace(4),
	'crossing red': crossing('red'),
	'crossing white': crossing('white'),
	...Object.fromEntries(weaving.map((draw, i) => [`weaving ${i + 1}`, draw()]))
};

describe('guide drawings', () => {
	for (const [name, drawing] of Object.entries(all)) {
		it(`${name} is drawn with whole numbers of ink`, () => {
			expect(drawing.shapes.length).toBeGreaterThan(4);
			for (const shape of drawing.shapes) {
				expect(shape.d).toMatch(/^M[-\d. MLQZ]+$/);
				expect(shape.d).not.toMatch(/NaN|Infinity/);
			}
			for (const label of drawing.labels) {
				expect(Number.isFinite(label.x) && Number.isFinite(label.y)).toBe(true);
				if (label.key) expect(translations.da).toHaveProperty(label.text);
			}
		});
	}

	it('fits every drawing but the close-ups inside its frame', () => {
		for (const [name, drawing] of Object.entries(all)) {
			if (name.startsWith('crossing')) continue;
			const points = drawing.shapes.flatMap((shape) => flatten(shape.d, 1000).flatMap((line) => line.points));
			for (const [x, y] of points) {
				expect(x, name).toBeGreaterThanOrEqual(0);
				expect(x, name).toBeLessThanOrEqual(drawing.width);
				expect(y, name).toBeGreaterThanOrEqual(0);
				expect(y, name).toBeLessThanOrEqual(drawing.height);
			}
		}
	});

	it('turns a button\'s text with its button, and leaves the notes level', () => {
		const labels = Object.values(all).flatMap((drawing) => drawing.labels);
		for (const label of labels) {
			if (label.tone === 'button') expect(Math.abs(label.turn)).toBeGreaterThan(1);
			else expect(label.turn).toBe(0);
		}
		expect(labels.some((label) => label.tone === 'button')).toBe(true);
	});

	it('shows the template on the paper while the inner lines are cut', () => {
		expect(prepare(4).shapes.map((shape) => shape.fill)).toContain('white');
		expect(trace(4).shapes.map((shape) => shape.fill)).toContain('sheer');
	});

	it('keeps the heart in the same place from crossing to crossing', () => {
		// The strips move, but the numbers on the white half stay put.
		const numbers = [1, 2, 3].flatMap((strip) => [1, 2, 3].map((crossed) => rows(strip, crossed).labels.map(({ x, y, text }) => ({ x, y, text }))));
		for (const each of numbers) expect(each).toEqual(numbers[0]);
	});

	it('has a title and a text for each step of the weaving', () => {
		for (const texts of [translations.da, translations.en]) {
			expect(texts.guideWeaveStepTitles).toHaveLength(weaving.length);
			expect(texts.guideWeaveStepTexts).toHaveLength(weaving.length);
		}
	});

	it('is small enough to send with the page', () => {
		const bytes = Object.values(all).reduce((sum, drawing) => sum + drawing.shapes.reduce((n, shape) => n + shape.d.length, 0), 0);
		expect(bytes).toBeLessThan(125_000);
	});
});

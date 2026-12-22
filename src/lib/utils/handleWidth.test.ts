import { describe, expect, it } from 'vitest';
import { HEARTS_INDEX } from '$lib/data/heartsIndex';
import { handleScale, handleWidth } from './handleWidth';

const ids = HEARTS_INDEX.categories.flatMap((c) => c.hearts);

describe('handle width', () => {
	it('is between the narrowest and twice that, and always the same for a heart', () => {
		for (const id of ids) {
			expect(handleScale(id)).toBeGreaterThanOrEqual(1);
			expect(handleScale(id)).toBeLessThanOrEqual(2);
			expect(handleScale(id)).toBe(handleScale(id));
		}
		expect(handleWidth(undefined)).toBe('5.50%');
	});

	it('spreads the gallery over the whole range', () => {
		const quarters = [0, 0, 0, 0];
		for (const id of ids) quarters[Math.min(3, Math.floor((handleScale(id) - 1) * 4))]!++;
		for (const n of quarters) expect(n).toBeGreaterThan(ids.length / 8);
	});
});

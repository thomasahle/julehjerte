import { describe, expect, it } from 'vitest';
import { hashWithStageView, stageViewFromHash } from './stageLink';

describe('the stage view in the heart page address', () => {
	it('reads a bare view', () => {
		expect(stageViewFromHash('#film')).toBe('film');
		expect(stageViewFromHash('template')).toBe('template');
	});

	it('reads none from an empty hash or another anchor', () => {
		expect(stageViewFromHash('')).toBeNull();
		expect(stageViewFromHash('#relaterede')).toBeNull();
		expect(stageViewFromHash('#design=abc')).toBeNull();
	});

	it('reads the view beside a shared design', () => {
		expect(stageViewFromHash('#design=abc&view=photo')).toBe('photo');
		expect(stageViewFromHash('#design=abc&view=nonsense')).toBeNull();
	});

	it('writes a bare view, and nothing for the first view', () => {
		expect(hashWithStageView('', 'film')).toBe('#film');
		expect(hashWithStageView('#film', 'template')).toBe('#template');
		expect(hashWithStageView('#film', null)).toBe('');
	});

	it('keeps a shared design as it was written', () => {
		expect(hashWithStageView('#design=a%2Bb-_', 'film')).toBe('#design=a%2Bb-_&view=film');
		expect(hashWithStageView('#design=a%2Bb-_&view=film', 'template')).toBe('#design=a%2Bb-_&view=template');
		expect(hashWithStageView('#design=a%2Bb-_&view=film', null)).toBe('#design=a%2Bb-_');
	});

	it('round-trips every view', () => {
		for (const view of ['mine', 'heart', 'photo', 'template', 'film'] as const) {
			expect(stageViewFromHash(hashWithStageView('', view))).toBe(view);
			expect(stageViewFromHash(hashWithStageView('#design=x', view))).toBe(view);
		}
	});
});

import { describe, expect, it } from 'vitest';
import type { HeartDesign } from '$lib/types/heart';
import { DRAFT_JSON } from '$lib/utils/fixtures/storedForms';
import { createDefaultFingers } from './defaultCuts';
import { DRAFT_KEY, forgetWorkedOn, HISTORY_KEY, MAX_ENTRIES, MAX_LENGTH, noteWorkedOn, readHistory } from './earlierHearts';

/** An in-memory Storage that holds at most `room` characters. */
function fakeStorage(initial: Record<string, string> = {}, room = Infinity): Storage {
	const map = new Map(Object.entries(initial));
	return {
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		getItem: (k: string) => map.get(k) ?? null,
		key: (i: number) => [...map.keys()][i] ?? null,
		removeItem: (k: string) => void map.delete(k),
		setItem: (k: string, v: string) => {
			if (v.length > room) throw new DOMException('full', 'QuotaExceededError');
			map.set(k, v);
		}
	};
}

/** Heart `n`, its cuts unlike the others'. */
function heart(n: number, over: Partial<HeartDesign> = {}): HeartDesign {
	const fingers = createDefaultFingers({ x: 3, y: 3 });
	fingers[1]!.segments[0]!.p1.y += n / 10;
	return { id: `heart-${n}`, name: `Hjerte ${n}`, author: '', weaveParity: 0, gridSize: { x: 3, y: 3 }, fingers, ...over };
}
const ids = (storage: Storage | null) => readHistory(storage).map(({ design }) => design.id);

describe('the hearts worked on', () => {
	it('are none in an empty browser, without storage, or where what is stored is no list', () => {
		for (const storage of [null, fakeStorage(), ...['{', 'null', '[]', '{"v":2,"entries":[]}', '{"v":1,"entries":[null,{"design":{}}]}'].map((s) => fakeStorage({ [HISTORY_KEY]: s }))])
			expect(ids(storage)).toEqual([]);
	});

	it('come newest first, each once, as it was last', () => {
		const storage = fakeStorage();
		noteWorkedOn(heart(1), 1, storage);
		noteWorkedOn(heart(2), 2, storage);
		noteWorkedOn(heart(1, { name: 'Igen' }), 3, storage);
		expect(readHistory(storage).map(({ design, savedAt }) => [design.id, design.name, savedAt])).toEqual([['heart-1', 'Igen', 3], ['heart-2', 'Hjerte 2', 2]]);
	});

	it('hold the same cuts once', () => {
		const storage = fakeStorage();
		noteWorkedOn(heart(1), 1, storage);
		noteWorkedOn(heart(1, { id: 'other' }), 2, storage);
		noteWorkedOn(heart(1, { id: 'turned', weaveParity: 1 }), 3, storage);
		expect(ids(storage)).toEqual(['turned', 'other']);
	});

	it('are the newest that there is room for', () => {
		const storage = fakeStorage();
		for (let n = 1; n <= MAX_ENTRIES + 3; n++) noteWorkedOn(heart(n), n, storage);
		expect(ids(storage)).toHaveLength(MAX_ENTRIES);
		expect(ids(storage)[0]).toBe(`heart-${MAX_ENTRIES + 3}`);
		for (let n = 100; n < 104; n++) noteWorkedOn(heart(n, { description: 'x'.repeat(MAX_LENGTH / 3) }), n, storage);
		expect(ids(storage)).toEqual(['heart-103', 'heart-102']);
		const small = fakeStorage({}, 4000);
		for (let n = 1; n <= 9; n++) noteWorkedOn(heart(n), n, small);
		expect(ids(small)[0]).toBe('heart-9');
		expect(ids(small).length).toBeLessThan(9);
	});

	it('can be taken off', () => {
		const storage = fakeStorage();
		noteWorkedOn(heart(1), 1, storage);
		noteWorkedOn(heart(2), 2, storage);
		forgetWorkedOn('heart-2', storage);
		expect(ids(storage)).toEqual(['heart-1']);
	});

	it('take in the one draft kept before the list, and only once', () => {
		const storage = fakeStorage({ [DRAFT_KEY]: DRAFT_JSON });
		expect(readHistory(storage)).toMatchObject([{ design: { id: 'user-5b0c9a7e', name: 'Mit hjerte' }, savedAt: 1762790400000 }]);
		noteWorkedOn(heart(1), 1762790400001, storage);
		expect(ids(storage)).toEqual(['heart-1', 'user-5b0c9a7e']);
		expect(storage.getItem(DRAFT_KEY)).toBeNull();
		forgetWorkedOn('user-5b0c9a7e', storage);
		expect(ids(storage)).toEqual(['heart-1']);
	});
});

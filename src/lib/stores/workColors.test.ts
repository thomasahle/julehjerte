import { describe, expect, it, vi } from 'vitest';
import { PALETTE, pairIndex } from '$lib/utils/palette';

vi.mock('$app/environment', () => ({ browser: true }));

/** A minimal in-memory Storage (Node's own global localStorage is unusable here), as colorMode.test.ts has. */
function installStorage() {
	const map = new Map<string, string>();
	const storage = {
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		getItem: (k: string) => map.get(k) ?? null,
		key: (i: number) => [...map.keys()][i] ?? null,
		removeItem: (k: string) => void map.delete(k),
		setItem: (k: string, v: string) => void map.set(k, String(v))
	};
	Object.defineProperty(window, 'localStorage', { configurable: true, get: () => storage });
}

async function fresh() {
	vi.resetModules();
	installStorage();
	document.documentElement.className = '';
	return { work: await import('./workColors'), mode: await import('./colorMode'), colors: await import('./colors') };
}

describe('the colours of the heart being designed', () => {
	it("makes ids that fall in the work's slot, so the saved heart keeps the colours it was drawn in", async () => {
		const { work } = await fresh();
		for (let round = 0; round < 5; round++) {
			work.startWork();
			for (let i = 0; i < 5; i++) expect(pairIndex(work.workId())).toBe(work.workSlot());
			expect(pairIndex(work.workId(() => `user-${crypto.randomUUID()}`))).toBe(work.workSlot());
		}
	});

	it('takes the slot of a heart that is opened', async () => {
		const { work } = await fresh();
		work.startWork('heart-1700000000000-abcdefg');
		expect(work.workSlot()).toBe(pairIndex('heart-1700000000000-abcdefg'));
	});

	it("shows the slot's pair of the shuffle, the same as the heart's page, and the site's pair with the mode off", async () => {
		const { work, mode, colors } = await fresh();
		colors.setColors({ left: '#ffffff', right: '#c8102e' });
		mode.turnOffColorMode();
		work.startWork();
		const seen: { left: string; right: string }[] = [];
		const leave = work.subscribeWorkColors((pair) => seen.push(pair));
		expect(work.workColors()).toEqual({ left: '#ffffff', right: '#c8102e' });
		const shuffle = mode.shuffleColorMode();
		const pair = (index: number) => ({ left: PALETTE[index].left, right: PALETTE[index].right });
		expect(seen.at(-1)).toEqual(pair(shuffle[work.workSlot()]));
		const id = work.workId();
		expect(work.heartColors(id)).toEqual(work.workColors());
		work.startWork('classic-3x3');
		expect(seen.at(-1)).toEqual(pair(shuffle[pairIndex('classic-3x3')]));
		leave();
	});
});

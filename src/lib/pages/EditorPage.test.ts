import { createStraightFingers } from '$lib/editor/defaultCuts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import boelgerSvg from '../../../static/hearts/boelger.svg?raw';
import type { HeartDesign, Vec } from '$lib/types/heart';
import { parseHeartFromSVG, serializeHeartDesign } from '$lib/utils/heartDesign';
import { noteWorkedOn, readHistory } from '$lib/editor/earlierHearts';
import { handoffToDraw } from '$lib/editor/handoff';
import { getUserCollection, saveUserDesign } from '$lib/stores/collection';
// The Escher tab's panel, which Tegn loads when a heart opens on the tab, loaded ahead.
import '$lib/components/pattern/EscherPanel.svelte';

// The page saves only in a browser.
vi.mock('$app/environment', () => ({ browser: true, dev: false, building: false, version: 'test' }));

// The router's part in the page's address: the browser's own.
vi.mock('$app/navigation', async (original) => ({
	...(await original<typeof import('$app/navigation')>()),
	replaceState: (url: string) => window.history.replaceState(null, '', url)
}));

const { default: EditorPage } = await import('./EditorPage.svelte');

/** The browser's localStorage, in memory. */
const stored = new Map<string, string>();
const storage: Storage = {
	get length() {
		return stored.size;
	},
	clear: () => stored.clear(),
	getItem: (k) => stored.get(k) ?? null,
	key: (i) => [...stored.keys()][i] ?? null,
	removeItem: (k) => void stored.delete(k),
	setItem: (k, v) => void stored.set(k, String(v))
};

const boelger = (): HeartDesign => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	try {
		return parseHeartFromSVG(boelgerSvg, 'boelger.svg')!;
	} finally {
		warn.mockRestore();
	}
};

const cleanup: (() => Promise<void> | void)[] = [];
beforeEach(() => {
	// jsdom has no SVG layout: pointer events are in the heart's own units (see PaperHeart.test.ts).
	vi.stubGlobal('DOMPoint', class {
		constructor(public x: number, public y: number) {}
		matrixTransform() {
			return this;
		}
	});
	Object.defineProperty(SVGElement.prototype, 'getScreenCTM', { configurable: true, value: () => ({ inverse: () => ({}) }) });
	vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
	stored.clear();
	// A visitor who has been here before: the help does not open by itself.
	stored.set('editor.introSeen', '1');
	Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(async () => {
	for (const dispose of cleanup.splice(0)) await dispose();
	vi.useRealTimers();
	delete (SVGElement.prototype as unknown as Record<string, unknown>).getScreenCTM;
	vi.unstubAllGlobals();
	window.history.replaceState(null, '', '/');
});

function render(address = '/editor/') {
	window.history.replaceState(null, '', address);
	const target = document.createElement('div');
	document.body.appendChild(target);
	const component = mount(EditorPage, { target, props: {} });
	flushSync();
	cleanup.push(async () => {
		await unmount(component);
		target.remove();
	});
	// The heart's name and author have no field here: the page says them on its root (data-heart-…).
	const carried = () => target.querySelector<HTMLElement>('.editor')!.dataset;
	return {
		target,
		svg: () => target.querySelector<SVGSVGElement>('.canvas-wrapper > svg')!,
		/** The hit path of the cut drawn `index`th: the left lobe's from its top edge, then the right's from its left edge. */
		cut: (index: number) => target.querySelectorAll<SVGPathElement>('path[stroke-opacity="0.001"]')[index]!,
		cuts: () => target.querySelectorAll('path[stroke-opacity="0.001"]').length,
		name: () => carried().heartName,
		author: () => carried().heartAuthor,
		unsaved: () => carried().heartUnsaved === 'true'
	};
}

function send(target: Element, type: string, p: Vec) {
	target.dispatchEvent(
		new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: p.x, clientY: p.y, bubbles: true })
	);
	flushSync();
}

/** The autosave's wait, run out. */
function autosave() {
	vi.advanceTimersByTime(600);
	flushSync();
}

// The blank 3 × 3 heart: the square from 187.5 to 412.5 each way, L-0 its top edge, R-2 the right
// lobe's cut at x = 337.5.
const L0 = 0;
const R2 = 6;

type Page = ReturnType<typeof render>;
/** Drags the blank heart's R-2 `by` to the right. */
function dragR2(page: Page, by: number) {
	const at = { x: 337.5, y: 260 };
	send(page.cut(R2), 'pointerdown', at);
	send(page.svg(), 'pointermove', { x: at.x + by / 2, y: at.y });
	send(page.svg(), 'pointermove', { x: at.x + by, y: at.y });
	send(page.svg(), 'pointerup', { x: at.x + by, y: at.y });
}
/** "Tidligere hjerter" unfolded. */
async function openMenu(page: Page) {
	const button = page.target.querySelector<HTMLButtonElement>('.history-button')!;
	button.focus();
	button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
	flushSync();
	await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
}
/** The hearts on the list. */
const rows = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]:not([data-forget])')];
function press(item: HTMLElement) {
	item.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
	item.click();
	flushSync();
}

describe('the editor page', () => {
	it('opens blank, named, with nothing to save', () => {
		const page = render();
		expect(page.name()).toBe('Mit hjerte');
		expect(page.cuts()).toBe(8);
		expect(page.unsaved()).toBe(false);
		autosave();
		expect(readHistory(storage)).toEqual([]);
	});

	it('opens a plain check with straight cuts (?strips=), as a new heart with nothing to save', () => {
		const page = render('/editor/?strips=5');
		expect(page.name()).toBe('Mit hjerte');
		// Five strips a half: six cuts and edges in each.
		expect(page.cuts()).toBe(12);
		expect(page.unsaved()).toBe(false);
		autosave();
		expect(readHistory(storage)).toEqual([]);
		for (const { segments: [s] } of createStraightFingers(5)) expect((s!.p1.x - s!.p0.x) * (s!.p3.y - s!.p0.y)).toBeCloseTo((s!.p1.y - s!.p0.y) * (s!.p3.x - s!.p0.x));
	});

	it.each(['1', '21', '4.5', 'x', ''])('opens blank for a number of strips it has not (?strips=%s)', (strips) => {
		expect(render(`/editor/?strips=${strips}`).cuts()).toBe(8);
	});

	it('opens the help by itself on the first visit only, and never on the Escher tab', () => {
		stored.clear();
		const help = (page: ReturnType<typeof render>) => page.target.querySelector('[role="dialog"]');
		expect(help(render('/editor/?tab=escher'))).toBeNull();
		const page = render();
		expect(help(page)?.querySelectorAll('.step')).toHaveLength(5);
		expect(help(page)?.querySelector('details')?.open).toBe(false);
		help(page)!.querySelector<HTMLButtonElement>('.foot button')!.click();
		flushSync();
		expect(help(page)).toBeNull();
		const again = render();
		expect(help(again)).toBeNull();
		// The button opens the same window, with the rest of the help unfolded.
		again.target.querySelector<HTMLButtonElement>('button[aria-label="Hjælp"]')!.click();
		flushSync();
		expect(help(again)?.querySelectorAll('.step')).toHaveLength(5);
		expect(help(again)?.querySelector('details')?.open).toBe(true);
	});

	it('takes a drag as an edit once it is let go: unsaved, then kept with the cut where it was dragged', () => {
		const page = render();
		const at = { x: 337.5, y: 260 };
		send(page.cut(R2), 'pointerdown', at);
		send(page.svg(), 'pointermove', { x: at.x + 4, y: at.y });
		send(page.svg(), 'pointermove', { x: at.x + 8, y: at.y });
		send(page.svg(), 'pointerup', { x: at.x + 8, y: at.y });
		expect(page.unsaved()).toBe(true);
		expect(readHistory(storage)).toEqual([]);
		autosave();
		const r2 = readHistory(storage)[0]!.design.fingers.find((f) => f.id === 'R-2')!;
		expect(r2.segments[0]!.p0.x).toBeCloseTo(337.5 + 8);
		// taken back with Fortryd: nothing left unsaved
		page.target.querySelector<HTMLButtonElement>('button[aria-label="Fortryd"]')!.click();
		flushSync();
		expect(page.unsaved()).toBe(false);
		// ... and what was drawn is kept, the next edit being a heart of its own
		dragR2(page, 20);
		autosave();
		const kept = readHistory(storage);
		expect(kept).toHaveLength(2);
		expect(kept[1]!.design.fingers.find((f) => f.id === 'R-2')!.segments[0]!.p0.x).toBeCloseTo(337.5 + 8);
	});

	it('keeps a drag going on when the page is left in the middle of it', () => {
		const page = render();
		const at = { x: 337.5, y: 260 };
		send(page.cut(R2), 'pointerdown', at);
		send(page.svg(), 'pointermove', { x: at.x + 8, y: at.y });
		window.dispatchEvent(new Event('beforeunload'));
		const r2 = readHistory(storage)[0]!.design.fingers.find((f) => f.id === 'R-2')!;
		expect(r2.segments[0]!.p0.x).toBeCloseTo(337.5 + 8);
		send(page.svg(), 'pointerup', { x: at.x + 8, y: at.y });
	});

	it('takes an edge pulled in too little for a strip, which goes back, as an edit that leaves nothing unsaved', () => {
		const page = render();
		const at = { x: 300, y: 187.5 };
		send(page.cut(L0), 'pointerdown', at);
		send(page.svg(), 'pointermove', { x: at.x, y: at.y + 1 });
		send(page.svg(), 'pointerup', { x: at.x, y: at.y + 1 });
		expect(page.cuts()).toBe(8);
		expect(page.unsaved()).toBe(false);
		autosave();
		expect(readHistory(storage)).toEqual([]);
	});

	it('copies a gallery heart (?from=) as the visitor’s own, with nothing to save until it is edited', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => boelgerSvg })));
		const page = render('/editor/?from=boelger');
		await vi.waitFor(() => expect(page.cuts()).toBe(10));
		expect(page.name()).toBe('Bølger (Kopi)');
		expect(page.author()).toBe('');
		expect(page.unsaved()).toBe(false);
		autosave();
		expect(readHistory(storage)).toEqual([]);
	});

	it('opens a shared link (#design=) as a copy that keeps its author', () => {
		const design = { ...boelger(), author: 'Ida' };
		const payload = encodeURIComponent(JSON.stringify(serializeHeartDesign(design)));
		const page = render(`/editor/#design=${payload}`);
		expect(page.cuts()).toBe(10);
		expect(page.name()).toBe('Bølger (Kopi)');
		expect(page.author()).toBe('Ida');
		expect(page.unsaved()).toBe(false);
	});

	it('opens a heart of "Mine hjerter" (?edit=true) as itself, and saves a drag back into the collection', () => {
		const design = { ...boelger(), id: 'heart-mine', name: 'Mine bølger' };
		saveUserDesign(design);
		const payload = encodeURIComponent(JSON.stringify(serializeHeartDesign(design)));
		const page = render(`/editor/?edit=true#design=${payload}`);
		expect(page.name()).toBe('Mine bølger');
		const at = { x: 300, y: 250 };
		send(page.cut(7), 'pointerdown', at);
		send(page.svg(), 'pointermove', { x: at.x + 5, y: at.y });
		send(page.svg(), 'pointerup', { x: at.x + 5, y: at.y });
		expect(page.unsaved()).toBe(false);
		autosave();
		expect(readHistory(storage).map(({ design }) => design.id)).toEqual(['heart-mine']);
		const saved = getUserCollection().find((h) => h.id === 'heart-mine')!;
		expect(JSON.stringify(saved.fingers)).not.toBe(JSON.stringify(design.fingers));
	});

	it('opens an earlier heart from the list, and keeps the one on screen on it', async () => {
		noteWorkedOn({ ...boelger(), id: 'heart-earlier', name: 'Min gamle' }, 1, storage);
		const page = render();
		// Nothing asks about it.
		expect(page.name()).toBe('Mit hjerte');
		expect(page.target.querySelector('.canvas-notice button')).toBeNull();
		dragR2(page, 20);
		// Before the autosave has run: opening the other heart writes this one first.
		await openMenu(page);
		expect(rows()).toHaveLength(1);
		press(rows()[0]!);
		expect(page.name()).toBe('Min gamle');
		expect(page.cuts()).toBe(10);
		expect(page.unsaved()).toBe(true);
		autosave();
		const [first, second] = readHistory(storage).map(({ design }) => design);
		expect(first!.fingers.find((f) => f.id === 'R-2')!.segments[0]!.p0.x).toBeCloseTo(357.5);
		expect(second!.id).toBe('heart-earlier');
	});

	it('leaves an earlier heart on the list when it is started over ("Start forfra")', async () => {
		noteWorkedOn({ ...boelger(), id: 'heart-earlier', pattern: undefined }, 1, storage);
		const page = render();
		await openMenu(page);
		press(rows()[0]!);
		[...page.target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Start forfra')!.click();
		flushSync();
		dragR2(page, 20);
		autosave();
		const kept = readHistory(storage);
		expect(kept).toHaveLength(2);
		expect(kept[1]!.design.id).toBe('heart-earlier');
		expect(kept[1]!.design.fingers).toHaveLength(boelger().fingers.length);
	});

	it('opens an earlier heart that is in "Mine hjerter" as it is saved there', async () => {
		noteWorkedOn({ ...boelger(), id: 'heart-mine', name: 'Gammelt navn' }, 1, storage);
		saveUserDesign({ ...boelger(), id: 'heart-mine', name: 'Mine bølger' });
		const page = render();
		await openMenu(page);
		press(rows()[0]!);
		expect(page.name()).toBe('Mine bølger');
		expect(page.unsaved()).toBe(false);
	});

	it('takes a heart off the list, the list staying open', async () => {
		noteWorkedOn({ ...boelger(), id: 'heart-earlier' }, 1, storage);
		const page = render();
		await openMenu(page);
		press(document.querySelector<HTMLElement>('[data-forget]')!);
		await vi.waitFor(() => expect(rows()).toHaveLength(0));
		expect(readHistory(storage)).toEqual([]);
		expect(document.querySelector('[role="menu"]')?.textContent).toContain('kan findes igen');
	});

	it('opens an imported SVG as a new heart, kept on the list', async () => {
		const page = render();
		// "Importér SVG" is one of the actions behind "Avanceret".
		page.target.querySelector<HTMLButtonElement>('.action-buttons .advanced')!.click();
		flushSync();
		const input = page.target.querySelector<HTMLInputElement>('#import-svg')!;
		Object.defineProperty(input, 'files', { configurable: true, value: [new File([boelgerSvg], 'boelger.svg', { type: 'image/svg+xml' })] });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		await vi.waitFor(() => expect(page.cuts()).toBe(10));
		flushSync();
		expect(page.name()).toBe('Bølger');
		expect(page.unsaved()).toBe(true);
		autosave();
		expect(readHistory(storage)[0]?.design.name).toBe('Bølger');
	});

	it('opens the heart Mal found (?from=session) by its own name, as work not saved', () => {
		handoffToDraw({ ...boelger(), id: 'heart-mal', name: 'Stjerne fra billede', author: '' });
		const page = render('/editor/?from=session');
		expect(page.cuts()).toBe(10);
		expect(page.name()).toBe('Stjerne fra billede');
		expect(page.unsaved()).toBe(true);
		autosave();
		expect(readHistory(storage)[0]?.design.name).toBe('Stjerne fra billede');
	});

	describe('reloaded', () => {
		/** The page as a reload opens it: its address as it is now. */
		const reload = async () => {
			window.dispatchEvent(new Event('beforeunload'));
			for (const dispose of cleanup.splice(0)) await dispose();
			return render(window.location.pathname + window.location.search + window.location.hash);
		};
		const drag7 = (page: Page) => {
			const at = { x: 300, y: 250 };
			send(page.cut(7), 'pointerdown', at);
			send(page.svg(), 'pointermove', { x: at.x + 5, y: at.y });
			send(page.svg(), 'pointerup', { x: at.x + 5, y: at.y });
		};
		/** The cuts, to the tenth: a stored heart's numbers are rounded. */
		const drawn = (page: Page) => Array.from({ length: page.cuts() }, (_, k) => page.cut(k).getAttribute('d')!.match(/-?[\d.]+/g)!.map((n) => Math.round(Number(n) * 10) / 10 + 0));

		it('keeps a copy of a gallery heart as it was drawn on; opened from the heart again, it is the original', async () => {
			vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => boelgerSvg })));
			const page = render('/editor/?from=boelger&returnTo=detail');
			await vi.waitFor(() => expect(page.cuts()).toBe(10));
			const original = drawn(page);
			expect(window.location.hash).toBe('');
			drag7(page);
			const mine = drawn(page);
			expect(mine).not.toEqual(original);
			// At once, not after the autosave's wait.
			const again = await reload();
			expect(drawn(again)).toEqual(mine);
			expect(again.name()).toBe('Bølger (Kopi)');
			expect(again.unsaved()).toBe(true);
			// Drawn on and reloaded once more, it is still the one heart.
			drag7(again);
			const more = drawn(again);
			expect(drawn(await reload())).toEqual(more);
			expect(readHistory(storage)).toHaveLength(1);
			for (const dispose of cleanup.splice(0)) await dispose();
			const fresh = render('/editor/?from=boelger&returnTo=detail');
			await vi.waitFor(() => expect(fresh.cuts()).toBe(10));
			expect(drawn(fresh)).toEqual(original);
		});

		it('keeps a new heart, and one opened from the list', async () => {
			noteWorkedOn({ ...boelger(), id: 'heart-earlier', name: 'Min gamle' }, 1, storage);
			const page = render();
			dragR2(page, 20);
			const mine = drawn(page);
			const again = await reload();
			expect(drawn(again)).toEqual(mine);
			await openMenu(again);
			press(rows()[0]!);
			expect(again.name()).toBe('Min gamle');
			expect((await reload()).name()).toBe('Min gamle');
		});

		it('is plain after "Start forfra", and opens the original where the browser does not have the drawing', async () => {
			vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => boelgerSvg })));
			const page = render('/editor/?from=boelger#work=heart-gone');
			await vi.waitFor(() => expect(page.cuts()).toBe(10));
			expect(page.unsaved()).toBe(false);
			drag7(page);
			[...page.target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Start forfra')!.click();
			flushSync();
			expect(window.location.search + window.location.hash).toBe('');
			const again = await reload();
			expect(again.name()).toBe('Mit hjerte');
			expect(again.unsaved()).toBe(false);
			expect(readHistory(storage)).toHaveLength(1);
		});

		it('keeps the heart Mal found', async () => {
			handoffToDraw({ ...boelger(), id: 'heart-mal', name: 'Stjerne fra billede', author: '' });
			render('/editor/?from=session');
			autosave();
			const again = await reload();
			expect(again.name()).toBe('Stjerne fra billede');
			expect(again.cuts()).toBe(10);
		});
	});
});

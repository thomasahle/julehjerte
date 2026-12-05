/**
 * The paper pair of the heart being designed, in Tegn, Mal and the design pages.
 *
 * In the colourful mode ($lib/stores/colorMode) a heart's pair follows from its id (palette.pairIndex),
 * and a new heart has no id until it is saved. The designers used to show the site's red and white
 * meanwhile, so the heart changed colour as it arrived on its own page, and again in the PDF's picture
 * (user test, December 2026). Now the work has a palette slot from the start: the designers show that
 * slot's pair, and every id made for the heart (`workId`) is one that falls in the slot, so the heart
 * keeps its colours from the first sketch to its card in "Mine hjerter".
 *
 * The slot is the module's, not a page's: Tegn, Mal and the design pages hand the heart to one another
 * by client-side navigation, and it keeps its colours on the way. A heart opened from somewhere
 * (`startWork(id)`) brings its own slot; a new one (`startWork()`) is dealt one.
 */
import { PALETTE, pairIndex } from '$lib/utils/palette';
import { getColors, subscribeColors, type HeartColors } from '$lib/stores/colors';
import { getPermutation, subscribeColorMode } from '$lib/stores/colorMode';
import { newHeartId } from '$lib/stores/collection';

let slot: number | null = null;
const listeners = new Set<() => void>();

const dealt = () => Math.floor(Math.random() * PALETTE.length);

/** The slot of the heart being worked on; dealt on first use. */
export function workSlot(): number {
	return (slot ??= dealt());
}

/** Another heart is taken up: the one with this id, or without one a new heart. */
export function startWork(fromId?: string | null): void {
	slot = fromId ? pairIndex(fromId) : dealt();
	for (const tell of listeners) tell();
}

/** An id for the heart being worked on: one whose pair in the colourful mode is the pair on show. */
export function workId(make: () => string = newHeartId): string {
	const wanted = workSlot();
	let id = make();
	// One id in PALETTE.length falls in the slot; the bound is for a `make` that never does.
	for (let tries = 0; pairIndex(id) !== wanted && tries < 2000; tries++) id = make();
	return id;
}

/** The pair the heart with this id shows: the site's, or in the colourful mode its slot's. */
export function heartColors(heartId: string): HeartColors {
	return slotColors(pairIndex(heartId));
}

function slotColors(at: number): HeartColors {
	const permutation = getPermutation();
	if (!permutation) return getColors();
	const { left, right } = PALETTE[permutation[at]];
	return { left, right };
}

/** The pair the heart being worked on shows. */
export function workColors(): HeartColors {
	return slotColors(workSlot());
}

/** Tells `fn` the work's pair whenever the site's pair, the shuffle or the heart worked on changes. */
export function subscribeWorkColors(fn: (colors: HeartColors) => void): () => void {
	const tell = () => fn(workColors());
	const leaveColors = subscribeColors(tell), leaveMode = subscribeColorMode(tell);
	listeners.add(tell);
	return () => {
		leaveColors();
		leaveMode();
		listeners.delete(tell);
	};
}

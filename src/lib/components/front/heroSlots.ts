/**
 * The hero's hanging-heart slots — docs/redesign/DESIGN.md §3 "Hero".
 *
 * A slot is a fixed position/size/ribbon/sway-delay inside the hero's hearts
 * block; only *which heart* hangs in it changes (the prerendered set is swapped
 * for a random one after hydration). Because the geometry never moves, the swap
 * costs nothing but a fade-in and never shifts the layout.
 *
 * Slots are listed in DOM order, i.e. longest ribbon first, so a long ribbon
 * passes *behind* the hearts that hang higher up.
 */
import type { Placed } from '$lib/landscape';

export interface HeroSlot {
	/** Absolute placement inside the hearts block (which is position: relative). */
	style: string;
	/** Heart width in px. */
	size: number;
	/** Visible ribbon length in px above the heart. */
	ribbon: number;
	/** How far into the sway cycle the heart starts, in seconds — see $lib/utils/sway. */
	delay: number;
}

/** The five slots of the 640x560 desktop block (900 to 1399px). */
export const HERO_SLOTS_DESKTOP: readonly HeroSlot[] = [
	{ style: 'left: 230px; top: 0;', size: 96, ribbon: 300, delay: 4.4 },
	{ style: 'left: 470px; top: 0;', size: 125, ribbon: 240, delay: 3.5 },
	{ style: 'left: 300px; top: 0;', size: 170, ribbon: 120, delay: 1.4 },
	{ style: 'left: 40px; top: 0;', size: 220, ribbon: 40, delay: 0 },
	{ style: 'left: 500px; top: 0;', size: 140, ribbon: 26, delay: 2.6 }
];

/**
 * The ten slots of the wide hero (>= 1400px): five on each side of the text,
 * which stands in the middle. `across` is how far from the edge of the block to
 * the text the heart's middle hangs, 0 to 1, so the two sides open with the
 * window; the block's `--side` (Hero.svelte) is that distance.
 */
const side = (from: 'left' | 'right', across: number) =>
	`${from}: calc(50% - var(--text-half) - var(--side) * ${(1 - across).toFixed(3)}); top: 0; ` +
	`transform: translateX(${from === 'left' ? '-50%' : '50%'}) scale(var(--fit)); transform-origin: 50% 0;`;

export const HERO_SLOTS_WIDE: readonly HeroSlot[] = [
	{ style: side('right', 0.833), size: 100, ribbon: 310, delay: 4.4 },
	{ style: side('left', 0.836), size: 104, ribbon: 300, delay: 5.2 },
	{ style: side('right', 0.272), size: 130, ribbon: 250, delay: 3.5 },
	{ style: side('left', 0.276), size: 130, ribbon: 250, delay: 0.8 },
	{ style: side('left', 0.551), size: 205, ribbon: 96, delay: 0 },
	{ style: side('right', 0.566), size: 200, ribbon: 96, delay: 1.4 },
	{ style: side('left', 0.882), size: 120, ribbon: 40, delay: 2.1 },
	{ style: side('right', 0.869), size: 124, ribbon: 36, delay: 2.6 },
	{ style: side('left', 0.202), size: 120, ribbon: 24, delay: 6.1 },
	{ style: side('right', 0.195), size: 120, ribbon: 24, delay: 5.6 }
];

/** The three slots of the stacked hero (< 900px): left, right, big one centred. */
export const HERO_SLOTS_MOBILE: readonly HeroSlot[] = [
	{ style: 'left: 4%; top: 0;', size: 96, ribbon: 130, delay: 1.4 },
	{ style: 'right: 4%; top: 0;', size: 90, ribbon: 96, delay: 2.6 },
	{ style: 'left: calc(50% - 85px); top: 0;', size: 170, ribbon: 40, delay: 0 }
];

/** Gold stars in the stacked hero's sky overlay: [x, y, scale] in a 420x300 box. */
export const HERO_SKY_STARS: readonly Placed[] = [
	[40, 42, 0.5],
	[112, 22, 0.38],
	[332, 30, 0.5],
	[392, 92, 0.4],
	[58, 252, 0.4],
	[372, 242, 0.45],
	[214, 18, 0.34]
];

/** White snow dots in the same overlay: [cx, cy, r]. */
export const HERO_SKY_DOTS: readonly Placed[] = [
	[150, 30, 2.5],
	[300, 62, 2],
	[28, 172, 2],
	[402, 200, 2.5],
	[200, 252, 2],
	[250, 60, 1.8]
];

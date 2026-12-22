/**
 * How wide the paper handle a heart hangs in is (HangingHeart): every heart has its own width, from
 * the narrow strip all of them had until 2026-12-22 up to twice that. It follows the heart's id, so a
 * heart hangs in the same handle on its card, at the top of the front page and on its own page.
 */
import { stableHash } from './palette';

/** The narrowest handle, as a share of the heart's width. The widest is twice as wide. */
export const HANDLE_WIDTH = 0.055;

/** The width of a heart's handle in units of the narrowest: 1 up to 2; 1 for a heart without an id. */
export function handleScale(heartId: string | undefined): number {
	return heartId ? 1 + (stableHash(heartId) % 101) / 100 : 1;
}

/** The handle's CSS width, a share of the block it hangs in, so it holds at every size. */
export function handleWidth(heartId: string | undefined): string {
	return `${(100 * HANDLE_WIDTH * handleScale(heartId)).toFixed(2)}%`;
}

/** The heart's number of strips each way, read from what the editor is given. */
import type { Finger, GridSize } from '$lib/types/heart';
import { clampInt } from '$lib/utils/math';
import { MAX_GRID_SIZE, MIN_GRID_SIZE } from '$lib/constants';

/** A size as the editor keeps it, from a number (the same both ways) or a pair, kept within the allowed range. */
export function normalizeGridSize(raw: GridSize | number): GridSize {
	if (typeof raw === 'number' && Number.isFinite(raw)) {
		const n = clampInt(raw, MIN_GRID_SIZE, MAX_GRID_SIZE);
		return { x: n, y: n };
	}
	const x = (raw as GridSize)?.x;
	const y = (raw as GridSize)?.y;
	if (typeof x === 'number' && typeof y === 'number') {
		return { x: clampInt(x, MIN_GRID_SIZE, MAX_GRID_SIZE), y: clampInt(y, MIN_GRID_SIZE, MAX_GRID_SIZE) };
	}
	return { x: 3, y: 3 };
}

/** The size the cuts themselves say: one strip fewer than cuts, each way. `fallbackGridSize` is returned itself when it agrees. */
export function inferGridSizeFromFingers(curFingers: Finger[], fallbackGridSize: GridSize): GridSize {
	const leftCount = curFingers.filter((f) => f.lobe === 'left').length;
	const rightCount = curFingers.filter((f) => f.lobe === 'right').length;
	// Boundaries include the two outer edges, so strips = boundaries - 1.
	const x = clampInt(rightCount - 1, MIN_GRID_SIZE, MAX_GRID_SIZE);
	const y = clampInt(leftCount - 1, MIN_GRID_SIZE, MAX_GRID_SIZE);
	if (x === fallbackGridSize.x && y === fallbackGridSize.y) return fallbackGridSize;
	return { x, y };
}

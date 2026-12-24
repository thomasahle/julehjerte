/** The cuts a new heart starts with: the square's edges straight, the cuts between them gently bowed. */
import type { Finger, GridSize, Vec } from '$lib/types/heart';
import { CENTER, STRIP_WIDTH } from '$lib/constants';
import { normalizeGridSize } from './gridSize';

export function createDefaultFingers(sizeInput: GridSize): Finger[] {
	const size = normalizeGridSize(sizeInput);
	const width = size.x * STRIP_WIDTH;
	const height = size.y * STRIP_WIDTH;
	const left = CENTER.x - width / 2;
	const top = CENTER.y - height / 2;
	const right = left + width;
	const bottom = top + height;

	const result: Finger[] = [];
	const boundariesLeft = Math.max(0, size.y + 1);
	const boundariesRight = Math.max(0, size.x + 1);

	for (let i = 0; i < boundariesLeft; i++) {
		const t = size.y ? i / size.y : 0;
		const y = top + t * height;
		const p0: Vec = { x: right, y };
		const p3: Vec = { x: left, y };

		const isEdge = i === 0 || i === size.y;
		const bow = (t - 0.5) * height * 0.12;
		const p1: Vec = isEdge ? { ...p0 } : { x: p0.x - width * 0.3, y: p0.y + bow };
		const p2: Vec = isEdge ? { ...p3 } : { x: p3.x + width * 0.3, y: p3.y - bow };

		result.push({ id: `L-${i}`, lobe: 'left', segments: [{ p0, p1, p2, p3 }] });
	}

	for (let i = 0; i < boundariesRight; i++) {
		const t = size.x ? i / size.x : 0;
		const x = left + t * width;
		const p0: Vec = { x, y: bottom };
		const p3: Vec = { x, y: top };

		const isEdge = i === 0 || i === size.x;
		const bow = (t - 0.5) * width * 0.12;
		const p1: Vec = isEdge ? { ...p0 } : { x: p0.x + bow, y: p0.y - height * 0.3 };
		const p2: Vec = isEdge ? { ...p3 } : { x: p3.x - bow, y: p3.y + height * 0.3 };

		result.push({ id: `R-${i}`, lobe: 'right', segments: [{ p0, p1, p2, p3 }] });
	}

	return result;
}

/** The same cuts straight: the classic check, `n` strips in each half. */
export function createStraightFingers(n: number): Finger[] {
	return createDefaultFingers({ x: n, y: n }).map((finger) => ({
		...finger,
		segments: finger.segments.map(({ p0, p3 }) => {
			const at = (t: number): Vec => ({ x: p0.x + (p3.x - p0.x) * t, y: p0.y + (p3.y - p0.y) * t });
			return { p0, p1: at(1 / 3), p2: at(2 / 3), p3 };
		})
	}));
}

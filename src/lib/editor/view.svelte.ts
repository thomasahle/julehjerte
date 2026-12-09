/**
 * How the editor looks at the heart: zoom, pan and the band the heart is fitted into.
 *
 * The drawing surface is the whole canvas area, so a zoomed heart carries on under the floating
 * rail and panel instead of being cut off at their edges. The band those two leave free is
 * measured separately (`fitBand`) and is what the *fit* targets: at zoom 1 the heart fills that
 * band and is centred in it, not in the canvas. `fitScale` and `fitOffset` are that band expressed
 * against the SVG's own box: a scale and a screen-pixel offset that are 1 and 0 whenever there is
 * no band (the fixed-size instance, the mobile editor, before the first measurement).
 */
import { clamp } from '$lib/utils/math';
import { getTouchCenter, getTouchDistance } from './input';
import { wheelZoomFactor } from './wheelZoom';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 20.0;

type Offset = { x: number; y: number };
export type ViewBoxRect = { x: number; y: number; width: number; height: number };

/** What the view reads from the editor that owns it. */
type ViewSource = {
	/** The drawing's <svg>, once mounted. */
	svg: () => SVGSVGElement | null;
	/** The heart's square on screen at zoom 1 without a band, in px. */
	size: () => number;
	viewBox: () => ViewBoxRect;
};

export class EditorView {
	zoom = $state(1.0);
	/** Screen px, relative to the SVG's centre (camera-style). */
	pan = $state<Offset>({ x: 0, y: 0 });
	/** The canvas' own box, as last measured. */
	canvasBox = $state<{ width: number; height: number } | null>(null);
	/** The free band inside the canvas, measured against the canvas' corner. */
	fitBand = $state<{ left: number; top: number; width: number; height: number } | null>(null);

	readonly #source: ViewSource;

	// Touch pinch tracking
	#pinchStartDistance = 0;
	#pinchStartZoom = 1.0;
	#pinchCenter: Offset = { x: 0, y: 0 };
	#pinchLastCenter: Offset = { x: 0, y: 0 };

	constructor(source: ViewSource) {
		this.#source = source;
	}

	readonly fitScale = $derived.by(() => {
		if (!this.fitBand) return 1;
		const band = Math.max(1, Math.min(this.fitBand.width, this.fitBand.height));
		return band / Math.max(1, this.#source.size());
	});

	/** Screen px from the canvas' centre to the fit band's centre. */
	readonly fitOffset = $derived.by(() => {
		if (!this.fitBand || !this.canvasBox) return { x: 0, y: 0 };
		return {
			x: this.fitBand.left + this.fitBand.width / 2 - this.canvasBox.width / 2,
			y: this.fitBand.top + this.fitBand.height / 2 - this.canvasBox.height / 2
		};
	});

	/** The SVG transform that shows the heart zoomed and panned. */
	readonly transform = $derived.by(() => {
		const { x, y, width, height } = this.#source.viewBox();
		const size = this.#source.size();
		const cx = x + width / 2;
		const cy = y + height / 2;
		const scaleX = width / size;
		const scaleY = height / size;
		// Pan is measured from the band's centre, which is where the heart rests.
		const panX = (this.pan.x - this.fitOffset.x) * scaleX;
		const panY = (this.pan.y - this.fitOffset.y) * scaleY;
		return `translate(${-panX} ${-panY}) translate(${cx} ${cy}) scale(${this.zoom * this.fitScale}) translate(${-cx} ${-cy})`;
	});

	/** One screen pixel in the heart's units, so points and handles keep their size when zoomed. */
	readonly unitsPerPixel = $derived.by(() => {
		const baseScale = this.#source.viewBox().width / Math.max(1, this.#source.size());
		return baseScale / (this.zoom * this.fitScale);
	});

	clampPan(offset: Offset): Offset {
		const rect = this.#source.svg()?.getBoundingClientRect?.();
		if (!rect) return offset;

		// The heart is rendered into a square that fits the band at zoom 1. Panning
		// should be possible in any "letterboxed" area of the band, and at other zoom
		// levels clamped so the content can't be moved completely out of it — the
		// band, not the canvas, because the canvas now runs on under the rail and the
		// panel and stopping only at *its* edges would let the heart hide there.
		const viewWidth = this.fitBand?.width ?? rect.width;
		const viewHeight = this.fitBand?.height ?? rect.height;
		const contentSide = this.#source.size() * this.fitScale * this.zoom;
		const maxX = Math.max(0, Math.abs(contentSide - viewWidth) / 2);
		const maxY = Math.max(0, Math.abs(contentSide - viewHeight) / 2);

		return {
			x: clamp(offset.x, -maxX, maxX),
			y: clamp(offset.y, -maxY, maxY)
		};
	}

	/** Reset zoom and pan so the whole heart is back in view. */
	fit(): void {
		this.zoom = 1;
		this.pan = { x: 0, y: 0 };
	}

	wheel(event: WheelEvent): void {
		const svgEl = this.#source.svg();
		if (!svgEl) return;
		// Trackpad pinch gestures fire wheel events with ctrlKey=true.
		// Mouse wheels often report deltaMode=1 (lines) and should zoom by default.
		const isLineWheel = event.deltaMode === 1;
		if (event.ctrlKey || isLineWheel) {
			event.preventDefault();
			const factor = wheelZoomFactor(event.deltaY, event.deltaMode);
			const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
			if (newZoom !== this.zoom) {
				const rect = svgEl.getBoundingClientRect();
				// Measured from the heart's resting centre (the fit band's), which is
				// what the pan offset is relative to.
				const cursorX = event.clientX - rect.left - rect.width / 2 - this.fitOffset.x;
				const cursorY = event.clientY - rect.top - rect.height / 2 - this.fitOffset.y;
				const zoomDiff = 1 / this.zoom - 1 / newZoom;
				this.zoom = newZoom;
				this.pan = this.clampPan({
					x: this.pan.x + cursorX * zoomDiff,
					y: this.pan.y + cursorY * zoomDiff
				});
			}
		} else {
			// Two-finger scroll for panning (trackpad / precision wheel). Only prevent scrolling
			// the page if we actually apply a pan.
			const next = this.clampPan({
				x: this.pan.x + event.deltaX,
				y: this.pan.y + event.deltaY
			});
			if (next.x !== this.pan.x || next.y !== this.pan.y) {
				event.preventDefault();
				this.pan = next;
			}
		}
	}

	/** Two fingers are down: remember where the pinch starts. */
	pinchStart(touches: TouchList): void {
		const svgEl = this.#source.svg();
		if (!svgEl) return;
		this.#pinchStartDistance = getTouchDistance(touches);
		this.#pinchStartZoom = this.zoom;
		const rect = svgEl.getBoundingClientRect();
		const center = getTouchCenter(touches);
		this.#pinchCenter = {
			x: center.x - rect.left - rect.width / 2 - this.fitOffset.x,
			y: center.y - rect.top - rect.height / 2 - this.fitOffset.y
		};
		this.#pinchLastCenter = center;
	}

	pinchMove(touches: TouchList): void {
		if (touches.length === 2 && this.#pinchStartDistance > 0) {
			const currentDistance = getTouchDistance(touches);
			const scale = currentDistance / this.#pinchStartDistance;
			const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.#pinchStartZoom * scale));
			// Two fingers also pan: follow the drift of their midpoint.
			const center = getTouchCenter(touches);
			let next = {
				x: this.pan.x - (center.x - this.#pinchLastCenter.x),
				y: this.pan.y - (center.y - this.#pinchLastCenter.y)
			};
			this.#pinchLastCenter = center;
			if (newZoom !== this.zoom) {
				const zoomDiff = 1 / this.zoom - 1 / newZoom;
				this.zoom = newZoom;
				next = { x: next.x + this.#pinchCenter.x * zoomDiff, y: next.y + this.#pinchCenter.y * zoomDiff };
			}
			this.pan = this.clampPan(next);
		}
	}

	pinchEnd(): void {
		this.#pinchStartDistance = 0;
	}
}

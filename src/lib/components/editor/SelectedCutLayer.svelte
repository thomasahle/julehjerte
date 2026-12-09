<!--
	What the editor draws on the cut in hand: its chosen pieces in a heavier stroke, the
	curve handles of the points that show them, and its points on top.

	A point is a square, standing on a corner when the curve runs smoothly through it.
	The Escher tab's own points (`specialNodes`) are black, or round where the tile lets a
	corner move; hovered, they say what dragging them does (`titleFor`).

	Drawn in the heart's own coordinates, inside the editor's <svg>. `scale` is how many
	of those units one screen pixel is, so the points keep their size when zoomed.
-->
<script lang="ts">
	import type { Finger, Vec } from '$lib/types/heart';
	import type { SpecialNode } from '$lib/pattern/editorBridge';
	import { segmentsToPathData } from '$lib/geometry/bezierSegments';
	import { getAnchorNodeType, isHandleCollapsed } from '$lib/editor/nodes';
	import { getAnchorPositions } from '$lib/editor/curveSymmetry';

	type HandleName = 'p1' | 'p2';

	let {
		finger,
		hasIssues = false,
		selectedSegments,
		selectedAnchors,
		handleAnchors,
		specialNodes = null,
		scale,
		titleFor,
		onAnchorDown,
		onHandleDown
	}: {
		finger: Finger;
		/** The cut breaks a rule: its chosen pieces are drawn red. */
		hasIssues?: boolean;
		selectedSegments: number[];
		selectedAnchors: number[];
		/** The points whose handles show, in order along the cut. */
		handleAnchors: number[];
		specialNodes?: Map<number, SpecialNode> | null;
		scale: number;
		titleFor: (node: SpecialNode) => string;
		onAnchorDown: (e: PointerEvent, anchor: number) => void;
		onHandleDown: (e: PointerEvent, segment: number, handle: HandleName) => void;
	} = $props();

	const segs = $derived(finger.segments);

	// Point `i` lies between pieces `i - 1` and `i`: its handles are the end of the one and the
	// start of the other. A handle lying on its point is not drawn.
	const handles = $derived.by(() => {
		const out: { segment: number; handle: HandleName; from: Vec; to: Vec }[] = [];
		for (const idx of handleAnchors) {
			const prev = idx > 0 ? segs[idx - 1] : undefined;
			const next = segs[idx];
			if (prev && !isHandleCollapsed(prev.p2, prev.p3)) out.push({ segment: idx - 1, handle: 'p2', from: prev.p3, to: prev.p2 });
			if (next && !isHandleCollapsed(next.p1, next.p0)) out.push({ segment: idx, handle: 'p1', from: next.p0, to: next.p1 });
		}
		return out;
	});
</script>

{#each selectedSegments as segIdx (finger.id + ':seg:' + segIdx)}
	{@const seg = segs[segIdx]}
	{#if seg}
		<path
			d={segmentsToPathData([seg])}
			fill="none"
			stroke={hasIssues ? '#ff0000' : '#111'}
			stroke-width="4"
			stroke-linecap="round"
			stroke-linejoin="round"
			vector-effect="non-scaling-stroke"
			pointer-events="none"
		/>
	{/if}
{/each}

{#each handles as h (finger.id + ':h:' + h.segment + h.handle)}
	<line
		x1={h.from.x}
		y1={h.from.y}
		x2={h.to.x}
		y2={h.to.y}
		stroke="#666"
		stroke-width="1"
		vector-effect="non-scaling-stroke"
		pointer-events="none"
	/>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<circle
		cx={h.to.x}
		cy={h.to.y}
		r={5 * scale}
		fill="#eee"
		stroke="#111"
		stroke-width="1"
		vector-effect="non-scaling-stroke"
		style="cursor: pointer"
		data-grab-segment={h.segment}
		data-grab-handle={h.handle}
		onpointerdown={(e) => onHandleDown(e, h.segment, h.handle)}
	/>
{/each}

{#each getAnchorPositions(segs) as a, aIdx (finger.id + ':a:' + aIdx)}
	{@const s = 10 * scale}
	{@const special = specialNodes?.get(aIdx)}
	{@const black = !!special && special !== 'slide'}
	{@const selected = selectedAnchors.includes(aIdx)}
	{@const type = aIdx !== 0 && aIdx !== segs.length ? getAnchorNodeType(finger, aIdx) : null}
	{@const turned = type === 'smooth' || type === 'symmetric' ? `rotate(45 ${a.x} ${a.y})` : ''}
	{#if black && selected}
		<!-- A black point chosen stays black, ringed in the selection's yellow: yellow all
		     through, it looked like a node of the curve. -->
		{@const ring = s + 6 * scale}
		<rect
			x={a.x - ring / 2}
			y={a.y - ring / 2}
			width={ring}
			height={ring}
			rx={special === 'corner' ? ring / 2 : 0}
			fill="#ffcc00"
			stroke="#111"
			stroke-width="1"
			vector-effect="non-scaling-stroke"
			transform={turned}
			pointer-events="none"
		/>
	{/if}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- A corner the type lets move is round, so that it does not pass for a black point that sizes the tiles. -->
	<rect
		x={a.x - s / 2}
		y={a.y - s / 2}
		width={s}
		height={s}
		rx={special === 'corner' ? s / 2 : 0}
		fill={black ? '#1e2a25' : selected ? '#ffcc00' : '#fff'}
		stroke="#111"
		stroke-width="1"
		vector-effect="non-scaling-stroke"
		transform={turned}
		style="cursor: {black ? 'move' : 'pointer'}"
		data-grab-anchor={aIdx}
		onpointerdown={(e) => onAnchorDown(e, aIdx)}
	>
		<!-- A black point is no node of the curve: hovered, it says what dragging it does. -->
		{#if special}<title>{titleFor(special)}</title>{/if}
	</rect>
{/each}

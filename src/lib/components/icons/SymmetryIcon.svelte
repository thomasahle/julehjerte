<!--
  One picture of the editor's symmetry rows: `row` says which subject is drawn (a curve, a lobe, both
  lobes), `mode` which of Fri / Spejlet / Drejet it is in. The nine are a lookup in ./symmetryIcons.
  `currentColor` throughout; the shape the cuts sit in is drawn thin and faint.
-->
<script lang="ts">
	import { SOFT_OPACITY, type IconProps } from './types';
	import {
		SYMMETRY_ICON_PATHS,
		type SymmetryIconMode,
		type SymmetryIconRow
	} from './symmetryIcons';

	let {
		row,
		mode,
		size = 40,
		class: className = undefined,
		...rest
	}: IconProps & { row: SymmetryIconRow; mode: SymmetryIconMode } = $props();

	const paths = $derived(SYMMETRY_ICON_PATHS[row][mode]);
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 44 44"
	fill="none"
	stroke="currentColor"
	stroke-width="2.6"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
	class={className}
	{...rest}
>
	<!-- Keyed by position, which lint asks for and is all these have: a glyph's
	     paths are a fixed entry of the table, never reordered or spliced, while
	     a key on the drawing itself would cost the day two paths of one glyph
	     share their `d` — a stroke doubled on purpose — a duplicate-key error
	     instead of a picture. -->
	{#each paths as path, i (i)}
		<path d={path.d} stroke-width={path.soft ? 1.6 : undefined} opacity={path.soft ? SOFT_OPACITY : undefined} />
	{/each}
</svg>

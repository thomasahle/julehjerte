<!--
  "Bøj kurven, når du trækker i den": a cut pulled up from the straight line it
  was, held by the dot, in the colour the canvas gives the left lobe's cuts.
-->
<script lang="ts">
	import { LOBE_OUTLINE_COLORS } from '$lib/editor/outlineColors';
	import { SOFT_OPACITY, type IconProps } from './types';

	let { size = 28, class: className = undefined, ...rest }: IconProps = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
	class={className}
	{...rest}
>
	<path d="M3.5 18 H20.5" opacity={SOFT_OPACITY} />
	<path d="M3.5 18 C8 4.7 16 4.7 20.5 18" />
	<circle cx="12" cy="8" r="2.6" fill={LOBE_OUTLINE_COLORS.left} stroke="none" />
</svg>

<!--
  "Bevar motivet": a star that stays as it is, and the hidden cut that leaves its
  edge, dashed in the two lobes' colours, held by the dot where it leaves.
-->
<script lang="ts">
	import { LOBE_OUTLINE_COLORS } from '$lib/editor/outlineColors';
	import type { IconProps } from './types';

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
	<path d="M9.5 6 L11.6 11.1 L17 11.5 L12.9 15 L14.2 20.3 L9.5 17.4 L4.8 20.3 L6.1 15 L2 11.5 L7.4 11.1 Z" />
	<path d="M14 11.3 L21.5 3.5" stroke={LOBE_OUTLINE_COLORS.left} stroke-width="2.2" stroke-linecap="butt" />
	<path d="M14 11.3 L21.5 3.5" stroke={LOBE_OUTLINE_COLORS.right} stroke-width="2.2" stroke-linecap="butt" stroke-dasharray="2.2 2.2" />
	<circle cx="14" cy="11.3" r="2.4" fill="currentColor" stroke="none" />
</svg>

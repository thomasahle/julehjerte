<!-- Enlarged loop crossings, and the weaving step by step from two loose halves to the finished basket.
     Nearby captions carry the full instructions, so these drawings are decorative. -->
<script lang="ts">
	import GuideDrawing from './GuideDrawing.svelte';
	import { crossing, weaving } from '$lib/guide/drawings';

	let { variant, step = 0 }: { variant: 'inside' | 'around' | 'step'; step?: number } = $props();
	// "Inside": the white loop goes inside the open red one; "around" is the other way.
	let drawing = $derived(variant === 'step' ? weaving[step]() : crossing(variant === 'inside' ? 'red' : 'white'));
</script>

<GuideDrawing {drawing} />

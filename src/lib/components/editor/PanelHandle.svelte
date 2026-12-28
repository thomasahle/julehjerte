<!--
  The handle on the left edge of Tegn's and Mal's right-hand panel: › hides the panel, and ‹ at the
  window's edge brings it back, at one height in both places. From 900px, where the panel floats over
  the canvas (340px wide, 24px in from the edge); below that the panels are in the page's flow.

  controls    the id of the panel
  middle      how far down the canvas its middle is, in px: beside the panel's first card, not halfway down a
              tall window, where it would hang on the gap under the card
-->
<script lang="ts">
	import { ChevronRightIcon } from '$lib/components/icons';
	import { t, type Language } from '$lib/i18n';

	let { lang, controls, middle = 390, collapsed, onToggle }: { lang: Language; controls: string; middle?: number; collapsed: boolean; onToggle: () => void } = $props();

	let label = $derived(t(collapsed ? 'editorShowPanel' : 'editorHidePanel', lang));
</script>

<button type="button" class="panel-handle" class:collapsed style:--middle="{middle}px" aria-controls={controls} aria-expanded={!collapsed} aria-label={label} title={label} onclick={onToggle}>
	<ChevronRightIcon size={18} />
</button>

<style>
	.panel-handle {
		position: absolute;
		top: min(50%, var(--middle));
		right: 363px;
		transform: translateY(-50%);
		display: none;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 64px;
		padding: 0;
		border: 1px solid var(--line);
		border-right: none;
		border-radius: 10px 0 0 10px;
		background: var(--white);
		color: var(--green);
		box-shadow: -3px 2px 8px rgba(31, 42, 37, 0.1);
		cursor: pointer;
		/* Over the panel, whose clear margin lies across it. */
		z-index: 27;
	}

	.panel-handle:hover {
		background: var(--cream2);
	}

	.panel-handle.collapsed {
		right: 0;
	}

	.panel-handle.collapsed :global(svg) {
		transform: rotate(180deg);
	}

	@media (min-width: 900px) {
		.panel-handle {
			display: flex;
		}
	}
</style>

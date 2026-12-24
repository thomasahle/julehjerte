<!-- "Start forfra" in Tegn's Normal and Escher tabs: the heart, or the tile, drawn again as it starts. -->
<script lang="ts">
	import { RestartIcon } from '$lib/components/icons';

	let { label, title, onclick, disabled = false }: { label: string; title: string; onclick: () => void; disabled?: boolean } = $props();
</script>

<button type="button" class="restart" {title} {disabled} {onclick}>
	<RestartIcon size={16} />{label}
</button>

<style>
	/* A full row of the panel, as quiet as the others: it clears the drawing. */
	.restart {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		min-height: 40px;
		padding: 6px 10px;
		border: 1.5px solid var(--line);
		border-radius: 8px;
		background: var(--white);
		color: var(--green);
		font: inherit;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.restart:disabled {
		opacity: 0.5;
		cursor: default;
	}
</style>

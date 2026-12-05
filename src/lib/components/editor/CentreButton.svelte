<!--
  "Centrér" beside "Start forfra" in Tegn's Escher tab: the whole pattern turned and moved to where the
  most of the heart is whole figures, in its middle ($lib/pattern/centre). Fortryd puts it back. Looks
  as RestartButton does.
-->
<script lang="ts">
	import { CentreIcon } from '$lib/components/icons';

	let { label, title, onclick, disabled = false }: { label: string; title: string; onclick: () => void; disabled?: boolean } = $props();
</script>

<button type="button" class="centre" {title} {disabled} {onclick}>
	<CentreIcon size={16} aria-hidden="true" />{label}
</button>

<style>
	/* A full row of the panel; "Start forfra" is the filled one of them. */
	.centre {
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

	.centre:disabled {
		opacity: 0.5;
		cursor: default;
	}
</style>

<!--
  A slider with its name and its value on the line above it: the one slider of the panels
  (Design's size and spacing, Mal's frame size, brush and Udtvær, the Escher tab's turn).

  Everything else given is the range input's own (min, max, step, disabled, handlers). `value`
  can be bound, or given together with `oninput` where the page keeps the number itself.

  The name's look follows the panel through custom properties, each with the green panels'
  value as its default: --range-label-color, --range-label-size, --range-label-weight,
  --range-value-color, --range-accent.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLInputAttributes, 'type' | 'value' | 'children' | 'class'> {
		/** The slider's name. */
		label: string;
		/** The value as it is read: beside the name, and what a screen reader says. */
		valueText?: string;
		value: number;
		/** Shown in place of the name where more than text stands there; the name then labels the slider unseen. */
		lead?: Snippet;
		/** A name for the whole field, for the page's own styles and tests. */
		class?: string;
	}

	let { label, valueText, value = $bindable(), lead, class: className, id, ...rest }: Props = $props();

	const ownId = $props.id();
	let inputId = $derived(id ?? ownId);
</script>

<div class={['range-field', className]}>
	<div class="range-head">
		{#if lead}
			{@render lead()}
		{:else}
			<label for={inputId}>{label}</label>
		{/if}
		{#if valueText !== undefined}
			<output for={inputId}>{valueText}</output>
		{/if}
	</div>
	<input
		type="range"
		id={inputId}
		bind:value
		aria-label={lead ? label : undefined}
		aria-valuetext={valueText}
		{...rest}
	/>
</div>

<style>
	.range-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}

	.range-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		font-size: var(--range-label-size, 13px);
		font-weight: var(--range-label-weight, 600);
		color: var(--range-label-color, var(--muted));
	}

	output {
		font-weight: 400;
		font-variant-numeric: tabular-nums;
		color: var(--range-value-color, var(--ink));
	}

	/* A finger's height to drag by, in the room of the 16px track: it stays in the middle. */
	input {
		width: 100%;
		min-height: 24px;
		margin: -4px 0;
		accent-color: var(--range-accent, var(--green));
		cursor: pointer;
	}

	input:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
</style>

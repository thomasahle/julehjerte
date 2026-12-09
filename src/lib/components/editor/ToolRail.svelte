<!--
	The editor's tool rail: every tool is a 44px icon button with a tooltip; nothing is
	removed and no labels are printed under the icons (DESIGN.md §7). The editor says
	which tools there are and what they do (`groups`); the rail draws them, as a column
	beside the canvas and as a row above it on narrow screens.

	`pressed` turns a button into a toggle (the three node types). Disabled buttons use
	a focusable wrapper; enabled buttons are the trigger so keyboard focus opens it.
-->
<script lang="ts" module>
	import type { Component } from 'svelte';
	import type { IconProps } from '$lib/components/icons/types';

	export type RailTool = {
		label: string;
		tip: string;
		disabledHint?: string;
		icon: Component<IconProps>;
		iconSize?: number;
		onclick: () => void;
		disabled?: boolean;
		pressed?: boolean;
	};
	export type RailGroup = {
		name: 'history' | 'edit' | 'node-type' | 'convert' | 'view';
		label: string;
		tools: RailTool[];
	};
</script>

<script lang="ts">
	import { Separator } from '$lib/components/ui/separator';
	import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from '$lib/components/ui/tooltip';

	let {
		groups,
		label,
		floating = false,
		mobile = false
	}: {
		groups: RailGroup[];
		label: string;
		/** The rail floats over a full-page canvas. */
		floating?: boolean;
		/** Narrow layout: a row, with tooltips under it. */
		mobile?: boolean;
	} = $props();
</script>

<div class="segment-controls" class:floating aria-label={label}>
	{#each groups as group, i (group.name)}
		{#if i > 0}
			<div class="toolbar-separator" class:view-separator={group.name === 'view'} aria-hidden="true">
				<Separator orientation={mobile ? 'vertical' : 'horizontal'} class={mobile ? 'h-6' : undefined} decorative />
			</div>
		{/if}
		<div class="{group.name}-controls" aria-label={group.label}>
			{#each group.tools as o (o.label)}
				{@const Icon = o.icon}
				<Tooltip>
					<TooltipTrigger onclick={o.disabled ? undefined : o.onclick}>
						{#snippet child({ props })}
							{#if o.disabled}
								<span class="tooltip-wrapper" {...props}>
									<button
										type="button"
										class="tool-btn"
										aria-label={o.label}
										aria-describedby={typeof props['aria-describedby'] === 'string' ? props['aria-describedby'] : undefined}
										aria-pressed={o.pressed === undefined ? undefined : o.pressed}
										disabled
									>
										<Icon size={o.iconSize ?? 20} />
									</button>
								</span>
							{:else}
								<button
									{...props}
									type="button"
									class="tool-btn"
									class:active={o.pressed}
									aria-label={o.label}
									aria-pressed={o.pressed === undefined ? undefined : o.pressed}
								>
									<Icon size={o.iconSize ?? 20} />
								</button>
							{/if}
						{/snippet}
					</TooltipTrigger>
					<!-- Keep the explanation above canvas notices and out of the toolbar's clipping. -->
					<TooltipPortal>
						<TooltipContent
							side={mobile ? 'bottom' : 'right'}
							sideOffset={8}
							collisionPadding={8}
							class="max-w-[min(18rem,calc(100vw-1rem))] px-3 py-2 text-left leading-snug"
						>
							<strong class="block font-semibold">{o.label}</strong>
							<span class="mt-1 block">{o.tip}</span>
							{#if o.disabled && o.disabledHint}
								<span class="mt-2 block font-medium">{o.disabledHint}</span>
							{/if}
						</TooltipContent>
					</TooltipPortal>
				</Tooltip>
			{/each}
		</div>
	{/each}
</div>

<style>
	.segment-controls {
		display: flex;
		flex-direction: column;
		gap: 2px;
		align-items: center;
		background: var(--white);
		padding: 6px;
		border: 1px solid var(--line);
		border-radius: 12px;
		box-shadow: var(--shadow-panel);
		position: absolute;
		left: 32px;
		top: 50%;
		transform: translateY(-50%);
		z-index: 20;
	}

	:global(.paper-heart.fullPage) .segment-controls.floating {
		position: absolute;
	}

	.history-controls,
	.edit-controls,
	.node-type-controls,
	.convert-controls,
	.view-controls {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
	}

	/* Every tool is a 44px icon button with a tooltip — no labels under the icons. */
	.tool-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: none;
		border-radius: 10px;
		background: transparent;
		color: var(--green);
		cursor: pointer;
		transition: background-color 0.15s, color 0.15s;
	}

	.tool-btn:hover:not(:disabled):not(.active) {
		background: var(--cream2);
	}

	.tool-btn.active {
		background: var(--green);
		color: var(--white);
	}

	.node-type-controls {
		--node-icon-accent: var(--red);
	}

	.node-type-controls .tool-btn.active {
		--node-icon-accent: var(--gold);
	}

	.tool-btn:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}

	.toolbar-separator {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		margin: 4px 0;
		padding: 0 6px;
		box-sizing: border-box;
	}

	.toolbar-separator :global([data-separator]) {
		background-color: var(--line);
	}

	.tooltip-wrapper {
		display: inline-flex;
	}

	@media (min-width: 900px) {
		/* z-index 26: the rail and the panel float over the canvas chrome (22),
		   which shares the same full-size canvas; only the notices (27) sit higher. */
		:global(.paper-heart.fullPage) .segment-controls.floating {
			left: 24px;
			z-index: 26;
		}
	}

	@media (max-width: 899px) {
		.segment-controls {
			position: static;
			transform: none;
			flex-direction: row;
			flex-wrap: nowrap;
			overflow-x: auto;
			justify-content: flex-start;
			order: -1;
			padding: 0.5rem 0.75rem;
			border-radius: 999px;
			width: 100%;
			box-sizing: border-box;
			scrollbar-width: none;
		}

		:global(.paper-heart.fullPage) .segment-controls.floating {
			position: static;
			align-self: stretch;
			width: auto;
			margin: 0 16px;
			transform: none;
			order: -1;
		}

		.segment-controls::-webkit-scrollbar {
			display: none;
		}

		.segment-controls > * {
			flex-shrink: 0;
		}

		.history-controls,
		.edit-controls,
		.node-type-controls,
		.convert-controls,
		.view-controls {
			flex-direction: row;
		}

		.toolbar-separator {
			width: auto;
			height: auto;
		}

		/* !important beats the Tailwind utilities the shadcn Separator sets on
		   itself; it has no class hook of its own to target. */
		.toolbar-separator :global([data-separator]) {
			width: 1px !important;
			min-width: 1px !important;
			max-width: 1px !important;
			height: 24px !important;
		}
	}

	/* Narrow phones: wrap the toolbar. */
	@media (max-width: 599px) {
		.segment-controls {
			flex-wrap: wrap;
			justify-content: center;
			overflow: visible;
			gap: 0.25rem 0.75rem;
			border-radius: 16px;
		}

		.toolbar-separator {
			display: none;
		}

		/* Keep the view tool with the rest instead of alone on the second row. */
		.view-controls {
			order: 1;
		}

		/* Balance the two rows: history, edit and convert on the first, node types on the second. */
		.node-type-controls {
			order: 1;
		}
	}
</style>

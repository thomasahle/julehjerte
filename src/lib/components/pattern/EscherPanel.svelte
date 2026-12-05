<!--
  The Escher tab's contents in Tegn's Symmetri panel: the tile types (RuleTemplates), and for the
  chosen one, the pattern's size and turn, what dragging does, and a way to start the tile over.
  Tegn keeps the tile; this only shows it and says what was picked.

  size        n for tiles a cell of the n × n grid in size, or null for a size dragged by hand.
  turn        how far the whole pattern is turned, in degrees: the turn control, apart from the black
              points, which stretch and slant the tiles but never turn them (as tiled.art keeps its
              rotation tool apart from its corner points). onTurn as it moves, onTurnDone let go.
  frameHint   what the hint adds about the black points for the chosen type, or null.
  cornersHint what it adds about the round ones, which move the tiles' corners, where the type lets
              any move; or null.
  opening     how the crossings open (OpeningButtons), and `openings` the ways the type allows; the row
              shows, right under the chosen type, only where it allows one. onOpen picks another.
  compact     Tegn below 900px: the type glyphs alone, and no hint once a type is chosen.
  onRandom    "Tilfældig flise": a random type, size and tile ($lib/pattern/randomTile), with or
              without a type chosen.
  onCentre    "Centrér": the whole pattern turned and moved to where the most of the heart is whole
              figures, in its middle ($lib/pattern/centre).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t, type Language, type TranslationKey } from '$lib/i18n';
	import type { TileRule } from '$lib/pattern/rules';
	import CentreButton from '$lib/components/editor/CentreButton.svelte';
	import RandomButton from '$lib/components/editor/RandomButton.svelte';
	import RestartButton from '$lib/components/editor/RestartButton.svelte';
	import SizeButtons from '$lib/components/editor/SizeButtons.svelte';
	import RuleTemplates from './RuleTemplates.svelte';
	import OpeningButtons from './OpeningButtons.svelte';
	import type { Opening } from '$lib/pattern/escherTab';

	interface Props {
		/** The panel's Tegning rows (what the canvas shows), laid between the types and the tile's settings. */
		drawing?: Snippet;
		lang: Language;
		/** The chosen type, or null while none is. */
		rule: TileRule | null;
		size: number | null;
		frameHint: TranslationKey | null;
		cornersHint?: TranslationKey | null;
		opening?: Opening;
		openings?: Array<Exclude<Opening, null>>;
		onOpen?: (opening: Opening) => void;
		turn: number;
		onChoose: (rule: TileRule) => void;
		onSize: (n: number) => void;
		onTurn: (degrees: number) => void;
		onTurnDone: () => void;
		/** "Start forfra": the tile drawn again as its type starts, at its size. */
		onRestart: () => void;
		/** "Tilfældig flise": a random type, size and tile. */
		onRandom: () => void;
		/** "Centrér": the pattern turned and moved to where the most of the heart is whole figures. */
		onCentre: () => void;
		compact?: boolean;
		disabled?: boolean;
	}

	let { lang, rule, size, frameHint, cornersHint = null, opening = null, openings = [], onOpen = () => {}, turn, onChoose, onSize, onTurn, onTurnDone, onRestart, onRandom, onCentre, compact = false, disabled = false, drawing }: Props = $props();

	const tr = (key: TranslationKey) => t(key, lang);
	/** The most the pattern turns either way, in degrees: further, the lines near the corners would leave the square at its sides. */
	const MAX_TURN = 15;
	let degrees = $derived(`${new Intl.NumberFormat(lang === 'da' ? 'da-DK' : 'en-GB', { maximumFractionDigits: 1 }).format(turn)}°`);
</script>

<div class="escher-tab">
	<RuleTemplates {lang} active={rule} {onChoose} {compact} {disabled}>
		{#if openings.length}
			<OpeningButtons {lang} {opening} options={openings} {onOpen} {disabled} />
		{/if}
	</RuleTemplates>
	{@render drawing?.()}
	{#if rule}
		<SizeButtons sizes={[3, 4, 5, 6, 7]} {size} name={tr('patternSizes')} {onSize} {disabled} />
		<label class="pattern-turn">
			<span class="pattern-turn-head">
				<span>{tr('patternTurn')}</span>
				<output>{degrees}</output>
			</span>
			<input
				type="range"
				min={-MAX_TURN}
				max={MAX_TURN}
				step="0.5"
				value={turn}
				aria-valuetext={degrees}
				{disabled}
				oninput={(event) => onTurn(event.currentTarget.valueAsNumber)}
				onchange={onTurnDone}
			/>
		</label>
		{#if !compact}
			<p class="pattern-hint">{[tr('patternDragHint'), frameHint && tr(frameHint), cornersHint && tr(cornersHint)].filter(Boolean).join(' ')}</p>
		{/if}
	{:else}
		<p class="pattern-hint">{tr('patternTabChoose')}</p>
	{/if}
	<div class="pattern-actions">
		{#if rule}
			<RestartButton label={tr('patternRestart')} title={tr('patternRestartHint')} onclick={onRestart} {disabled} />
			<CentreButton label={tr('patternCentre')} title={tr('patternCentreHint')} onclick={onCentre} {disabled} />
		{/if}
		<RandomButton label={tr('patternRandom')} title={tr('patternRandomHint')} onclick={onRandom} {disabled} />
	</div>
</div>

<style>
	.escher-tab {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.pattern-actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.pattern-turn {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 12px;
		font-weight: 600;
		color: var(--ink);
	}

	.pattern-turn-head {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}

	.pattern-turn output {
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}

	.pattern-turn input[type='range'] {
		width: 100%;
		/* A finger's height, in the room it had (as the sliders of Design). */
		min-height: 24px;
		margin-block: -4px;
		accent-color: var(--green);
	}

	.pattern-hint {
		margin: 0;
		font-size: 12px;
		line-height: 1.45;
		color: var(--muted);
	}
</style>

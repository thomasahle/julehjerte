<!--
  The three symmetry rows — Hver kurve / Kurverne i hver lap / De to lapper, each Fri · Spejlet ·
  Drejet — as a table: the three words once, over their columns, and a picture in each place of what
  the setting does to the cuts (SymmetryIcon). Shared by Tegn and Mal: the same symmetries, one reading
  them off the cuts, the other folding the mask with them.

  Props:
    value      the three rows as they stand
    onChange   the whole settings object, with one row changed
    found      what detection suggested; a row it marks gets a "fundet" pill
    disabled   rows the caller can switch off. A row named here — whether or not it is disabled right
               now — carries a tooltip: it is the row a visitor may find greyed out and wonder about.
               Tegn names `lobes`, which needs an equal number of strips on both lobes; Mal names none.
    lang       the page language
-->
<script lang="ts">
	import { SymmetryIcon } from '$lib/components/icons';
	import { ToggleGroup, ToggleGroupItem } from '$lib/components/ui/toggle-group';
	import { Tooltip, TooltipContent, TooltipTrigger } from '$lib/components/ui/tooltip';
	import { t, type Language, type TranslationKey } from '$lib/i18n';
	import type { SymmetryMode, SymmetrySettings } from '$lib/paint/symmetry';

	type Row = keyof SymmetrySettings;
	type RowSpec = { key: Row; label: TranslationKey; name: TranslationKey };

	interface Props {
		value: SymmetrySettings;
		onChange: (next: SymmetrySettings) => void;
		found?: SymmetrySettings | null;
		disabled?: Partial<Record<Row, boolean>>;
		lang: Language;
	}

	let { value, onChange, found = null, disabled = {}, lang }: Props = $props();

	const tr = (key: TranslationKey) => t(key, lang);

	const ROWS: RowSpec[] = [
		{ key: 'curve', label: 'editorWithinCurve', name: 'editorWithinCurveSymmetry' },
		{ key: 'lobe', label: 'editorWithinLobe', name: 'editorWithinLobeSymmetry' },
		{ key: 'lobes', label: 'editorBetweenLobes', name: 'editorBetweenLobesSymmetry' }
	];

	// Word and tooltip per segment: Fri leaves the curves free, Spejlet mirrors one side in the other,
	// Drejet turns it, as the pictures draw them. The tooltip says so in a few words.
	const MODES: { mode: SymmetryMode; word: TranslationKey; title: TranslationKey }[] = [
		{ mode: 'off', word: 'editorOff', title: 'editorOffHint' },
		{ mode: 'sym', word: 'editorSym', title: 'editorSymHint' },
		{ mode: 'anti', word: 'editorAnti', title: 'editorAntiHint' }
	];

	function isMode(v: unknown): v is SymmetryMode {
		return v === 'off' || v === 'sym' || v === 'anti';
	}

	// A single-choice ToggleGroup lets a second click on the chosen item clear the
	// group, which would leave a row on no mode at all — neither Fra nor Sym nor
	// Anti, and read as "on" by everything downstream. A row always means one of
	// the three, so an empty answer keeps what was there. A function binding
	// keeps the primitive controlled too; rejecting only its change callback
	// would leave its internal selection empty while our model stayed unchanged.
	function choose(key: Row, next: unknown): void {
		if (!isMode(next) || next === value[key]) return;
		onChange({ ...value, [key]: next });
	}
</script>

<!-- One row's three places, the same whether or not they are wrapped in a tooltip. -->
{#snippet control(row: RowSpec)}
	<ToggleGroup
		type="single"
		role="radiogroup"
		aria-label={tr(row.name)}
		bind:value={() => value[row.key], (next) => choose(row.key, next)}
		disabled={!!disabled[row.key]}
	>
		{#each MODES as segment (segment.mode)}
			<ToggleGroupItem value={segment.mode} title={tr(segment.title)}>
				<SymmetryIcon row={row.key} mode={segment.mode} />
				<!-- The column says the word; here it is the place's name. -->
				<span class="sr-only">{tr(segment.word)}</span>
			</ToggleGroupItem>
		{/each}
	</ToggleGroup>
{/snippet}

<div class="symmetry-table">
<div class="symmetry-row heads" aria-hidden="true">
	{#each MODES as { mode, word } (mode)}<span>{tr(word)}</span>{/each}
</div>
{#each ROWS as row (row.key)}
	<div class="symmetry-row">
		<span class="symmetry-label">
			{tr(row.label)}
			{#if found && found[row.key] !== 'off'}
				<span class="found-tag">{tr('paintSymmetryDetected')}</span>
			{/if}
		</span>
		{#if row.key in disabled}
			<!-- The row the caller can take away: say what it is, or why it is gone. -->
			<Tooltip>
				<TooltipTrigger>
					{#snippet child({ props })}
						<span class="tooltip-wrapper" {...props}>
							{@render control(row)}
						</span>
					{/snippet}
				</TooltipTrigger>
				<TooltipContent>
					{disabled[row.key] ? tr('editorRequiresEqualGridSize') : tr(row.name)}
				</TooltipContent>
			</Tooltip>
		{:else}
			{@render control(row)}
		{/if}
	</div>
{/each}
</div>

<style>
	.symmetry-table {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	/* The name, then three places as wide as each other: the same in every row, so the columns line up. */
	.symmetry-row {
		display: grid;
		grid-template-columns: 84px minmax(0, 1fr);
		align-items: center;
		gap: 8px;
	}

	.heads {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
		margin-left: 92px;
		color: var(--green);
		font-size: 13px;
		font-weight: 600;
		text-align: center;
	}

	.symmetry-label {
		color: var(--ink);
		font-size: 14px;
		line-height: 1.25;
	}

	/* "fundet": detection put this row on, and the visitor may take it off again. */
	.found-tag {
		display: inline-block;
		padding: 1px 6px;
		border-radius: 999px;
		background: var(--gold);
		color: var(--deep);
		font-size: 11px;
		font-weight: 600;
		line-height: 1.5;
	}

	.symmetry-row :global([data-slot='toggle-group']) {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
	}

	.symmetry-row :global([data-slot='toggle-group-item']) {
		min-width: 0;
		height: 50px;
		padding: 0;
		border: 1.5px solid var(--line);
		border-radius: 10px;
		color: var(--green);
		background: var(--white);
		box-shadow: none;
	}

	.symmetry-row :global([data-slot='toggle-group-item']:hover) {
		background: var(--cream2);
		color: var(--green);
	}

	/* Chosen: framed and tinted rather than filled, so the picture reads as the others do. */
	.symmetry-row :global([data-slot='toggle-group-item'][data-state='on']) {
		border-color: var(--green);
		background: var(--cream2);
		color: var(--green);
		box-shadow: inset 0 0 0 1px var(--green);
	}

	/* The keyboard's place, apart from the chosen one's green frame. */
	.symmetry-row :global([data-slot='toggle-group-item']:focus-visible) {
		outline: 3px solid var(--blue);
		outline-offset: 1px;
	}

	/* The tooltip trigger stands in for the control it wraps. */
	.tooltip-wrapper {
		display: block;
		width: 100%;
	}

	/* The button would shrink the picture (its own rule sizes an svg without a class). */
	.symmetry-row :global([data-slot='toggle-group-item'] svg) {
		flex: none;
		width: 40px;
		height: 40px;
	}
</style>

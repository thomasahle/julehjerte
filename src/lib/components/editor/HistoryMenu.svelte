<!-- "Tidligere hjerter" in Tegn's Handlinger box: the hearts worked on in this browser, to open again or take off the list. -->
<script lang="ts">
	import { tick } from 'svelte';
	import PaperHeartSVG from '$lib/components/PaperHeartSVG.svelte';
	import { CloseIcon, HistoryIcon } from '$lib/components/icons';
	import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '$lib/components/ui/dropdown-menu';
	import { forgetWorkedOn, readHistory, type HistoryEntry } from '$lib/editor/earlierHearts';
	import { t, type Language } from '$lib/i18n';
	import { heartColors } from '$lib/stores/workColors';

	interface Props {
		lang: Language;
		/** The heart on screen: it is not among the earlier ones. */
		currentId: string | null;
		onOpen: (entry: HistoryEntry) => void;
		/** Told before the list is read, so that work not yet written is on it. */
		onBeforeRead: () => void;
	}
	let { lang, currentId, onOpen, onBeforeRead }: Props = $props();

	let open = $state(false);
	let entries = $state.raw<HistoryEntry[]>([]);
	let menu = $state<HTMLElement | null>(null);

	function read(): void {
		entries = readHistory().filter(({ design }) => design.id !== currentId);
	}

	function toggled(next: boolean): void {
		if (!next) return;
		onBeforeRead();
		read();
	}

	async function forget(id: string, index: number): Promise<void> {
		forgetWorkedOn(id);
		read();
		await tick();
		// The focused row is gone: on to the one that took its place.
		const rest = menu?.querySelectorAll<HTMLElement>('[data-forget]');
		(rest?.[Math.min(index, rest.length - 1)] ?? menu)?.focus({ preventScroll: true });
	}

	/** "for 5 minutter siden", "i går"; the date after a week. */
	function ago(time: number): string {
		if (!time) return '';
		const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000)), words = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
		if (minutes < 1) return t('historyJustNow', lang);
		if (minutes < 60) return words.format(-minutes, 'minute');
		if (minutes < 24 * 60) return words.format(-Math.floor(minutes / 60), 'hour');
		if (minutes < 7 * 24 * 60) return words.format(-Math.floor(minutes / (24 * 60)), 'day');
		return new Date(time).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
	}
</script>

<DropdownMenu bind:open onOpenChange={toggled}>
	<DropdownMenuTrigger>
		{#snippet child({ props })}
			<button {...props} type="button" class="btn btn-outline history-button">
				<HistoryIcon size={16} />
				{t('historyHearts', lang)}
			</button>
		{/snippet}
	</DropdownMenuTrigger>
	<DropdownMenuContent bind:ref={menu} align="end" aria-label={t('historyHearts', lang)}
		class="w-72 max-w-[calc(100vw-1rem)] max-h-[min(420px,var(--bits-dropdown-menu-content-available-height))]">
		{#each entries as entry, index (entry.design.id)}
			<div class="flex items-center gap-1">
				<DropdownMenuItem class="min-w-0 flex-1 cursor-pointer gap-3 [&_svg]:size-13!" onSelect={() => onOpen(entry)}>
					<span class="block size-13 shrink-0">
						<PaperHeartSVG readonly size={52} idPrefix={`history-${entry.design.id}`} initialFingers={entry.design.fingers}
							initialGridSize={entry.design.gridSize} initialWeaveParity={entry.design.weaveParity} colors={heartColors(entry.design.id)} />
					</span>
					<span class="min-w-0">
						<span class="block truncate font-semibold">{entry.design.name || t('myHeart', lang)}</span>
						<span class="text-muted-foreground block text-xs">{ago(entry.savedAt)}</span>
					</span>
				</DropdownMenuItem>
				<DropdownMenuItem class="size-11 shrink-0 cursor-pointer justify-center p-0" closeOnSelect={false} data-forget
					aria-label={t('historyForget', lang, { name: entry.design.name || t('myHeart', lang) })} title={t('historyForgetTitle', lang)}
					onSelect={() => forget(entry.design.id, index)}>
					<CloseIcon size={16} />
				</DropdownMenuItem>
			</div>
		{:else}
			<p class="text-muted-foreground m-0 px-3 py-5 text-center text-sm">{t('historyEmpty', lang)}</p>
		{/each}
	</DropdownMenuContent>
</DropdownMenu>

<style>
	.history-button {
		width: 100%;
		height: 40px;
		font-size: 14px;
	}
</style>

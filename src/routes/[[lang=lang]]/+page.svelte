<!--
  The front page — docs/redesign/DESIGN.md §3.

  Order: nav → hero (hanging hearts over the winter landscape) → gallery (sticky
  toolbar, categories, "Mine hjerter") → footer, as one fluid document with the
  redesign's 1400 / 1200 / 900 / 700 / 600 breakpoints.

  The route composes those sections and holds only what spans them: which hearts
  are ticked (mirrored into `?selected=`), the download dialog they open
  (docs/redesign/SELECTION.md), the delete confirmation for the visitor's own hearts, and the `#heart-<id>`
  anchor the detail page links back to. Everything with markup of its own lives
  in $lib/components/front.
-->
<script lang="ts">
  import { flushSync, onMount, tick, untrack, type Component } from "svelte";
  import { page } from "$app/stores";
  import { afterNavigate, goto } from "$app/navigation";
  import { browser } from "$app/environment";
  import Modal from "$lib/components/Modal.svelte";
  import PageHeader from "$lib/components/PageHeader.svelte";
  import Hero from "$lib/components/front/Hero.svelte";
  import HeroBootstrap from "$lib/components/front/HeroBootstrap.svelte";
  import AboutHearts from "$lib/components/front/AboutHearts.svelte";
  import Gallery from "$lib/components/front/Gallery.svelte";
  import { deleteUserDesign, getUserCollection } from "$lib/stores/collection";
  import { toGalleryHeart, type GalleryHeart, type HeroHeart } from "$lib/front/galleryHearts";
  import { langFromParam, t, type Language } from "$lib/i18n";
  import { heartAnchorFromHash, sectionAnchorToLand } from "$lib/utils/heartAnchors";
  import { focusSectionHeading } from "$lib/front/deleteFocus";
  import { ALL_HEART_IDS, MY_HEARTS_CATEGORY_ID } from "$lib/data/categories";
  import heartCards from "$lib/data/heart-cards.json";
  import { heartName } from "$lib/utils/heartName";
  import { frontPageJsonLd, jsonLdScript, pageTitle } from "$lib/seo";
  import { keepKnown, parseSelected, selectionSearch, toggleSelected } from "$lib/front/selection";
  import {
    LEVEL_PARAM,
    initialLevels,
    levelSearch,
    levelValue,
    filterHidesAnchor,
    readStoredLevels,
    storeLevels,
    toggleLevel,
  } from "$lib/front/levelFilter";
  import type { DifficultyLevel } from "$lib/utils/difficulty";
  import type { HeartDesign } from "$lib/types/heart";
  import { trackHeartView, trackHeartSelect } from "$lib/analytics";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  // The gallery's hearts arrive from the load function as names, difficulties and
  // finished SVGs — never as geometry, which the browser does not download (see
  // $lib/front/galleryHearts). Hearts the visitor drew live in localStorage and
  // are read in the browser; their geometry is large and slows down tight loops
  // if proxied, so keep it out of deeply reactive state.
  let userHearts = $state.raw<HeartDesign[]>([]);

  let selectedIds = $state<Set<string>>(new Set());
  /**
   * The difficulty filter (docs/redesign/GALLERY-BAR.md): the levels shown,
   * none meaning all. Mirrored into `?level=` and sessionStorage.
   */
  let levels = $state.raw<Set<DifficultyLevel>>(new Set());
  /** `levels` has been read from the URL or the tab's storage (onMount). */
  let levelsRestored = $state(false);
  let lang = $derived(langFromParam($page.params.lang));
  let metaTitle = $derived(pageTitle("home", lang));
  // Structured data: the gallery as a schema.org ItemList of the heart pages
  // and their square pictures ($lib/seo). heart-cards.json is the file the
  // load function already imports for the cards' names.
  const cards = heartCards as Record<string, { name: string; names?: { da?: string; en?: string } }>;
  let jsonLd = $derived(
    jsonLdScript(frontPageJsonLd(ALL_HEART_IDS.map((id) => ({ id, name: heartName(cards[id], lang) })), lang)),
  );
  let pendingAnchorId = $state<string | null>(null);
  /**
   * A gallery anchor other than a card's (a category, `#skabeloner`) the page
   * loaded with, to land again once the gallery has been measured.
   */
  let pendingSectionId = $state<string | null>(null);
  /**
   * The gallery has been measured, with the web font in: its pull-up over the
   * hero, the bar's room on top (L) and the strands (D) are all set, so the
   * sections' scroll-margin-top and the cards' places are final. Until then an
   * anchor lands wrong on the desktop layout: the browser's own jump on a cold
   * load of `/#moenstre` came before them, and left the first card 113px under
   * the bar with the previous category's last row showing.
   */
  let galleryLaidOut = $state(false);

  function handleGalleryLayout() {
    if (galleryLaidOut) return;
    // The chips' widths, and with them the strands, change once the font is
    // in; the gallery measures again then and calls back.
    if (document.fonts && document.fonts.status !== "loaded") return;
    galleryLaidOut = true;
  }

  // A category hash is the browser's own jump (see heartAnchorFromHash), made
  // before the gallery was measured, so it is made again once it has been,
  // as a chip click would land it: the section's scroll-margin-top under the
  // stuck bar. See sectionAnchorToLand for when.
  afterNavigate(({ type, to }) => {
    const entry = performance.getEntriesByType?.("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    // Set, never cleared here: onMount's own `goto` (pruning `?selected=`)
    // can come between the page's entry and the gallery's first measure.
    const id = sectionAnchorToLand(type, to?.url.hash ?? "", entry?.type);
    if (id) pendingSectionId = id;
  });

  $effect(() => {
    const id = pendingSectionId;
    if (!browser || !id || !galleryLaidOut) return;
    pendingSectionId = null;
    const target = document.getElementById(id);
    if (!target?.closest("#skabeloner")) return;
    // Instant: the browser's jump was instant too, and this is the same
    // landing, corrected; a slide would show as a second jump.
    target.scrollIntoView({ block: "start", behavior: "instant" });
  });

  /**
   * Mirror the ticked hearts into `?selected=` and the difficulty filter into
   * `?level=`, without adding to history.
   */
  function updateUrlWithSelections(ids: Set<string>) {
    if (!browser) return;
    const url = new URL(window.location.href);
    // Rebuilt from the whole URL, not just its query: the hash carries the
    // `#heart-<id>` anchor a visitor arrived on, and ticking a card must not
    // throw it away.
    const search = levelSearch(
      new URLSearchParams(selectionSearch(url.searchParams, ids)),
      levels,
    );
    goto(`${url.pathname}${search}${url.hash}`, {
      replaceState: true,
      noScroll: true,
      keepFocus: true,
    });
  }

  onMount(() => {
    userHearts = getUserCollection();
    // Read before the pruning below, which rewrites the URL.
    // Only a card's `#heart-<id>`: a category hash is the browser's own jump.
    pendingAnchorId = heartAnchorFromHash(window.location.hash);
    // `?selected=` is shareable, so it can name hearts this browser does not
    // have (the sender's own, or one since deleted). Drop them now that every
    // heart on the page is known, so the badge, the button and the PDF agree
    // and the URL stops carrying dead ids.
    const fromUrl = parseSelected(window.location.search);
    selectedIds = keepKnown(fromUrl, allHearts.map((h) => h.id));
    // The filter: the URL's, or else the one this tab last chose, so a
    // breadcrumb or the header's "Skabeloner" link keeps it too. The URL
    // is brought in line with what is shown (a stored filter, or unknown words).
    const search = window.location.search;
    levels = initialLevels(search, readStoredLevels());
    // A filter must not hide what the page was entered at: a heart's
    // breadcrumb links to its category (`/#moenstre`), and the stored filter
    // may hide it. Then the filter goes (the inline strand script agrees).
    if (hidesAnchor(window.location.hash.replace(/^#/, ""))) levels = new Set();
    storeLevels(levels);
    levelsRestored = true;
    const urlValue = new URLSearchParams(search).get(LEVEL_PARAM) ?? "";
    if (selectedIds.size !== fromUrl.size || levelValue(levels) !== urlValue)
      updateUrlWithSelections(selectedIds);
  });

  /**
   * Whether the filter hides the gallery card or category `anchorId` names
   * (`heart-<id>` or a category id). "Mine hjerter" is never filtered.
   */
  function hidesAnchor(anchorId: string): boolean {
    return filterHidesAnchor(anchorId, galleryCategories, levels);
  }

  /**
   * A hero heart is going to its card: clear the filter first if it hides
   * it, and hand back the query string without it for the hero's own
   * navigation to the card (one navigation, not two racing).
   */
  function revealAnchor(anchorId: string): string | undefined {
    if (!hidesAnchor(anchorId)) return undefined;
    levels = new Set();
    storeLevels(levels);
    flushSync();
    const url = new URL(window.location.href);
    return levelSearch(new URLSearchParams(selectionSearch(url.searchParams, selectedIds)), levels);
  }

  function handleToggleLevel(level: DifficultyLevel) {
    levels = toggleLevel(levels, level);
    storeLevels(levels);
    updateUrlWithSelections(selectedIds);
  }

  function handleClearLevels() {
    levels = new Set();
    storeLevels(levels);
    updateUrlWithSelections(selectedIds);
  }

  function handleSelect(heart: GalleryHeart) {
    const wasSelected = selectedIds.has(heart.id);
    selectedIds = toggleSelected(selectedIds, heart.id);
    updateUrlWithSelections(selectedIds);
    trackHeartSelect(heart.id, heart.name, !wasSelected);
  }

  // The card is a link to the heart's page; this only records the view.
  function handleClick(heart: GalleryHeart) {
    trackHeartView(heart.id, heart.name);
  }

  let deleteCandidate = $state.raw<GalleryHeart | null>(null);
  let cancelDeleteButtonEl = $state.raw<HTMLButtonElement | null>(null);

  function handleDelete(heart: GalleryHeart) {
    deleteUserDesign(heart.id);
    userHearts = userHearts.filter((h) => h.id !== heart.id);

    if (selectedIds.has(heart.id)) {
      selectedIds = toggleSelected(selectedIds, heart.id);
      updateUrlWithSelections(selectedIds);
    }
  }

  // <Modal> leaves focus to its caller. Cancelled, it goes back to the delete
  // button that opened the dialog; confirmed, that button is gone with its card,
  // so it goes to the "Mine hjerter" heading rather than falling to <body>.
  let deleteOpener: HTMLElement | null = null;

  function requestDelete(heart: GalleryHeart) {
    deleteOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    deleteCandidate = heart;
  }

  async function cancelDelete() {
    deleteCandidate = null;
    await tick();
    deleteOpener?.focus();
    deleteOpener = null;
  }

  async function confirmDelete() {
    if (!deleteCandidate) return;
    handleDelete(deleteCandidate);
    deleteCandidate = null;
    deleteOpener = null;
    await tick();
    focusSectionHeading(document.getElementById(MY_HEARTS_CATEGORY_ID));
  }

  let galleryCategories = $derived(
    data.indexCategories.map((category) => ({
      id: category.id,
      hearts: category.hearts.map((id) => data.hearts[id]).filter(Boolean),
    })),
  );

  let myHearts = $derived(userHearts.map(toGalleryHeart));
  let myDesigns = $derived(Object.fromEntries(userHearts.map((h) => [h.id, h])));

  // The hero's slots, in slot order. Which heart ends up in each is decided by
  // the inline bootstrap script while the page parses; these are the prerendered
  // stand-ins it replaces (and what a visitor without JavaScript keeps).
  function heroHeart(id: string, markup: string | undefined): HeroHeart | undefined {
    const heart = data.hearts[id];
    return heart ? { id, name: heart.name, markup, design: data.designs?.[id] } : undefined;
  }

  let heroDesktop = $derived(
    data.heroIds.desktop.map((id, i) => heroHeart(id, data.heroMarkup?.desktop[i])),
  );
  let heroWide = $derived(
    data.heroIds.wide.map((id, i) => heroHeart(id, data.heroMarkup?.wide[i])),
  );
  let heroMobile = $derived(
    data.heroIds.mobile.map((id, i) => heroHeart(id, data.heroMarkup?.mobile[i])),
  );

  // Every heart on the page (gallery + the visitor's own), for the selection.
  let allHearts = $derived([
    ...galleryCategories.flatMap((category) => category.hearts),
    ...myHearts,
  ]);

  // The detail page links back to `#heart-<id>`. That card may only exist once
  // localStorage has been read, so the scroll waits for the list to grow: the
  // `allHearts.length` read below is this effect's dependency, and the id is
  // read and cleared outside it so the effect does not depend on itself.
  // It also waits for the gallery's measure (galleryLaidOut): until then the
  // gallery's pull-up and strands move every card after the scroll, which
  // left a card 105px below the centre on a cold load.
  $effect(() => {
    void allHearts.length;
    const anchorId = untrack(() => pendingAnchorId);
    if (!browser || !anchorId || !galleryLaidOut) return;
    const target = document.getElementById(anchorId);
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    untrack(() => (pendingAnchorId = null));
  });

  // The ticked hearts, resolved against the page. The bar's button, its count
  // and the dialog all count these and not the raw ids, so a
  // `?selected=` naming a heart this browser does not have cannot promise a
  // template that never arrives.
  let selectedHearts = $derived(allHearts.filter((h) => selectedIds.has(h.id)));

  // "Hent skabeloner" opens the download dialog for the ticked hearts. The
  // dialog (with the laser and page planning behind it) and the gallery
  // hearts' geometry are fetched on the click: the page itself needs neither,
  // since the hearts it shows come prerendered.
  type DialogProps = {
    designs: readonly HeartDesign[];
    lang: Language;
    open: boolean;
    onClose: () => void;
  };
  let DownloadDialog = $state.raw<Component<DialogProps> | null>(null);
  let downloadDesigns = $state.raw<HeartDesign[]>([]);
  let downloadOpen = $state(false);
  let downloadOpener: HTMLElement | null = null;

  async function handleOpenDownload() {
    const selected = selectedHearts;
    if (selected.length === 0) return;
    downloadOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    try {
      const [dialog, { getGalleryDesign }] = await Promise.all([
        import("$lib/components/detail/DownloadDialog.svelte"),
        import("$lib/data/heartDesigns"),
      ]);
      downloadDesigns = selected
        .map((h) => myDesigns[h.id] ?? getGalleryDesign(h.id))
        .filter((d): d is HeartDesign => Boolean(d));
      if (downloadDesigns.length === 0) return;
      DownloadDialog = dialog.default as unknown as Component<DialogProps>;
      downloadOpen = true;
    } catch (err) {
      // The bar has no message slot; at least do not fail silently.
      console.error("Opening the download dialog failed", err);
    }
  }

  async function handleDownloadClose() {
    downloadOpen = false;
    await tick();
    downloadOpener?.focus();
  }
</script>

<svelte:head>
  <title>{metaTitle}</title>
  {@html jsonLd}
</svelte:head>

<PageHeader {lang} active="templates" />

<main id="main-content" tabindex="-1">
  <Hero
    {lang}
    desktop={heroDesktop}
    wide={heroWide}
    mobile={heroMobile}
    revealed={data.heroMarkup === null}
    onReveal={revealAnchor}
  />

  <Gallery
    {lang}
    categories={galleryCategories}
    markup={data.markup}
    designs={data.designs}
    {myHearts}
    {myDesigns}
    {selectedIds}
    selectedCount={selectedHearts.length}
    onDownload={handleOpenDownload}
    onSelect={handleSelect}
    onClick={handleClick}
    onDelete={requestDelete}
    onLayout={handleGalleryLayout}
    {levels}
    {levelsRestored}
    onToggleLevel={handleToggleLevel}
    onClearLevels={handleClearLevels}
    strandScript={data.strandScript}
  />

  <!-- Hangs the hero's hearts while the page is still parsing. It clones them
       out of the cards above, so it belongs after the gallery and nowhere
       else — see $lib/front/heroBootstrap. -->
  <HeroBootstrap script={data.heroScript} />

  <AboutHearts {lang} />
</main>

{#if DownloadDialog}
  <DownloadDialog
    designs={downloadDesigns}
    {lang}
    open={downloadOpen}
    onClose={handleDownloadClose}
  />
{/if}

<Modal
  open={deleteCandidate !== null}
  labelledBy="delete-title"
  initialFocus={cancelDeleteButtonEl}
  onClose={cancelDelete}
>
  <h2 id="delete-title">{t('deleteHeartTitle', lang)}</h2>
  <p>{t('deleteHeartPrompt', lang)}</p>
  <p class="delete-heart-name">{deleteCandidate?.name}</p>
  <div class="delete-actions">
    <button
      type="button"
      class="btn btn-ghost"
      onclick={cancelDelete}
      bind:this={cancelDeleteButtonEl}
    >
      {t('cancel', lang)}
    </button>
    <button type="button" class="btn btn-primary" onclick={confirmDelete}>
      {t('delete', lang)}
    </button>
  </div>
</Modal>

<style>
  /* The delete confirmation's own contents; <Modal> owns the scrim and card. */
  h2 {
    margin: 0 0 8px;
    font-size: 20px;
    color: var(--deep);
  }

  p {
    margin: 8px 0;
    color: var(--muted);
    line-height: 1.5;
  }

  .delete-heart-name {
    font-weight: 600;
    color: var(--ink);
  }

  .delete-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 20px;
  }
</style>

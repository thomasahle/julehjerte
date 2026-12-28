<script lang="ts">
  import { page } from '$app/stores';
  import { beforeNavigate, goto, replaceState } from '$app/navigation';
  import { onMount, tick } from 'svelte';
  import PaperHeart from '$lib/components/PaperHeart.svelte';
  import { pageTitle } from '$lib/seo';
  import { langFromParam, t } from '$lib/i18n';
  import { toHexColors } from '$lib/utils/heartColors';
  import { DEFAULT_COLORS, DEFAULT_COLORS_HEX, type HeartColors } from '$lib/stores/colors';
  import { startWork, subscribeWorkColors, workColors, workId } from '$lib/stores/workColors';
  import { getUserCollection, loadStaticHeartById, saveUserDesign } from '$lib/stores/collection';
  import { noteWorkedOn, readHistory, type HistoryEntry } from '$lib/editor/earlierHearts';
  import { createDefaultFingers } from '$lib/editor/defaultCuts';
  import { sameCuts } from '$lib/editor/cutProblems';
  import { noteSaved } from '$lib/editor/savedNotice.svelte';
  import { askForName, hasDefaultName } from '$lib/utils/defaultName';
  import type { Finger, GridSize, HeartDesign, HeartPattern } from '$lib/types/heart';
  import { parseHeartFromSVGWithReport } from '$lib/utils/heartDesign';
  import { decodeDesignLink, encodeDesignLink } from '$lib/utils/shareDesign';
  import {
    blankOpened,
    stripsOpened,
    earlierOpened,
    galleryOpened,
    importOpened,
    linkOpened,
    sessionOpened,
    type OpenedDesign
  } from '$lib/editor/openedDesign';
  import { MAX_GRID_SIZE, MIN_GRID_SIZE } from '$lib/constants';
  import { importSummary } from '$lib/utils/svgImportSummary';
  import { downloadHeartSvg } from '$lib/editor/svgDownloads';
  import { sanitizeHtml } from '$lib/utils';
  import { trackImportError } from '$lib/analytics';
  import CanvasBackdrop from '$lib/components/editor/CanvasBackdrop.svelte';
  import PageHeader from '$lib/components/PageHeader.svelte';
  import HistoryMenu from '$lib/components/editor/HistoryMenu.svelte';
  import EditorHelp from '$lib/components/editor/EditorHelp.svelte';
  import { browser } from '$app/environment';
  import {
    CheckIcon,
    CloseIcon,
    DownloadIcon,
    HelpIcon,
    PaintbrushIcon,
    SaveIcon,
    UploadIcon
  } from '$lib/components/icons';
  import { NARROW_QUERY } from '$lib/breakpoints';
  import { editorHref, heartHref, homeAnchorHref, href } from '$lib/i18n/routes';
  import { takeHandoff } from '$lib/editor/handoff';
  import { makeHeartAnchorId } from '$lib/utils/heartAnchors';

  // The help window (EditorHelp): how to begin, with the rest of the help under it. It opens by itself the
  // first time someone comes to draw, with that rest folded away. Not on the Escher tab, which works another
  // way and has its own line of help over the canvas. Focus returns to the button that opens it.
  const HELP_KEY = 'editor.introSeen';
  let showHelp = $state(false);
  let wholeHelp = $state(false);
  let helpButtonEl: HTMLButtonElement | null = $state(null);

  onMount(() => {
    if (urlEscher || currentPattern) return;
    try {
      showHelp = localStorage.getItem(HELP_KEY) !== '1';
    } catch {
      // Storage unavailable: better never by itself than on every visit.
    }
  });

  function openHelp(): void {
    wholeHelp = true;
    showHelp = true;
  }

  function closeHelp(): void {
    if (!showHelp) return;
    showHelp = false;
    try {
      localStorage.setItem(HELP_KEY, '1');
    } catch {
      // Ignored: see above.
    }
    tick().then(() => helpButtonEl?.focus({ preventScroll: true }));
  }

  // The whole way over to Mal is lazy (see openInPaint), so on a cold cache the
  // press is a network round trip with nothing on screen to show for it. The
  // button is disabled meanwhile: it stops a second press from rasterising and
  // navigating a second time, and it is the only feedback the press has.
  let paintBusy = $state(false);

  // Inline status/error message shown in the actions panel (replaces alert()).
  type StatusKey = 'save' | 'import' | 'load' | 'pdf';
  let statusMessage = $state<{ key: StatusKey; kind: 'error' | 'info'; text: string } | null>(null);

  function showStatus(key: StatusKey, kind: 'error' | 'info', text: string): void {
    statusMessage = { key, kind, text };
  }

  function clearStatus(key?: StatusKey): void {
    if (key && statusMessage?.key !== key) return;
    statusMessage = null;
  }

  function isQuotaExceeded(err: unknown): boolean {
    if (!(err instanceof DOMException)) return false;
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }

  function reportSaveError(err: unknown): void {
    console.error('Saving heart failed', err);
    showStatus('save', 'error', t(isQuotaExceeded(err) ? 'saveStorageFull' : 'saveFailed', lang));
  }

  // The editor accepts these URL inputs:
  //   /editor/?from=<gallery-id>   loads /hearts/<id>.svg (like the detail page) and edits a copy
  //   /editor/?from=session        takes the heart Mal found out of the editor session (PAINT.md §3)
  //   /editor/?strips=<n>          a plain n × n check with straight cuts, as a new heart
  //   /editor/#design=<payload>    user-created heart; payload = encodeDesignLink(d)
  //   /editor/?design=<payload>    legacy form of the same payload (kept so old links keep working)
  //   …#work=<id>                  the heart drawn from any of these, as it is among "Tidligere hjerter":
  //                                put there at the first edit (`setAddress`), so a reload keeps the drawing.
  //                                Where the browser has no such heart the rest of the address counts.
  // edit=true is read from the query string (also accepted in the hash): the heart is one of "Mine
  // hjerter", opened as it is saved there now (it autosaves), the payload standing in where it is not.
  function parseDesignPayload(raw: string): HeartDesign | null {
    const design = decodeDesignLink(raw);
    if (!design) console.error('Failed to parse design from URL');
    return design;
  }

  /** `escher`: the page's own address opens Tegn on its Escher tab (`/editor/escher/`). */
  let { escher: escherPage = false }: { escher?: boolean } = $props();

  function getEditorUrlInput(): {
    design: HeartDesign | null;
    fromId: string | null;
    fromSession: boolean;
    strips: number | null;
    isEditMode: boolean;
    escher: boolean;
    work: OpenedDesign | null;
  } {
    if (!browser) {
      return { work: null, design: null, fromId: null, fromSession: false, strips: null, isEditMode: false, escher: false };
    }
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const get = (key: string) => query.get(key) ?? hash.get(key);
    // `/editor/escher/`, or an older link's `?tab=escher`, opens Tegn on that tab.
    const escher = escherPage || get('tab') === 'escher';
    const workedOn = hash.get('work');
    const mine = workedOn ? getUserCollection().find((h) => h.id === workedOn) : undefined;
    const work = mine ?? (workedOn ? readHistory().find((entry) => entry.design.id === workedOn)?.design : undefined);
    if (work) {
      return { work: earlierOpened(work, !!mine), design: null, fromId: null, fromSession: false, strips: null, isEditMode: !!mine, escher };
    }
    const designData = hash.get('design') ?? query.get('design');
    const linked = designData ? parseDesignPayload(designData) : null;
    const saved = linked && get('edit') === 'true' ? getUserCollection().find((h) => h.id === linked.id) : undefined;
    const design = saved ?? linked;
    const rawFrom = design ? null : get('from');
    // `?from=session` is Mal handing over the heart Find snit found (PAINT.md
    // §3): the design waits in the editor session, not in the gallery, so it
    // must not be looked up as an id.
    const fromSession = rawFrom === 'session';
    const fromId = !fromSession && rawFrom && /^[A-Za-z0-9_-]+$/.test(rawFrom) ? rawFrom : null;
    const strips = design || rawFrom ? NaN : Number(get('strips') ?? NaN);
    return {
      work: null,
      design,
      fromId,
      fromSession,
      strips: Number.isInteger(strips) && strips >= MIN_GRID_SIZE && strips <= MAX_GRID_SIZE ? strips : null,
      isEditMode: design !== null && get('edit') === 'true',
      escher
    };
  }

  // Parse URL inputs ONCE at module initialization time
  const {
    work: urlWork,
    design: urlDesignFromLink,
    fromId: urlFromId,
    fromSession: urlFromSession,
    strips: urlStrips,
    isEditMode: urlEditMode,
    escher: urlEscher
  } = getEditorUrlInput();

  // The heart Mal found, taken exactly once, before the first render so the
  // editor never shows a blank heart it is about to replace. It arrives as a new
  // unsaved heart with its own name, so it goes down the same road as a shared
  // `#design=` link — only the naming below differs.
  //
  // `$lib/editor/handoff` is a module of its own for this one import: reaching
  // the session store from here would pull the mask and symmetry code into the
  // draw page's own bundle, which PAINT.md §8 forbids. Taking it empties the
  // slot for good, so a reload finds the heart by its `#work=` instead; where
  // that is gone, the blank editor already on screen is the right answer rather
  // than an error about a heart nobody asked for.
  const sessionDesign = urlFromSession ? takeHandoff() : null;
  // The heart's colours in the colourful mode ($lib/stores/workColors): a heart from a link or from
  // "Mine hjerter" brings its own, one handed over by Mal or a design page keeps those it was made in,
  // and a blank heart is dealt a pair.
  if (browser && !sessionDesign) startWork(urlWork?.initial?.id ?? urlDesignFromLink?.id);

  let lang = $derived(langFromParam($page.params.lang));
  // What the page opens on, from its address, named in the page's language. The name goes into its
  // field after mount, so the server's markup and the browser's first agree.
  const openingLang = langFromParam($page.params.lang);
  const opening = urlWork
    ? urlWork
    : sessionDesign
    ? sessionOpened(sessionDesign, openingLang)
    : urlDesignFromLink
      ? linkOpened(urlDesignFromLink, urlEditMode, openingLang)
      : urlStrips
        ? stripsOpened(urlStrips, openingLang)
        : blankOpened(openingLang);

  // The design that rides along into what is saved (see `openDesign`).
  let initialDesign = $state<HeartDesign | null>(opening.initial);
  // A shared link opens the heart it carries for editing; the heart Mal hands
  // over is a new unsaved one, so the page is "create", not "edit".
  let editingExisting = $state(urlDesignFromLink !== null || urlEditMode);
  let isEditMode = $state(opening.editMode); // true = editing custom heart, false = creating copy
  let editorKey = $state(0); // Key to force PaperHeart remount

  // The heart PaperHeart opens on, and then the cuts as it last told them (`takeCuts`).
  let currentFingers: Finger[] = $state(opening.heart.fingers);
  let currentGridSize: GridSize = $state(opening.heart.gridSize);
  let currentWeaveParity: 0 | 1 = $state(opening.heart.weaveParity);
  // The Escher tab's tile, while the cuts are its own (HeartDesign.pattern).
  let currentPattern: HeartPattern | undefined = $state(opening.heart.pattern);

  // The heart's name, author and description ride along as it was opened: they are written on the
  // heart's own page ($lib/components/detail/HeartPanel), not here.
  let heartName = $state('');
  let authorName = $state(opening.author);
  let description = $state(opening.description);
  // Viewing colours come from the header's shared controls and never schedule an edit.
  let colors = $state<HeartColors>({ ...DEFAULT_COLORS });
  let editorEl: HTMLDivElement | null = $state(null);
  let headerEl: HTMLElement | null = $state(null);
  let importInput: HTMLInputElement | null = $state(null);
  let draftId = $state<string | null>(urlWork?.initial?.id ?? null);
  let autosaveTimeout: ReturnType<typeof setTimeout> | null = null;
  let autosaveDirty = false;
  // Where autosave writes. Only a heart that is already in "Mine hjerter" goes
  // straight back into the collection; anything new (a blank editor, a copy of a
  // gallery heart, a shared link) is only among "Tidligere hjerter" ($lib/editor/earlierHearts)
  // until the visitor presses "Gem", so a stray edit leaves no card behind.
  let savesToCollection = $state(false);
  // Opening an earlier heart cancels whatever ?from= is still fetching, so the
  // gallery heart cannot land on top of it.
  let pendingLoadSuperseded = false;
  // Serialized design as first emitted by PaperHeart; used to tell real edits from the initial emission.
  let designBaseline: string | null = null;
  let hasDesignEdits = false;
  // The cuts as last reported, so the same cuts again (an edit that moved nothing) are no edit.
  let lastCuts: string | null = null;
  // The heart came in as work that is in no collection: an earlier heart, or the one Mal found.
  let cameUnsaved = urlWork !== null && !urlEditMode;
  // Whether the heart holds work that is not in "Mine hjerter": a heart that is not
  // there yet (a new one, a copy, an import, Mal's) edited since it opened. "Gem"
  // wears a dot for it, as tiled.art turns its Save button red. A heart that is
  // there already saves its edits itself (autosave), so it has none unless that failed.
  let unsaved = $state(urlWork !== null && !urlEditMode);
  // The heart the page's address names as the one worked on (`#work=`).
  let addressWork: string | null = urlWork && !urlEditMode ? (urlWork.initial?.id ?? null) : null;
  const AUTOSAVE_DEBOUNCE_MS = 600;

  // Below 900px the editor keeps its old stacked layout: the heart panels go under the
  // canvas instead of into PaperHeart's right-hand column (docs/redesign/DESIGN.md §7).
  // NARROW_QUERY is the same string PaperHeart and the stylesheets switch on; set in
  // onMount so SSR and hydration agree.
  let isNarrow = $state(false);

  // The page's own heading. The top bar is a back link, the wordmark and three
  // buttons, so the heading is visually hidden — but every other route has an
  // h1 and heading navigation should not start at the panel titles.
  let pageHeading = $derived(editingExisting ? t('editHeart', lang) : t('createNewHeartTitle', lang));
  // What "Gem" says it does, on hover and to a screen reader: that the heart is not saved yet, while it is not.
  // The panel's other actions, behind "Avanceret": the one button shown saves the heart and opens its page.
  let advancedOpen = $state(false);
  // The one button's words: a heart of "Mine hjerter" saves itself as it is drawn, so there the button
  // only fetches.
  let actionLabel = $derived(t('editorDone', lang));
  let saveLabel = $derived(unsaved ? t('saveNotYetSaved', lang) : isEditMode ? t('saveChanges', lang) : t('saveToMyHearts', lang));

  onMount(() => {
    // Initialize colors
    colors = workColors();
    const unsubscribeColors = subscribeWorkColors((c) => { colors = c; });

    heartName = opening.name;

    if (!isEditMode && !draftId) {
      draftId = generateId();
    }

    // An existing heart is one that is already in "Mine hjerter". Only the detail
    // page of such a heart builds an ?edit=true link, but the collection is asked
    // as well: a hand-made link, or a heart deleted in another tab meanwhile,
    // must start a new heart rather than resurrect a card.
    const editedId = isEditMode ? initialDesign?.id : undefined;
    savesToCollection = editedId ? getUserCollection().some((h) => h.id === editedId) : false;

    if (sessionDesign) {
      cameUnsaved = true;
      scheduleAutosave();
    }

    if (urlFromId) {
      void loadDesignFromGallery(urlFromId);
    }
    if (!editorEl) return unsubscribeColors;

    let ro: ResizeObserver | null = null;
    let resizeListener: (() => void) | null = null;

    // The canvas fills the viewport minus the header, so the header's real
    // height becomes a custom property. headerEl is bound from <PageHeader>.
    const updateHeaderHeightVar = async () => {
      await tick();
      if (!headerEl || !editorEl) return;
      const headerHeight = headerEl.getBoundingClientRect().height;
      editorEl.style.setProperty('--editor-header-height', `${Math.round(headerHeight)}px`);
    };

    updateHeaderHeightVar();

    const win = globalThis as unknown as Window;
    if ('ResizeObserver' in win) {
      ro = new ResizeObserver(() => {
        updateHeaderHeightVar();
      });
      if (headerEl) ro.observe(headerEl);
    } else {
      resizeListener = () => updateHeaderHeightVar();
      win.addEventListener('resize', resizeListener, { passive: true });
    }

    return () => {
      unsubscribeColors();
      ro?.disconnect();
      if (resizeListener) win.removeEventListener('resize', resizeListener);
    };
  });

  onMount(() => {
    const mq = window.matchMedia(NARROW_QUERY);
    const sync = () => (isNarrow = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });

  /** The heart as PaperHeart tells it (`onFingersChange`). */
  type Told = { fingers: Finger[]; gridSize: GridSize; weaveParity: 0 | 1; pattern: () => HeartPattern | null; isStart: () => boolean };

  // The last step of the drag going on, as PaperHeart told it: taken when the drag is let go, or the
  // page left before that.
  let dragStep: Told | null = null;

  function handleFingersChange(
    fingers: Finger[],
    gridSize: GridSize,
    weaveParity: 0 | 1,
    pattern: () => HeartPattern | null,
    isStart: () => boolean,
    settled: boolean
  ) {
    const told = { fingers, gridSize, weaveParity, pattern, isStart };
    // Nothing is worked out at a step of a drag: the drag would pay for it at every move.
    if (!settled) {
      dragStep = told;
      return;
    }
    // Its last step is noted first: a drag that ends where it began (an edge pulled in too little for a
    // strip goes back) is an edit all the same.
    const step = dragStep;
    dragStep = null;
    if (step) noteCuts(step);
    takeCuts(told);
    nameWorkInAddress();
  }

  /** The page's address from here on; what it opened from before is not opened by a reload. */
  function setAddress(address: string, work: string | null): void {
    addressWork = work;
    replaceState(address, {});
  }

  /**
   * The heart drawn on, once it is more than what the address opens, is named in it (`#work=`), so a
   * reload, or Back and Forward, finds the drawing. The rest of the address stays, for a browser that
   * does not have the heart. "Mine hjerter" are in the address themselves.
   */
  function nameWorkInAddress(): void {
    if (savesToCollection || !draftId || addressWork === draftId || !(hasDesignEdits || cameUnsaved)) return;
    const { pathname, search, hash } = window.location;
    const rest = hash.replace(/^#/, '').split('&').filter((part) => part && !part.startsWith('work='));
    setAddress(`${pathname}${search}#${[...rest, `work=${encodeURIComponent(draftId)}`].join('&')}`, draftId);
  }

  /** The drag going on, as far as it has got: the page is left in the middle of it. */
  function takeDragStep(): void {
    const step = dragStep;
    dragStep = null;
    if (step) takeCuts(step);
  }

  function takeCuts(told: Told): void {
    // Not at the first telling, which is the heart as it opened.
    if (lastCuts !== null && !savesToCollection && startsAgain(told)) keepAndStartNew();
    currentFingers = told.fingers;
    currentGridSize = told.gridSize;
    currentWeaveParity = told.weaveParity;
    // The tile alone is not an edit: it comes and goes with the tab, and is saved with the next change.
    currentPattern = told.pattern() ?? undefined;
    noteCuts(told);
  }

  /** The heart is as "Start forfra" leaves it: the plain one, or an Escher type's start. */
  const startsAgain = ({ fingers, gridSize, isStart }: Told): boolean => isStart() || sameCuts(fingers, createDefaultFingers(gridSize));

  /**
   * "Start forfra", or Fortryd all the way back: what was drawn stays among "Tidligere hjerter", and what
   * is drawn next is a heart of its own rather than written over it.
   */
  function keepAndStartNew(): void {
    clearAutosaveTimer();
    flushAutosave();
    draftId = generateId();
    unsaved = false;
    cameUnsaved = false;
    resetDesignBaseline();
    // Nor does a reload open what was drawn, or the heart that was drawn from.
    if (addressWork) setAddress(window.location.pathname, null);
  }

  /** Whether the cuts told are an edit, to be saved, or the heart as it opened. */
  function noteCuts({ fingers, gridSize, weaveParity, isStart }: Told): void {
    // PaperHeart emits once on mount (with reconciled boundary curves). That is not a
    // user edit, so only autosave once the design actually differs from that baseline.
    const snapshot = JSON.stringify({ fingers, gridSize, weaveParity });
    if (snapshot === lastCuts) return;
    lastCuts = snapshot;
    if (!hasDesignEdits) {
      if (designBaseline === null || snapshot === designBaseline) {
        designBaseline = snapshot;
        return;
      }
      // Nor is an Escher type's start, which the tab draws itself as it opens: "Gem" gets no dot for it, and it
      // is not kept.
      if (isStart()) return;
      hasDesignEdits = true;
    }
    scheduleAutosave();
    // Taken back (Fortryd) to the cuts it opened with, and nothing else changed: nothing to save.
    if (snapshot === designBaseline && !cameUnsaved) unsaved = false;
  }


  /**
   * Tegn on another heart, drawn afresh (PaperHeart remounts): its cuts, its details, the design that
   * rides along, and whether it is one of "Mine hjerter". What the page keeps of the heart before it (the
   * changes noted, a drag going on) goes. Where it is saved, and what else the way it came sets, is the
   * caller's.
   */
  function openDesign(opened: OpenedDesign): void {
    currentFingers = opened.heart.fingers;
    currentGridSize = opened.heart.gridSize;
    currentWeaveParity = opened.heart.weaveParity;
    currentPattern = opened.heart.pattern;
    heartName = opened.name;
    authorName = opened.author;
    description = opened.description;
    isEditMode = opened.editMode;
    initialDesign = opened.initial;
    resetDesignBaseline();
    editorKey++;
  }

  // Reset the autosave baseline before remounting PaperHeart with a new design.
  function resetDesignBaseline(): void {
    designBaseline = null;
    hasDesignEdits = false;
    lastCuts = null;
    // A drag in the heart going away is not the new heart's.
    dragStep = null;
  }

  // ?from=<gallery-id>: fetch the static heart and edit it as a copy (same flow as ?design= links).
  async function loadDesignFromGallery(id: string): Promise<void> {
    const design = await loadStaticHeartById(id);
    // The visitor opened an earlier heart while this was loading: leave their heart alone.
    if (pendingLoadSuperseded) return;
    if (!design) {
      showStatus('load', 'error', t('heartNotFound', lang));
      return;
    }
    // The copy keeps the gallery heart's colours.
    startWork(design.id);
    draftId = generateId();
    openDesign(galleryOpened(design, lang));
    editingExisting = true;
    unsaved = false;
  }

  /**
   * "Mal på hjertet": this heart as a mask, and over to Mal (PAINT.md §2).
   *
   * The rasteriser, the mask and the session are loaded at the press rather than
   * imported at the top of the file: they are Mal's modules, and PAINT.md §8
   * keeps them out of the draw page's bundle. A visitor who never presses the
   * button never downloads them.
   */
  async function openInPaint(): Promise<void> {
    const [{ rasterizeDesign }, { detectSymmetry: detectMaskSymmetry }, { session, setMaskFromDraw }, { MASK_SIZE, maskMismatch }] =
      await Promise.all([
        import('$lib/paint/rasterize'),
        import('$lib/paint/symmetry'),
        import('$lib/editor/session.svelte'),
        import('$lib/paint/mask')
      ]);
    const design = createHeartDesign();
    // With where between the cells each cut runs, so Mal draws the cuts as curves.
    const mask = rasterizeDesign(design, MASK_SIZE, { levels: true });
    // A heart that is still the one Find snit found weaves the same picture: Mal opens as it was left, on that heart and the drawing it
    // was found for, rather than on the heart's own picture.
    if (session.result &&
        maskMismatch(rasterizeDesign(session.result.design, mask.size).data, mask.data) === 0) {
      await goto(href('paint', lang));
      return;
    }
    // What the mask turns out to be symmetric under becomes both the setting Mal
    // paints under and the "fundet" tags on its rows (PAINT.md §5).
    const found = detectMaskSymmetry(mask);
    // sourceName says where the mask came from, which for a heart carried over from
    // Tegn is that heart. It is not a name for whatever Mal makes next: a heart Mal
    // hands back carries its own `name` (see `sessionDesign` above), so deriving one
    // from this would turn a Tegn → Mal → Tegn round trip into "Mit hjerte fra
    // billede".
    // What was painted in Mal comes back with its Fortryd.
    setMaskFromDraw(mask, { sourceName: design.name, symmetry: found, found });
    await goto(href('paint', lang));
  }

  /**
   * Say that the way into Mal did not work.
   *
   * Everything openInPaint needs is fetched at the moment of the press, and on a
   * prerendered site those requests are the ones that fail: a redeploy makes the
   * loaded build's chunk hashes 404, and an offline tab fails identically. Without
   * this the rejection reaches nobody — the URL does not change, the panel stays
   * empty and only the console knows — so the press reads as a dead button.
   */
  function reportPaintError(err: unknown): void {
    console.error('Opening the heart in Mal failed', err);
    showStatus('load', 'error', t('paintOpenFailed', lang));
  }

  // "Mal på hjertet": this heart over to Mal without a question, since Fortryd in
  // Mal brings back what was painted there. A heart still as Find snit found it
  // leaves Mal as it was (see openInPaint).
  function paintOnHeart(): void {
    if (paintBusy) return;
    paintBusy = true;
    openInPaint()
      .catch(reportPaintError)
      .finally(() => {
        paintBusy = false;
      });
  }

  // In the palette slot the heart is drawn in, so it keeps its colours on its own page.
  const generateId = (): string => workId();

  function getDesignId(): string {
    if (isEditMode && initialDesign) return initialDesign.id;
    if (!draftId) draftId = generateId();
    return draftId;
  }

  function createHeartDesign(): HeartDesign {
    return {
      // In edit mode, keep the original ID; otherwise generate a new one
      id: getDesignId(),
      name: sanitizeHtml(heartName),
      author: sanitizeHtml(authorName),
      authorUrl: initialDesign?.authorUrl,
      publisher: initialDesign?.publisher,
      publisherUrl: initialDesign?.publisherUrl,
      source: initialDesign?.source,
      date: initialDesign?.date,
      description: sanitizeHtml(description) || undefined,
      // The written paragraphs of a gallery heart (or an imported file) are not
      // edited here; they ride along so "Eksportér SVG" writes them back.
      descriptions: initialDesign?.descriptions,
      // The names per language ride along too, but only while the heart still
      // has its own name: a copy or a renamed heart is named once, by the visitor.
      names: initialDesign && sanitizeHtml(heartName) === initialDesign.name ? initialDesign.names : undefined,
      weaveParity: currentWeaveParity,
      // Preserve the appearance in exported files; site previews use the header's pair.
      colors: toHexColors(colors, DEFAULT_COLORS_HEX),
      gridSize: currentGridSize,
      overlapAspectRatio: initialDesign?.overlapAspectRatio,
      pattern: currentPattern,
      fingers: currentFingers
    };
  }

  function flushAutosave(): void {
    if (!browser) return;
    if (!autosaveDirty) return;
    autosaveDirty = false;
    const design = createHeartDesign();
    // A plain heart is nobody's work: a drag that ended where it began, say.
    if (!savesToCollection && !currentPattern && sameCuts(design.fingers, createDefaultFingers(design.gridSize))) return;
    // A failure here costs only the memory, so it stays silent, unlike a failed
    // save, which the visitor has asked for and must hear about.
    noteWorkedOn(design);
    if (!savesToCollection) return;
    try {
      saveUserDesign(design);
      clearStatus('save');
    } catch (err) {
      autosaveDirty = true;
      unsaved = true;
      reportSaveError(err);
    }
  }

  function clearAutosaveTimer(): void {
    if (!autosaveTimeout) return;
    clearTimeout(autosaveTimeout);
    autosaveTimeout = null;
  }

  function scheduleAutosave(): void {
    if (!browser) return;
    autosaveDirty = true;
    if (!savesToCollection) unsaved = true;
    clearAutosaveTimer();
    autosaveTimeout = setTimeout(() => {
      autosaveTimeout = null;
      flushAutosave();
      nameWorkInAddress();
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  /** All that is drawn so far, written now: before another heart is opened, or the page left. */
  function writeWork(): void {
    takeDragStep();
    clearAutosaveTimer();
    flushAutosave();
  }

  /**
   * "Tidligere hjerter": an earlier heart in place of the one on screen, which is on the list itself by
   * then. One of "Mine hjerter" opens as it is saved there now, and saves its edits there.
   */
  function openEarlier({ design: kept }: HistoryEntry): void {
    writeWork();
    pendingLoadSuperseded = true;
    const saved = getUserCollection().find((h) => h.id === kept.id), design = saved ?? kept;
    startWork(design.id);
    draftId = design.id;
    savesToCollection = !!saved;
    unsaved = !saved;
    cameUnsaved = !saved;
    editingExisting = !!saved;
    clearStatus();
    openDesign(earlierOpened(design, !!saved));
    // The address is the heart's own: a reload must not open the heart before it.
    if (saved) setAddress(editorHref(lang, `?edit=true#design=${encodeDesignLink(design)}`), null);
    else setAddress(editorHref(lang, `#work=${encodeURIComponent(design.id)}`), design.id);
  }

  function downloadSVG() {
    downloadHeartSvg(createHeartDesign());
  }


  /**
   * "Gem": the heart into "Mine hjerter", and the editor stays on it, saying so with a way to the heart's
   * card (user tests, 2026-10-20 to 22: every tester was thrown by "Gem" leaving the editor). From here it
   * is a heart of "Mine hjerter": it saves its own edits (autosave), and the page's address opens it
   * again (`?edit=true`), so a reload, or Back and Forward, finds it rather than a blank heart or a
   * second copy to save.
   *
   * "Gem og hent skabelon" (`open`) saves the same way and then opens the heart's own page, where the
   * template is fetched beside the film of the weaving and Tegn af. A heart with a name nobody typed
   * ("Mit hjerte", "Bølger (Kopi)") is named there as it arrives (`askForName`).
   */
  function save(open = false) {
    if (!browser) return;

    // The save below writes exactly what the pending autosave would have.
    clearAutosaveTimer();
    autosaveDirty = false;

    const design = createHeartDesign();
    try {
      saveUserDesign(design);
      clearStatus('save');
    } catch (err) {
      reportSaveError(err);
      return;
    }

    noteWorkedOn(design);
    savesToCollection = true;
    unsaved = false;
    cameUnsaved = false;
    isEditMode = true;
    editingExisting = true;
    initialDesign = design;
    const payload = encodeDesignLink(design);
    setAddress(editorHref(lang, `?edit=true#design=${payload}`), null);
    noteSaved(design.name || t('myHeart', lang), homeAnchorHref(makeHeartAnchorId(design.id), lang));
    if (open) {
      if (hasDefaultName(design.name)) askForName(design.id);
      void goto(heartHref(design.id, lang));
    }
  }

  function handleImport(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const { design, report } = parseHeartFromSVGWithReport(content, file.name);

        if (!design) {
          trackImportError(file.name, 'No valid paths found in SVG');
          showStatus('import', 'error', t('invalidHeartFile', lang));
          return;
        }

        // What the importer made of the file, so the author sees it at once.
        showStatus('import', 'info', importSummary(design, report, lang).text);
        writeWork();
        openDesign(importOpened(design, lang));
        editingExisting = false;
        draftId = generateId();
        // An imported file is another new heart: it stays out of "Mine hjerter" until "Gem".
        savesToCollection = false;
        setAddress(editorHref(lang, `#work=${encodeURIComponent(draftId)}`), draftId);
        scheduleAutosave();
      } catch (err) {
        trackImportError(file.name, err instanceof Error ? err.message : 'Unknown parse error');
        showStatus('import', 'error', t('invalidHeartFile', lang));
      }
    };
    reader.readAsText(file);
  }

  $effect(() => {
    if (!browser) return;
    const handler = () => {
      writeWork();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  });

  beforeNavigate((navigation) => {
    if (!browser || !navigation) return;
    writeWork();
  });
</script>

<svelte:head>
  <title>{pageTitle('editor', lang, escherPage ? 'escher' : undefined)}</title>
</svelte:head>

<!--
  Hjertedetaljer + Handlinger. On desktop this snippet is handed to PaperHeart, which
  renders it at the bottom of the floating 340px panel so all five sections share one column and
  one "Skjul panel" control; below 900px the same snippet is rendered under the canvas.
  It is authored here, so the styles below reach it in both places.
-->
{#snippet heartPanels()}
  <section class="editor-panel">
    <h2 class="panel-title">{t('actions', lang)}</h2>
    {#if statusMessage}
      <div class={`status-message ${statusMessage.kind}`} role="alert">
        <span class="status-text">{statusMessage.text}</span>
        <button
          type="button"
          class="status-dismiss"
          onclick={() => clearStatus()}
          aria-label={t('dismissMessage', lang)}
        >
          <CloseIcon size={16} />
        </button>
      </div>
    {/if}
    <div class="action-buttons">
      <button type="button" class="btn btn-primary action" onclick={() => save(true)}>
        {actionLabel}
        <CheckIcon size={16} />
      </button>
      <HistoryMenu {lang} currentId={isEditMode && initialDesign ? initialDesign.id : draftId} onBeforeRead={writeWork} onOpen={openEarlier} />
      <button type="button" class="advanced" aria-expanded={advancedOpen} onclick={() => (advancedOpen = !advancedOpen)}>
        <span class="marker" class:open={advancedOpen} aria-hidden="true">▸</span>{t('editorAdvanced', lang)}
      </button>
      {#if advancedOpen}
      <button type="button" class="btn btn-ghost action" onclick={() => save()} title={saveLabel}>
        <SaveIcon size={16} />
        {t('editorSave', lang)}
      </button>
      <button
        type="button"
        class="btn btn-ghost action"
        onclick={paintOnHeart}
        disabled={paintBusy}
        aria-busy={paintBusy}
      >
        <PaintbrushIcon size={16} />
        {t('paintOnHeart', lang)}
      </button>
      <button type="button" class="btn btn-ghost action" onclick={downloadSVG}>
        <DownloadIcon size={16} />
        {t('editorExportSvg', lang)}
      </button>
      <button type="button" class="btn btn-ghost action" onclick={() => importInput?.click()}>
        <UploadIcon size={16} />
        {t('editorImportSvg', lang)}
      </button>
      <input
        bind:this={importInput}
        id="import-svg"
        name="import-svg"
        type="file"
        accept=".svg"
        onchange={handleImport}
        hidden
      />
      {/if}
    </div>
  </section>
{/snippet}

<!-- The name and author the heart carries are shown nowhere here (they are written on the heart's own
     page); the attributes say them to the page's tests. -->
<div class="editor" bind:this={editorEl} data-heart-name={heartName} data-heart-author={authorName} data-heart-unsaved={unsaved}>
  <!-- variant="editor" is the logo bar; the site nav links and the GitHub pill
       belong on content pages, not in the full-screen tool. -->
  <PageHeader bind:ref={headerEl} {lang} variant="editor">
    <button
      type="button"
      class="btn btn-sm btn-ghost btn-icon icon-button"
      bind:this={helpButtonEl}
      onclick={openHelp}
      aria-haspopup="dialog"
      aria-expanded={showHelp}
      aria-label={t('helpOpenAriaLabel', lang)}
    >
      <HelpIcon size={20} />
      <span class="help-label">{t('helpOpenAriaLabel', lang)}</span>
    </button>
    <button type="button" class="btn btn-sm btn-primary" onclick={() => save(true)}>
      {actionLabel}
      <CheckIcon size={18} />
    </button>
  </PageHeader>

  <main id="main-content" tabindex="-1">
  <h1 class="sr-only">{pageHeading}</h1>
  <div class="editor-top">
    <!-- The canvas' sky and landscape. It belongs to the page, not to the editor
         component: the drawing may be inlined only once per page, and this is the
         editor page's one copy (it has no <Scene>). Outside {#key}, so remounting
         the editor with another heart does not re-inline the drawing's ids. -->
    <CanvasBackdrop />
    {#key editorKey}
      <PaperHeart
        {lang}
        fullPage
        onFingersChange={handleFingersChange}
        initialGridSize={currentGridSize}
        initialFingers={currentFingers}
        initialWeaveParity={currentWeaveParity}
        initialPattern={currentPattern}
        initialEscherTab={urlEscher}
        panelExtra={isNarrow ? undefined : heartPanels}
      />
    {/key}
  </div>

  {#if isNarrow}
    <aside class="sidebar">
      {@render heartPanels()}
    </aside>
  {/if}
  </main>

  <EditorHelp {lang} open={showHelp} whole={wholeHelp} onClose={closeHelp} />
</div>


<style>
  .editor {
    position: relative;
    z-index: 1;
    padding: 0;
    padding-bottom: 3rem;
    background: var(--page);
    --editor-header-height: var(--nav-height);
  }

  /* position: relative so <CanvasBackdrop> can fill exactly this box — the canvas
     area and nothing else. */
  .editor-top {
    position: relative;
    height: calc(90dvh - var(--editor-header-height));
    min-height: 360px;
    display: flex;
    flex-direction: column;
  }

  .editor-top :global(.paper-heart.fullPage) {
    flex: 1 1 auto;
    min-height: 0;
  }

  /* Below 900px the editor is a page that scrolls: tool row, canvas (which keeps
     its own height inside PaperHeart) and the cards follow each other, so the box
     takes the height of what it holds instead of squeezing the canvas. */
  @media (max-width: 899px) {
    .editor-top {
      height: auto;
      min-height: 0;
    }

    .editor-top :global(.paper-heart.fullPage) {
      flex: none;
    }
  }

  /* Keep the shared colour footer visible below the desktop canvas. */
  @media (min-width: 900px) {
    .editor {
      padding-bottom: 0;
    }

    .editor-top {
      height: calc(100dvh - var(--editor-header-height) - var(--site-footer-height, 100px));
    }
  }

  /* Top bar (docs/redesign/DESIGN.md §7): Help, and the one action. They
     are .btn-sm / .btn-icon; only the help button's white fill (it sits on the
     header's own background, not on the page) is left to say here. */
  .icon-button {
    flex: none;
    background: var(--white);
  }

  /* .editor-panel and .panel-title come from src/app.css; .field is this
     route's own, for the Hjertedetaljer inputs. */
  .advanced {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  .advanced .marker {
    display: inline-block;
    transition: transform 0.15s;
  }

  .advanced .marker.open {
    transform: rotate(90deg);
  }

  .action-buttons {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .action {
    height: 40px;
    width: 100%;
    font-size: 14px;
  }

  .status-message {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.5rem 0.6rem;
    border-radius: 8px;
    font-size: 13px;
    line-height: 1.4;
  }

  .status-message.error {
    background: var(--alert-bg);
    border: 1px solid var(--alert-border);
    color: var(--alert-ink);
  }

  .status-message.info {
    background: var(--cream2);
    border: 1px solid var(--line);
    color: var(--green);
  }

  .status-text {
    flex: 1 1 auto;
  }

  .status-dismiss {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    width: 24px;
    height: 24px;
    margin: -2px -4px 0 0;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .status-dismiss:hover {
    background: var(--hover-wash);
  }

  /* Below 900px the panels sit under the canvas, as they always have. */
  .sidebar {
    width: min(420px, calc(100% - 2rem));
    margin: 1.5rem auto 0 auto;
  }

</style>

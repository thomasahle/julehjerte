<!--
  The heart detail page — docs/redesign/DESIGN.md §4.

  A page-wide winter scene: the landscape drawing runs edge to edge along the
  bottom, three firs are drawn over it on the left, and the heart hangs from the
  big one on a stage whose four thumbnails swap the big view. The translucent
  panel on the right carries the name, the paragraph about this heart and the
  facts, with the action buttons directly under it; below the scene the
  rest of the category is offered as "Flere {kategori}".

  Behaviour that must survive any restyling: /hjerte/delt/ (a heart shared in the
  URL fragment, noindex, "Gem i Mine hjerter"), the editor hand-off in editHref,
  navigator.share with a clipboard fallback, the "Hent skabelon" dialog for the
  printer PDF and the laser file (docs/redesign/DOWNLOAD.md), the tracing mode
  (docs/redesign/TRACE.md) and the analytics events.
-->
<script lang="ts">
  import { page } from "$app/stores";
  import { onMount, tick } from "svelte";
  import { browser } from "$app/environment";
  import type { PageProps } from "./$types";
  import HeartActions from "$lib/components/detail/HeartActions.svelte";
  import { myPhotos } from "$lib/myPhotos";
  import HeartPanel from "$lib/components/detail/HeartPanel.svelte";
  import { sanitizeHtml } from "$lib/utils";
  import { takeNameAsk } from "$lib/utils/defaultName";
  import HeartStage from "$lib/components/detail/HeartStage.svelte";
  import RelatedHearts from "$lib/components/detail/RelatedHearts.svelte";
  import TraceMode from "$lib/components/detail/TraceMode.svelte";
  import DownloadDialog from "$lib/components/detail/DownloadDialog.svelte";
  import Fir from "$lib/components/Fir.svelte";
  import Scene from "$lib/components/Scene.svelte";
  import PageHeader from "$lib/components/PageHeader.svelte";
  import StatusPage from "$lib/components/StatusPage.svelte";
  import { FIR_FILLS } from "$lib/landscape";
  import { getUserCollection, newHeartId, saveUserDesign } from "$lib/stores/collection";
  import {
    SITE_DOMAIN,
    SITE_NAME,
    SITE_URL,
  } from "$lib/config";
  import { templatePdfPath } from "$lib/templatePdf";
  import { ROBOTS_INDEX, heartBreadcrumbJsonLd, heartHowToJsonLd, heartMetaDescription, heartPageTitle, heartWebPageJsonLd, jsonLdScript, siteMetaDescription, socialImage } from "$lib/seo";
  import { langFromParam, stripsLabel as formatStrips, t } from "$lib/i18n";
  import { slugify } from "$lib/utils/slug";
  import { editorHref, heartPath, homeAnchorHref, href as routeHref } from "$lib/i18n/routes";
  import { lobeTemplateSymmetry } from "$lib/utils/symmetry";
  import { calculateDifficulty } from "$lib/utils/difficulty";
  import { normalizeHeartDesign, serializeHeartDesign } from "$lib/utils/heartDesign";
  import { decodeSharedDesign, encodeSharedDesign, sharedDesignUrl } from "$lib/utils/shareDesign";
  import { makeHeartAnchorId } from "$lib/utils/heartAnchors";
  import { openerOf } from "$lib/utils/focusTrap";
  import { formatHeartDate } from "$lib/utils/date";
  import type { HeartDesign, HeartInfo } from "$lib/types/heart";
  import { heartName } from "$lib/utils/heartName";
  import { heartImagePath } from "$lib/heartImage";
  import { pinterestPinUrl } from "$lib/pinterestPins";
  import { trackHeartShare, trackHeartEdit } from "$lib/analytics";

  let { data }: PageProps = $props();

  // Build-time metadata and precomputed design (gallery hearts only) - both available
  // at prerender time, so gallery pages render without a loading state.
  let meta = $derived(data.meta);

  // Hearts that only exist in the browser: the user's own (localStorage). Every
  // SVG under /hearts/ is a gallery heart, whose design comes with the page.
  // Design geometry is large (segments); keep it out of deeply reactive proxies.
  let clientDesign = $state.raw<HeartDesign | null>(null);
  let design = $derived(data.design ?? clientDesign);
  let isUserCreated = $state(false);
  let clientLoading = $state(true);
  let loading = $derived(!data.design && clientLoading);
  let error = $state<string | null>(null);
  // The id names no gallery heart and none of this browser's (nothing is
  // fetched for it). GitHub Pages already answered 404 (the page is its fallback); the
  // visitor gets a page that says so and leads on, not a box on the scene.
  let notFound = $state(false);
  let shareStatus = $state<"idle" | "copied" | "error">("idle");

  // The "Kopieret" / "Kunne ikke kopiere" note clears itself after two seconds.
  // The handle is kept so a second share does not race the first one's timer,
  // and so navigating away does not leave a timer writing to a dead component.
  const SHARE_STATUS_MS = 2000;
  let shareStatusTimer: ReturnType<typeof setTimeout> | null = null;

  function resetShareStatusSoon(status: "copied" | "error"): void {
    shareStatus = status;
    if (shareStatusTimer !== null) clearTimeout(shareStatusTimer);
    shareStatusTimer = setTimeout(() => {
      shareStatus = "idle";
      shareStatusTimer = null;
    }, SHARE_STATUS_MS);
  }

  $effect(() => () => {
    if (shareStatusTimer !== null) clearTimeout(shareStatusTimer);
  });

  // /hjerte/delt/#design=<payload>: a heart someone shared (see $lib/utils/shareDesign).
  // It is not in this browser's collection until the visitor saves it.
  let isShared = $derived(data.shared);
  let savedShared = $state(false);
  let saveError = $state<string | null>(null);
  // User hearts are shared as a self-contained link with the design in the fragment.
  let userShareUrl = $state<string | null>(null);
  let lang = $derived(langFromParam($page.params.lang));
  let heartId = $derived($page.params.id ?? '');

  onMount(async () => {
    // Gallery hearts arrived with the page data.
    if (data.design) return;

    const id = $page.params.id ?? '';

    if (data.shared) {
      const payload = new URLSearchParams(window.location.hash.slice(1)).get("design");
      const raw = payload ? await decodeSharedDesign(payload) : null;
      const shared = raw ? normalizeHeartDesign(raw) : null;
      if (shared) {
        // A link written by hand may carry no id; saved without one the heart would have no page.
        if (!shared.id) shared.id = newHeartId();
        clientDesign = shared;
        savedShared = getUserCollection().some((h) => h.id === shared.id);
      } else {
        error = t("sharedLinkInvalid", lang);
      }
      clientLoading = false;
      return;
    }

    // First check user collection
    const userDesign = getUserCollection().find((h) => h.id === id);
    if (userDesign) {
      clientDesign = userDesign;
      isUserCreated = true;
      nameAsked = takeNameAsk(id);
      clientLoading = false;
      return;
    }

    // Not in the gallery index or the user's collection: a mistyped or stale link.
    notFound = true;
    clientLoading = false;
  });

  // The name is the one in this page's language (`heartName`): it is the h1, the
  // title and meta tags, the share text, and what the tracing mode and the
  // download dialog put on the template.
  let info = $derived.by<HeartInfo | null>(() => {
    if (meta) {
      return {
        name: heartName(meta, lang),
        author: meta.author,
        authorUrl: meta.authorUrl,
        publisher: meta.publisher,
        publisherUrl: meta.publisherUrl,
        source: meta.source,
        date: meta.date,
        gridSize: meta.gridSize,
        difficulty: meta.difficulty,
      };
    }
    if (design) {
      return {
        name: heartName(design, lang),
        author: design.author || null,
        authorUrl: design.authorUrl ?? null,
        publisher: design.publisher ?? null,
        publisherUrl: design.publisherUrl ?? null,
        source: design.source ?? null,
        date: design.date ?? null,
        gridSize: design.gridSize,
        difficulty: calculateDifficulty(design).level,
      };
    }
    return null;
  });

  // Photo of the finished heart (gallery hearts only; resolved at build time).
  let photo = $derived(
    !isUserCreated && meta?.photo && info ? { ...meta.photo, alt: t("photoAlt", lang, { name: info.name }) } : null,
  );

  // The heart's weaving film (gallery hearts only; made offline, scripts/weave).
  let film = $derived(!isUserCreated && meta?.film ? { id: heartId, ...meta.film } : null);

  // A gallery heart's paragraph is written in both languages and resolved in +page.ts.
  // Anything else — a heart the visitor drew or one shared by link — shows whatever
  // description its maker typed, in whatever language that is.
  let description = $derived(data.description ?? (meta ? null : (design?.description ?? null)));

  // SEO
  let pageTitle = $derived(
    notFound
      ? `${t("heartNotFound", lang)} | ${SITE_NAME}`
      : heartPageTitle(heartId, info?.name ?? t("template", lang), lang),
  );
  let metaDescription = $derived.by(() => {
    if (!info) return siteMetaDescription(lang);
    // As many whole sentences of the panel's paragraph as fit in a search
    // result; the paragraph on the page keeps all of them.
    return heartMetaDescription(
      { name: info.name, x: info.gridSize.x, y: info.gridSize.y },
      description,
      lang,
    );
  });
  let canonicalDa = $derived(`${SITE_URL}${heartPath(heartId, "da")}`);
  let canonicalEn = $derived(`${SITE_URL}${heartPath(heartId, "en")}`);
  let canonicalUrl = $derived(lang === "en" ? canonicalEn : canonicalDa);
  // Gallery hearts get their own 1200x630 card, built by scripts/generate-heart-data.mjs.
  let ogImage = $derived(socialImage(lang, meta ? heartId : undefined));
  let ogImageAlt = $derived(meta ? t("heartSocialImageAlt", lang, { name: info?.name ?? "" }) : t("socialImageAlt", lang));
  // A gallery heart's page is indexed and gets structured data (a schema.org
  // HowTo whose first image is the square picture, $lib/heartImage, and the
  // WebPage naming that picture as its primary image); a heart that only lives
  // in a browser has neither.
  let isGalleryPage = $derived(meta !== null && !isShared && !notFound);
  // The visitor's own photo of this heart, if they have added one ("Jeg har lavet det her").
  let myPhotoSrc = $derived(isShared ? undefined : $myPhotos[heartId]);
  let jsonLd = $derived(
    isGalleryPage && meta && info
      ? jsonLdScript(
          heartHowToJsonLd({
            id: heartId,
            name: info.name,
            description: metaDescription,
            author: meta.author,
            authorUrl: meta.authorUrl,
            lang,
          }),
        ) +
        jsonLdScript(heartWebPageJsonLd({ id: heartId, name: info.name, lang })) +
        jsonLdScript(heartBreadcrumbJsonLd({ id: heartId, name: info.name, lang }))
      : "",
  );

  // Gallery hearts open by id; user-created hearts carry their design in the URL
  // fragment (never sent to the server, so no request-URI limits). A shared heart that
  // is not saved here yet is edited as a copy.
  let editHref = $derived.by(() => {
    if ((isUserCreated || isShared) && design) {
      const payload = encodeURIComponent(JSON.stringify(serializeHeartDesign(design)));
      const query = isUserCreated || savedShared ? "?edit=true&returnTo=detail" : "";
      return editorHref(lang, `${query}#design=${payload}`);
    }
    return editorHref(lang, `?from=${encodeURIComponent(heartId)}&returnTo=detail`);
  });

  // Build the share link for a user heart as soon as it is loaded, so the share button
  // can hand it to the clipboard synchronously within the click.
  $effect(() => {
    const current = design;
    if (!current || !isUserCreated) {
      userShareUrl = null;
      return;
    }
    let cancelled = false;
    encodeSharedDesign(serializeHeartDesign(current)).then((payload) => {
      if (!cancelled) userShareUrl = sharedDesignUrl(payload, lang);
    });
    return () => {
      cancelled = true;
    };
  });

  // The visitor's own heart is named, signed and described here (the editor has no form for it): what
  // they write goes straight into "Mine hjerter". A new name is the heart's one name in every language.
  // The heart came from the editor under a name nobody typed: its form opens with it ($lib/utils/defaultName).
  let nameAsked = $state(false);
  function keepDetails(details: { name: string; author: string; description: string }) {
    if (!design || !isUserCreated) return;
    const name = sanitizeHtml(details.name) || design.name;
    const next: HeartDesign = {
      ...design,
      name,
      names: name === design.name ? design.names : undefined,
      author: sanitizeHtml(details.author),
      description: sanitizeHtml(details.description) || undefined,
    };
    try {
      saveUserDesign(next);
      clientDesign = next;
      saveError = null;
    } catch {
      saveError = t("saveFailed", lang);
    }
  }

  function handleSaveShared() {
    if (!design) return;
    try {
      saveUserDesign(design);
      savedShared = true;
      saveError = null;
    } catch {
      saveError = t("saveFailed", lang);
    }
  }

  // "Tegn af fra skærmen": the full-screen tracing mode. Focus goes back to the
  // button that opened it, which still exists when the mode closes.
  let traceOpen = $state(false);
  let traceOpener: HTMLElement | null = null;

  function handleTrace(event?: MouseEvent) {
    if (!design) return;
    traceOpener = openerOf(event);
    traceOpen = true;
  }

  // preventScroll: the page under the mode is back where it was; focusing
  // must not scroll it again (it did on iPad when the opener was <main>).
  async function handleTraceClose() {
    traceOpen = false;
    await tick();
    traceOpener?.focus({ preventScroll: true });
  }

  // "Hent skabelon": the dialog for the printer PDF and the laser file, which
  // also makes the file and sends its analytics event. Focus goes back to the
  // button that opened it.
  let downloadOpen = $state(false);
  let downloadOpener: HTMLElement | null = null;

  function handleDownload(event?: MouseEvent) {
    if (!design) return;
    downloadOpener = openerOf(event);
    downloadOpen = true;
  }

  async function handleDownloadClose() {
    downloadOpen = false;
    await tick();
    downloadOpener?.focus({ preventScroll: true });
  }

  function handleEdit() {
    if (info) trackHeartEdit(heartId, info.name);
  }

  async function handleShare() {
    if (!browser || !info) return;

    // Gallery hearts and shared links share the page URL itself.
    const shareUrl = userShareUrl ?? window.location.href;
    const shareTitle = pageTitle;
    const shareText = t("shareText", lang, { name: info.name });

    // Try Web Share API first (works on mobile)
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        trackHeartShare(heartId, info.name, "native");
        return;
      } catch (err) {
        // User cancelled or share failed, fall through to clipboard
        if ((err as Error).name === "AbortError") return;
      }
    }

    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(shareUrl);
      trackHeartShare(heartId, info.name, "clipboard");
      resetShareStatusSoon("copied");
    } catch {
      resetShareStatusSoon("error");
    }
  }

  // One template for both lobes, and why: the halves mirror each other, or one
  // is the other turned (lobeTemplateSymmetry, which the PDF generator's
  // lobesShareTemplate shares, so preview and PDF agree). Gallery hearts have
  // their design at prerender; until a browser-only heart's design has loaded,
  // the build-time metadata's answer stands in.
  let templateSymmetry = $derived(
    design
      ? lobeTemplateSymmetry(design.fingers, design.gridSize)
      : (meta?.symmetry.sharedTemplate ?? true)
        ? "mirror"
        : null,
  );

  // "af Thomas · 3 × 3 striber" — the panel's one-line credit (DESIGN.md §4).
  let stripsLabel = $derived(info ? formatStrips(info.gridSize, lang) : "");

  function normalizeSource(source: string): string {
    return source
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/+$/, '');
  }

  // Publisher, date and source are only set on a few gallery hearts; they go on a
  // small second line rather than in the credit above.
  let extraMeta = $derived.by(() => {
    if (!info) return [] as { label: string; value: string; url: string | null }[];
    const rows: { label: string; value: string; url: string | null }[] = [];
    if (info.publisher) rows.push({ label: t("publisher", lang), value: info.publisher, url: info.publisherUrl });
    if (info.date) rows.push({ label: t("date", lang), value: formatHeartDate(info.date, lang), url: null });
    if (info.source && normalizeSource(info.source) !== normalizeSource(SITE_DOMAIN)) {
      rows.push(sourceRow(info.source));
    }
    return rows;
  });

  // A source that is a URL becomes a link. It reads as the address without the
  // scheme or fragment, and a "#page=N" fragment (a PDF booklet, e.g. Torben
  // Mogensen's) is spelled out as "side N" so the reader knows where to look.
  function sourceRow(source: string): { label: string; value: string; url: string | null } {
    const label = t("source", lang);
    if (!/^https?:\/\//i.test(source)) return { label, value: source, url: null };
    let value = source.replace(/^https?:\/\//i, "").replace(/#.*$/, "").replace(/\/+$/, "");
    const page = /#page=(\d+)/i.exec(source)?.[1];
    if (page) value += `, ${t("sourcePage", lang, { n: page })}`;
    return { label, value, url: source };
  }
</script>

<svelte:head>
  <title>{pageTitle}</title>
  {#if notFound}
    <meta name="robots" content="noindex" />
  {:else if isGalleryPage}
    <meta name="robots" content={ROBOTS_INDEX} />
  {/if}
  <meta name="description" content={metaDescription} />
  <link rel="canonical" href={canonicalUrl} />
  <link rel="alternate" hreflang="da" href={canonicalDa} />
  <link rel="alternate" hreflang="en" href={canonicalEn} />
  <link rel="alternate" hreflang="x-default" href={canonicalDa} />
  {#if isGalleryPage && templatePdfPath(heartId)}
    <!-- The template as a file with an address of its own, for search engines and AI assistants. -->
    <link rel="alternate" type="application/pdf" href="{SITE_URL}{templatePdfPath(heartId)}" title="PDF, A4, 80 mm" />
  {/if}
  <meta property="og:type" content="article" />
  <meta property="og:url" content={canonicalUrl} />
  <meta property="og:title" content={pageTitle} />
  <meta property="og:description" content={metaDescription} />
  <meta property="og:image" content={ogImage} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:alt" content={ogImageAlt} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={pageTitle} />
  <meta name="twitter:description" content={metaDescription} />
  <meta name="twitter:image" content={ogImage} />
  <meta name="twitter:image:alt" content={ogImageAlt} />
  {#if isShared}
    <meta name="robots" content="noindex" />
  {/if}
  {#if jsonLd}
    {@html jsonLd}
  {/if}
</svelte:head>

<div class="detail-page">
  <PageHeader {lang} active="templates" />

  {#if notFound}
  <StatusPage
    status={404}
    title={t("heartNotFound", lang)}
    text={t("heartNotFoundHint", lang)}
    links={[
      { href: routeHref("home", lang), label: t("heartNotFoundGallery", lang) },
      { href: editorHref(lang), label: t("heartNotFoundEditor", lang) },
    ]}
  />
  {:else}
  <main id="main-content" tabindex="-1">
  <Scene>
    <!-- The firs the heart hangs on, drawn over the landscape and anchored to the
         bottom-left corner. Hidden below 1100, where the columns stack.

         The overlay is bottom-anchored, so shortening the scene pulls the tips
         up with it: the big fir keeps its base (user y 710, on the snow line)
         and starts 115 lower than it used to, which puts its tip back just
         under the top of the heart's ribbon. -->

    <svg
      class="scene-trees"
      viewBox="0 0 1440 820"
      preserveAspectRatio="xMinYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      <Fir x={560} tipY={330} height={330} fill={FIR_FILLS[1]} symbol="pine-b" mirrored widthFactor={0.9} />
      <Fir x={420} tipY={225} height={485} fill={FIR_FILLS[0]} symbol="pine-c" widthFactor={0.95} />
      <Fir x={262} tipY={380} height={300} fill={FIR_FILLS[2]} symbol="pine-a" widthFactor={0.9} />
    </svg>

    <div class="detail-main">
      {#if error}
        <div class="detail-message">
          <p class="message-card is-error" role="alert">{error}</p>
        </div>
      {:else if info}
        <div class="stage-col">
          <!-- A phone shows the name and who drew it before the picture, in a
               box of their own; the panel's own heading, further down, is then
               for screen readers only, and its credit line is left out. -->
          <div class="phone-title">
            <p class="phone-name" aria-hidden="true">{info.name}</p>
            <p class="phone-credit">
              {#if info.author}
                {t('by', lang)}
                {#if info.authorUrl}
                  <a href={info.authorUrl} target="_blank" rel="noopener noreferrer">{info.author}</a>
                {:else}
                  {info.author}
                {/if}
                &middot;
              {/if}
              {stripsLabel}
            </p>
          </div>
          <HeartStage
            {design}
            {photo}
            {film}
            {lang}
            idPrefix={heartId}
            image={isGalleryPage && info ? { src: heartImagePath(heartId), alt: t("heartImageAlt", lang, { name: info.name }) } : null}
            ownPhotoId={design && info && !isShared ? heartId : null}
            heartName={info?.name ?? ""}
            myPhoto={myPhotoSrc ? { src: myPhotoSrc, alt: t("myPhotoAlt", lang, { name: info?.name ?? "" }) } : null}
          />
        </div>

        <!-- The buttons belong to the panel, not to the picture: they sit
             under it and flush with its left edge, and when the columns stack
             below 1100 they follow it down. -->
        <div class="panel-col">
          <!-- The phone's "Tegn af" and sharing, between the thumbnails and the
               text (HeartActions' `part`). -->
          <HeartActions
            {lang}
            hasDesign={design !== null}
            {editHref}
            {isShared}
            {savedShared}
            errorNote={saveError}
            galleryHref={design ? homeAnchorHref(makeHeartAnchorId(design.id), lang) : ''}
            {shareStatus}
            pinHref={isGalleryPage ? pinterestPinUrl(heartId) : null}
            pdfHref={isGalleryPage ? templatePdfPath(heartId) : null}
            onDownload={handleDownload}
            onEdit={handleEdit}
            onShare={handleShare}
            onSaveShared={handleSaveShared}
            onTrace={handleTrace}
            part="top"
          />
          <!-- For the visitor who has the template and not yet the craft: under
               the row with "Tegn af", which on a phone is the row above and on
               wider screens the one below the panel (`order`). -->
          <a class="guide-link" href={routeHref('howTo', lang)}>{t('heartGuideLink', lang)} →</a>

          <HeartPanel
            {lang}
            {info}
            {stripsLabel}
            {description}
            {extraMeta}
            {templateSymmetry}
            {isShared}
            onDetails={isUserCreated ? keepDetails : undefined}
            askDetails={nameAsked}
          />

          <div class="actions-slot">
            <HeartActions
              {lang}
              hasDesign={design !== null}
              {editHref}
              {isShared}
              {savedShared}
              errorNote={saveError}
              galleryHref={design ? homeAnchorHref(makeHeartAnchorId(design.id), lang) : ''}
              {shareStatus}
              pinHref={isGalleryPage ? pinterestPinUrl(heartId) : null}
              pdfHref={isGalleryPage ? templatePdfPath(heartId) : null}
              onDownload={handleDownload}
              onEdit={handleEdit}
              onShare={handleShare}
              onSaveShared={handleSaveShared}
              onTrace={handleTrace}
            />
          </div>
        </div>
      {:else if loading}
        <div class="detail-message">
          <p class="message-card">{t('loadingTemplate', lang)}</p>
        </div>
      {/if}
    </div>
  </Scene>

  {#if data.categoryId && data.related.length > 0}
    <RelatedHearts
      hearts={data.related}
      categoryId={data.categoryId}
      categoryCount={data.categoryCount}
      {lang}
    />
  {/if}
  </main>
  {/if}

  {#if design && info}
    <TraceMode
      {design}
      {heartId}
      heartName={info.name}
      {lang}
      open={traceOpen}
      onClose={handleTraceClose}
    />
    <DownloadDialog
      designs={[design]}
      {heartId}
      heartName={info.name}
      fileStem={isShared || isUserCreated ? slugify(info.name) || undefined : undefined}
      {lang}
      open={downloadOpen}
      onClose={handleDownloadClose}
    />
  {/if}
</div>

<style>
  .detail-page {
    display: flex;
    flex-direction: column;
  }

  /* The sky panel and the landscape along its bottom come from <Scene>; the firs
     the heart hangs on are drawn over them here. */
  .scene-trees {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    height: 820px;
    display: block;
    pointer-events: none;
  }

  .detail-main {
    position: relative;
    max-width: 1280px;
    width: 100%;
    margin: 0 auto;
    /* The sky above the heart's ribbon and the panel is this padding: both
       columns start their content on the grid's top edge. */
    padding: 40px 40px 40px;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 600px minmax(0, 1fr);
    gap: 56px;
    align-items: start;
  }

  /* Loading and error states still sit on the scene, so the text gets the panel's
     translucent backing to stay readable over the drawing. */
  .detail-message {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 420px;
  }

  .message-card {
    margin: 0;
    padding: 20px 28px;
    border-radius: 16px;
    background: rgb(255 255 255 / 0.7);
    color: var(--muted);
    font-size: 16px;
    text-align: center;
  }

  .message-card.is-error {
    color: var(--red);
  }

  .phone-title {
    display: none;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 14px 18px;
    border-radius: 16px;
    background: var(--white);
    text-align: center;
  }

  .phone-name {
    margin: 0;
    font-size: 28px;
    font-weight: 600;
    line-height: 1.15;
    color: var(--deep);
  }

  .phone-credit {
    margin: 0;
    font-size: 15px;
    color: var(--muted);
  }

  .phone-credit a {
    color: var(--green);
    font-weight: 600;
  }

  .stage-col {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  /* Panel and buttons share one column, so the row of buttons starts on the
     panel's left edge rather than on its padded text. The column stretches to
     the row's height and the buttons are pushed to its foot, which lands them
     on the same baseline as the thumbnails' captions in the other column: the
     panel's own height varies with the heart's paragraph, so any fixed gap
     would leave the two columns ending at different heights. */
  .panel-col {
    align-self: stretch;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .actions-slot {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* On the landscape, like the thumbnails' captions: a translucent white pill
     keeps it readable where a fir comes through. */
  .guide-link {
    order: 1;
    margin-top: -8px;
    align-self: flex-start;
    padding: 4px 12px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.8);
    color: var(--green);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
  }

  .guide-link:hover {
    color: var(--red);
  }

  /* Stacked below 1100: the big fir has no room next to the text. */
  @media (max-width: 1099px) {
    .detail-main {
      grid-template-columns: minmax(0, 1fr);
      gap: 32px;
    }

    .scene-trees {
      display: none;
    }
  }

  @media (max-width: 899px) {
    .detail-main {
      padding: 40px 24px 32px;
    }
  }

  @media (max-width: 599px) {
    .detail-main {
      padding: 14px 16px 28px;
    }

    .phone-title {
      display: flex;
    }

    /* A phone has it on the plain sky: no pill, centred under the row. */
    /* Three pixels of padding above and below, taken back from the margins: a finger's height where it stood. */
    .guide-link {
      order: 0;
      align-self: center;
      margin-top: -9px;
      margin-bottom: -3px;
      padding: 3px 0;
      background: none;
    }

    .stage-col {
      gap: 14px;
    }
  }
</style>

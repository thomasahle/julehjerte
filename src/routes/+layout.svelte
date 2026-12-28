<script lang="ts">
	import "../app.css";
	import { onMount, tick } from "svelte";
	import { browser, dev } from "$app/environment";
	import { afterNavigate } from "$app/navigation";
	import { page } from "$app/stores";
	import { SITE_NAME, SITE_KEYWORDS, SITE_URL, GA_MEASUREMENT_ID, PLAUSIBLE_SCRIPT_URL } from "$lib/config";
	import { FRONT_PAGE_SOCIAL_IMAGE, ROBOTS_INDEX, pageDescription, pageTitle, socialImage } from "$lib/seo";
	import { langFromPathname, t } from "$lib/i18n";
	import { alternatePaths, routeKeyFromPathname, subPageFromPathname } from "$lib/i18n/routes";
	import PageFooter from "$lib/components/PageFooter.svelte";
	import SavedToast from "$lib/components/SavedToast.svelte";
	import { markAppStarted } from "$lib/hydration";
	import { isPageViewNavigation, OWN_HEART, trackPageView } from "$lib/analytics";
	import {
		CUSTOM_PAIR_CLASS,
		PAPER_KIND_CLASSES,
		getColors,
		getCustomColors,
		paperKind,
		subscribeColors,
		subscribeCustomColors,
		type HeartColors
	} from "$lib/stores/colors";
	import { colorModeHeadScript } from "$lib/stores/colorMode";

	let { children } = $props();
	let lang = $derived(langFromPathname($page.url.pathname));
	let ogLocale = $derived(lang === "en" ? "en_GB" : "da_DK");

	// Absolute URLs are built from SITE_URL + the request path, never from `base`: in prerendered
	// output `base` is a *relative* path ('.', '..'), which produced "https://juleflet.dk../".
	// Paths always carry a trailing slash, matching `trailingSlash = 'always'`.
	let pathname = $derived($page.url.pathname.endsWith("/") ? $page.url.pathname : `${$page.url.pathname}/`);
	let pageUrl = $derived(`${SITE_URL}${pathname}`);
	// The same page in the other language. Goes through the shared route table
	// because /saadan-goer-du/ and /om/ do not mirror by prefixing /en.
	let alternates = $derived(alternatePaths(pathname));
	let alternateDaUrl = $derived(`${SITE_URL}${alternates.da}`);
	let alternateEnUrl = $derived(`${SITE_URL}${alternates.en}`);

	// The description is emitted here for every route except the heart detail
	// pages (which write their own, per heart). The guide and about pages have
	// their own description keys, so page components never need a second
	// <meta name="description"> — two of them would be an SEO smell.
	// An address under the design page or Tegn (making a figure or a text, the Escher tab) has its own.
	let subPage = $derived(subPageFromPathname(pathname));
	let routeKey = $derived(routeKeyFromPathname(pathname));
	let metaDescription = $derived(pageDescription(subPage?.key ?? routeKey, lang, subPage?.under));

	let ogTitle = $derived(pageTitle(subPage?.key ?? routeKey, lang, subPage?.under));
	// The front page shows gallery hearts (one card for both languages); the
	// other pages keep the text card over the landscape.
	let isHome = $derived(routeKey === "home");
	let ogImage = $derived(isHome ? FRONT_PAGE_SOCIAL_IMAGE : socialImage(lang));
	let ogImageAlt = $derived(t(isHome ? "gallerySocialImageAlt" : "socialImageAlt", lang));

	// Heart detail pages (/hjerte/[id]) emit their own description, canonical, hreflang, og and twitter tags.
	let isDetailRoute = $derived($page.route.id?.includes("/hjerte/") ?? false);
	// An error page (+error.svelte, e.g. a 404) is not a page of the site: no
	// canonical or language alternates pointing at the dead URL, and it writes
	// its own noindex.
	let isErrorPage = $derived($page.error != null);
	let isIndexable = $derived(!isDetailRoute && !isErrorPage);

	$effect(() => {
		if (!browser) return;
		document.documentElement.lang = lang;
	});

	// The front page's load function has to know whether it is hydrating the
	// prerendered HTML or building the page after a navigation; loads run before
	// the first render, so this is still false the first time round.
	onMount(() => markAppStarted());

	// Mirror the paper pair into --paper-left / --paper-right (src/app.css). The
	// hearts in the front page's HTML are prerendered and never re-render, so CSS
	// is how the header's swatches still reach their paper — see HangingHeart.
	onMount(() => {
		// The classes say which of the header's colour buttons the pair
		// belongs to (ColorControls); the head's inline script set both first.
		const apply = (colors: HeartColors) => {
			const root = document.documentElement;
			root.style.setProperty("--paper-left", colors.left);
			root.style.setProperty("--paper-right", colors.right);
			const kind = paperKind(colors);
			root.classList.toggle(PAPER_KIND_CLASSES.flipped, kind === "flipped");
			root.classList.toggle(PAPER_KIND_CLASSES.custom, kind === "custom");
		};
		apply(getColors());
		const applyCustom = (custom: HeartColors | null) => {
			const root = document.documentElement;
			if (custom) {
				root.style.setProperty("--custom-left", custom.left);
				root.style.setProperty("--custom-right", custom.right);
			}
			root.classList.toggle(CUSTOM_PAIR_CLASS, custom !== null);
		};
		applyCustom(getCustomColors());
		const offCustom = subscribeCustomColors(applyCustom);
		const offColors = subscribeColors(apply);
		return () => {
			offCustom();
			offColors();
		};
	});

	// Page views after the first. The GA4 stream's "page changes based on
	// browser history events" is switched off: ticking a heart rewrites
	// ?selected= through the router (goto with replaceState), and GA4 counted
	// every tick as a page view. So a client-side navigation sends its own
	// page_view, and only when the pathname changes (isPageViewNavigation); the
	// first load is the config call's automatic one. After a tick, so the new
	// page's <title> is in place.
	afterNavigate(async (navigation) => {
		const { from, to } = navigation;
		if (!from || !to || !isPageViewNavigation({ from, to })) return;
		await tick();
		trackPageView(to.url, document.title, from.url);
	});

	// Google Analytics is 170 KB over the wire and nothing on the page waits for
	// it, so it loads once the browser is idle after the load event instead of
	// competing with the page's own scripts. Events fired before then queue in
	// dataLayer (set up in <svelte:head>) and are sent when it arrives.
	onMount(() => {
		if (!GA_MEASUREMENT_ID || dev) return;
		const inject = () => {
			if (document.querySelector('script[data-gtag]')) return;
			const script = document.createElement('script');
			script.async = true;
			script.dataset.gtag = '';
			script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
			document.head.appendChild(script);
		};
		const whenIdle = () =>
			typeof window.requestIdleCallback === "function"
				? window.requestIdleCallback(inject, { timeout: 4000 })
				: window.setTimeout(inject, 1500);
		if (document.readyState === 'complete') whenIdle();
		else window.addEventListener('load', whenIdle, { once: true });
	});
</script>

<svelte:head>
	<!-- The paper pair and the colourful mode on <html>, before the body
	     paints, so a reload never shows the hearts, or the header's colour
	     buttons, in the default pair first ($lib/stores/colorMode). First in
	     the head: it must not wait for anything. -->
	{@html colorModeHeadScript()}

	<!-- Google tag (gtag.js). Only the queue is set up here; the script itself is
	     the page's largest download and is fetched after first paint (see the
	     effect above). Calls made before it arrives queue in dataLayer.
	     The site shows no cookie banner, so Consent Mode denies all storage up
	     front: GA4 then sets no cookies and sends cookieless pings with a
	     per-page-load client id (the former client_storage option was ignored
	     by GA4 and the tag set _ga cookies regardless). Besides the page view,
	     the config records the full referrer, its host, the landing page with
	     query string and any ?ref= tag; they are registered on the property as
	     event-scoped custom dimensions (full_referrer, referrer_host,
	     landing_page, ref_tag); config parameters ride along on every later
	     event of the page load. The config sends the first page view only:
	     the stream's history-based page views are off (each ?selected= rewrite
	     counted as one), and later page views come from afterNavigate above,
	     one per change of pathname. Automated browsers and browsers marked
	     with localStorage juleflet:internal = "1" send traffic_type =
	     "internal", which the property's internal-traffic filter excludes. -->
	{#if GA_MEASUREMENT_ID && !dev}
		{@html `<script>
			window.dataLayer = window.dataLayer || [];
			function gtag(){dataLayer.push(arguments);}
			gtag('consent', 'default', {
				analytics_storage: 'denied',
				ad_storage: 'denied',
				ad_user_data: 'denied',
				ad_personalization: 'denied'
			});
			gtag('js', new Date());
			// A heart of the visitors own, or one received by link: its page is titled with its name,
			// which is not sent (OWN_HEART and sentTitle in lib/analytics, which tells of later pages).
			var heart = location.pathname.split('/hjerte/')[1] || '';
			if (['user-', 'heart-1', 'delt'].some(function (own) { return heart.indexOf(own) === 0; })) {
				gtag('set', { page_title: '${OWN_HEART}' });
			}
			gtag('config', '${GA_MEASUREMENT_ID}', (function () {
				var ref = document.referrer || '';
				var host = '';
				if (ref) {
					// android-app:// and other odd schemes may not parse; keep the raw string.
					try { host = new URL(ref).hostname || ref; } catch (_e) { host = ref; }
				}
				var params = {
					full_referrer: ref || '(direct)',
					referrer_host: host || '(direct)',
					landing_page: location.pathname + location.search
				};
				var tag = new URLSearchParams(location.search).get('ref');
				if (tag) { params.ref_tag = tag; }
				// Our own traffic: browsers driven by automation (Playwright and the
				// like set navigator.webdriver) and browsers the owner has marked
				// with localStorage "juleflet:internal". GA4's internal-traffic data
				// filter drops events that carry traffic_type = "internal", so QA
				// runs and development visits stay out of the reports.
				var internal = navigator.webdriver === true;
				try { internal = internal || localStorage.getItem('juleflet:internal') === '1'; } catch (_e) {}
				if (internal) { params.traffic_type = 'internal'; }
				return params;
			})());
		</script>`}
	{/if}

	<!-- Plausible, Plausible's own snippet. Cookieless too, but its dashboard
	     shows these visits, where GA4's reports leave consent-denied pings out.
	     It is 6 KB, so it loads right away rather than after idle as GA does.
	     What it records besides page views (outbound links, file downloads, form
	     submissions) is set in Plausible's site settings and baked into the
	     script. It counts a page view on load and on each history step that
	     changes the pathname, the same rule as GA's page views here, and it skips
	     localhost and automated browsers by itself. Browsers marked with
	     localStorage juleflet:internal = "1" are dropped here, as GA's
	     internal-traffic filter drops them. -->
	{#if PLAUSIBLE_SCRIPT_URL && !dev}
		{@html `<script async src="${PLAUSIBLE_SCRIPT_URL}"></script>
		<script>
			window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
			window.plausible.init = window.plausible.init || function (options) { window.plausible.o = options || {}; };
			window.plausible.init({
				transformRequest: function (request) {
					try {
						return localStorage.getItem('juleflet:internal') === '1' ? null : request;
					} catch (_e) {
						return request;
					}
				}
			});
		</script>`}
	{/if}

	<!-- The .ico first: Bing takes a page's first icon and does not read SVG, so with the
	     SVG first its results showed a blank globe. Browsers that read SVG still choose it:
	     the .ico names its sizes, and the SVG fits any. -->
	<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any" />
	<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />
	<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
	<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
	<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
	<link rel="manifest" href="/manifest.json" />
	<meta name="theme-color" content="#c41e2a" />
	<link rel="apple-touch-icon" href="/icon-192.png" />

	<!-- Basic SEO -->
	{#if !isDetailRoute}
		<meta name="description" content={metaDescription} />
	{/if}
	{#if isIndexable}
		<link rel="canonical" href={pageUrl} />
		<link rel="alternate" hreflang="da" href={alternateDaUrl} />
		<link rel="alternate" hreflang="en" href={alternateEnUrl} />
		<link rel="alternate" hreflang="x-default" href={alternateDaUrl} />
	{/if}
	<meta name="keywords" content={SITE_KEYWORDS} />
	<meta name="author" content={SITE_NAME} />
	{#if isIndexable}
		<meta name="robots" content={ROBOTS_INDEX} />
	{/if}

	<!-- Open Graph / Facebook -->
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:locale" content={ogLocale} />
	{#if !isDetailRoute}
		<meta property="og:type" content="website" />
		<meta property="og:url" content={pageUrl} />
		<meta property="og:title" content={ogTitle} />
		<meta property="og:description" content={metaDescription} />
		<meta property="og:image" content={ogImage} />
		<meta property="og:image:width" content="1200" />
		<meta property="og:image:height" content="630" />
		<meta property="og:image:type" content="image/png" />
		<meta property="og:image:alt" content={ogImageAlt} />

		<!-- Twitter Card -->
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={ogTitle} />
		<meta name="twitter:description" content={metaDescription} />
		<meta name="twitter:image" content={ogImage} />
		<meta name="twitter:image:alt" content={ogImageAlt} />
	{/if}
</svelte:head>

<!-- No tooltip provider here: the only tooltips are the editor's and the paint
     page's, and each wraps itself in its own (PaperHeart, PaintPage), so one at
     the root only put bits-ui's tooltip code (~24 KB gzipped) on every page. -->
<div class="page-container">
	<!-- Not <main>: every route renders its own <header class="nav"> plus its own
	     <main id="main-content">, and a <header> nested inside <main> does not map
	     to the banner landmark. Paper colours are the header's on every page. -->
	<div class="page-content">
		{@render children()}
	</div>
	<PageFooter />
	<SavedToast {lang} />
</div>

<style>
	/* The body font, colour and background come from src/app.css. */
	.page-container {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	.page-content {
		flex: 1;
	}
</style>

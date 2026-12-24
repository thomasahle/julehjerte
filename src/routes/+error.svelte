<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { base } from '$app/paths';
  import { t, langFromPathname } from '$lib/i18n';
  import { href as routeHref } from '$lib/i18n/routes';
  import { SITE_NAME } from '$lib/config';
  import PageHeader from '$lib/components/PageHeader.svelte';
  import StatusPage from '$lib/components/StatusPage.svelte';

  let lang = $derived(langFromPathname($page.url.pathname, base));

  let status = $derived($page.status);
  let notFound = $derived(status === 404);
  let message = $derived(t(notFound ? 'errorNotFound' : 'errorGeneric', lang));
  // Nothing went wrong on a 404 — a URL was mistyped or a link went stale — and
  // this is also the page GitHub Pages serves for every user-heart and share
  // link, so "Ups! Noget gik galt" invited a bug report on a routine screen.
  let description = $derived(t(notFound ? 'errorNotFoundHint' : 'errorTitle', lang));

  // A page that is there but whose scripts are not (fetched before a deploy, run after it: SvelteKit
  // then shows this page in its place) is fetched again, once: the new page names the new scripts.
  // Googlebot runs a page's scripts long after fetching it, and read this page's noindex on real pages.
  const RELOADED = 'juleflet:error-reloaded';
  onMount(() => {
    if (notFound) return;
    try {
      const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(RELOADED, String(Date.now()));
    } catch {
      return;
    }
    location.reload();
  });
</script>

<svelte:head>
  <title>{message} | {SITE_NAME}</title>
  <!-- The layout leaves out canonical and hreflang here (see isErrorPage). Only a page that is not
       there says noindex: one that failed says nothing of whether its address should be listed. -->
  {#if notFound}<meta name="robots" content="noindex" />{/if}
</svelte:head>

<PageHeader {lang} />

<StatusPage
  {status}
  {lang}
  title={message}
  text={description}
  links={[{ href: routeHref('home', lang), label: t('errorBackHome', lang) }]}
/>

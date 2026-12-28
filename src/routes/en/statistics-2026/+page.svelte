<!--
  /en/statistics-2026/ — the English statistics page. Danish original: /statistik-2026/.
  See src/routes/saadan-goer-du/+page.svelte for why this sits outside
  [[lang=lang]].
-->
<script lang="ts">
	import StatisticsPage from '$lib/pages/StatisticsPage.svelte';

	let { data } = $props();
</script>

<StatisticsPage lang="en" markup={data.markup} designs={data.designs} />

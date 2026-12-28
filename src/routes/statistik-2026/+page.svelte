<!--
  /statistik-2026/ — the Danish statistics page. English mirror: /en/statistics-2026/.
  See src/routes/saadan-goer-du/+page.svelte for why this sits outside
  [[lang=lang]].
-->
<script lang="ts">
	import StatisticsPage from '$lib/pages/StatisticsPage.svelte';

	let { data } = $props();
</script>

<StatisticsPage lang="da" markup={data.markup} designs={data.designs} />

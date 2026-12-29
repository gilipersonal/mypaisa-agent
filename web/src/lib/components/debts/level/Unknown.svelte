<script lang="ts">
	// What is not on record, each a patch of the picture's own mist (MA-496).
	import type { Unknown } from './missing.ts';

	let { missing }: { missing: readonly Unknown[] } = $props();
</script>

<ul class="lvl-unknown">
	{#each missing as m (m.id)}
		<li>
			<span class="dl-lab">{m.label}</span>
			<b>Not on record</b>
			<span class="dl-lab">{m.say}</span>
		</li>
	{/each}
</ul>

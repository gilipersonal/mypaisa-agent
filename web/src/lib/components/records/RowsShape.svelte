<script lang="ts">
	// List rows while they are read (MA-390 1c, t2 and t9: a list shows its rows' shapes, never a blank): each row's lead
	// tile, its name and the line under it, and its figure with the one under it, at a row's own height. With a title it
	// is a whole card: the title in words (the code knows it), its quiet words as a shape. Hidden from a screen reader,
	// which hears the page's one "Reading" line.
	let {
		n,
		title,
		lead = true
	}: {
		n: number;
		/** The card's title: given, the rows sit in a card of their own under it. */
		title?: string | undefined;
		/** A record's two-letter tile at the left; off for a dated row's smaller tile. */
		lead?: boolean;
	} = $props();

	const NAME = ['w-1/2', 'w-3/5', 'w-2/5', 'w-1/2', 'w-[44%]'];
	const LINE = ['w-3/5', 'w-2/5', 'w-3/5', 'w-2/5', 'w-1/2'];
</script>

{#snippet rows()}
	{#each { length: n } as _, k (k)}
		<div class="sk-row" aria-hidden="true">
			<i class="mp-skel {lead ? 'sk-lead' : 'sk-tile'}"></i>
			<span class="sk-t">
				<i class="mp-skel skl skl-sub {NAME[k % NAME.length]}"></i>
				<i class="mp-skel skl skl-foot {LINE[k % LINE.length]}"></i>
			</span>
			<span class="sk-v">
				<i class="mp-skel skl skl-sub w-16"></i>
				<i class="mp-skel skl skl-foot w-10"></i>
			</span>
		</div>
	{/each}
{/snippet}

{#if title}
	<div class="l5-card" aria-hidden="true">
		<div class="l5-ch">
			<span class="mp-hl">{title}</span>
			<i class="mp-skel skl skl-foot w-24"></i>
		</div>
		{@render rows()}
	</div>
{:else}
	{@render rows()}
{/if}

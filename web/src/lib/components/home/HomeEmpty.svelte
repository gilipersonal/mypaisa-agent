<script lang="ts">
	// Home for a household with no records (MA-208, kept as it was by MA-477): the words and the ways to begin, from the
	// Overview, which is read only here. Nothing is created on the page: each way starts in the chat. An Overview that has
	// a record in it is not this page's: the first one has just landed, so the shapes stand until Home's own page is read.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import { overviewQuery } from '#lib/api/queries.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import WealthCardView from '#lib/components/wealth/WealthCardView.svelte';
	import type { DisplayCurrency } from '#lib/wealth/overview.ts';
	import Hero from './Hero.svelte';

	let {
		view,
		currency,
		reading,
		unread
	}: {
		view: string;
		currency: DisplayCurrency;
		/** What stands while it is read, and when it could not be: Home's own. */
		reading: Snippet;
		unread: Snippet<[again: () => void]>;
	} = $props();

	const source = useWealth();
	const shell = useShell();
	const overview = createQuery(() => ({
		...overviewQuery(source, view, currency),
		placeholderData: keepPreviousData
	}));

	function start(id: string) {
		if (id === 'statement') shell.attachFile();
		else shell.openChat();
	}
</script>

{#if overview.data?.empty}
	<div class="mp-reveal contents">
		<Hero hero={overview.data.hero} />
		{#each overview.data.rows as row, r (r)}
			<div class="mp-cols" class:one={row.layout === 'one'}>
				{#each row.columns as column, c (c)}
					<div class="mp-col">
						{#each column as card (card.id)}
							<WealthCardView {card} onStart={start} />
						{/each}
					</div>
				{/each}
			</div>
		{/each}
		<p class="mp-foot mp-ink2">{overview.data.foot}</p>
	</div>
{:else if overview.isError}
	{@render unread(() => void overview.refetch())}
{:else}
	{@render reading()}
{/if}

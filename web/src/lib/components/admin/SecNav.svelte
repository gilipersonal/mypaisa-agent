<script lang="ts">
	// The Admin center's pages, a segmented row under the head (1a): People, Spend and Alerts, each a page of its own.
	// The count on Alerts is words, never a dot ("1 waiting"); under 400 px of page it shortens to the number. An admin
	// who is not the owner has no People (MA-32's pick). The review switches in the address travel with the links.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Bell from '@lucide/svelte/icons/bell';
	import Coins from '@lucide/svelte/icons/coins';
	import Users from '@lucide/svelte/icons/users';
	import type { AdminPage } from '#lib/api/admin.ts';

	let { pages, on, count }: { pages: readonly AdminPage[]; on: AdminPage; count: string } = $props();

	const NAMES = { people: 'People', spend: 'Spend', alerts: 'Alerts' } as const;
	const HREF = { people: '/admin/people', spend: '/admin/spend', alerts: '/admin/alerts' } as const;
	const [num = '', ...rest] = $derived(count.split(' '));
	const keep = $derived(page.url.search);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- each href is resolved, with the review switches kept -->
<nav class="mp-seg ad-secnav" aria-label="Admin center pages">
	{#each pages as p (p)}
		<a
			class="mp-seg-i"
			class:on={p === on}
			aria-current={p === on ? 'page' : undefined}
			href={`${resolve(HREF[p])}${keep}`}
		>
			{#if p === 'people'}<Users class="lc" aria-hidden="true" />{:else if p === 'spend'}<Coins
					class="lc"
					aria-hidden="true"
				/>{:else}<Bell class="lc" aria-hidden="true" />{/if}{NAMES[p]}
			{#if p === 'alerts' && count}<span class="ad-navn">{num}<span class="nw">{` ${rest.join(' ')}`}</span></span>{/if}
		</a>
	{/each}
</nav>
<!-- eslint-enable svelte/no-navigation-without-resolve -->

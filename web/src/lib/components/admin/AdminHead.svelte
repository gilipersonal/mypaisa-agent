<script lang="ts">
	// The Admin center's head (1a): its title, Prod and the day the figures are read on, the appearance and Hide
	// amounts, then the page row. The head and the row are there while a page loads and when it cannot be read. MA-35:
	// while the household is paused, its banner sits under the head, as on every page.
	import type { AdminAccess, AdminPage } from '#lib/api/admin.ts';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import HeadControls from './HeadControls.svelte';
	import SecNav from './SecNav.svelte';

	let { access, on, sub }: { access: AdminAccess; on: AdminPage; sub?: string | undefined } = $props();

	const line = $derived(
		sub ??
			(on === 'people'
				? `${access.day} · owner only · illustrative figures`
				: access.role === 'owner'
					? `${access.day} · illustrative figures`
					: `${access.day} · ${access.name}, an admin · illustrative`)
	);
</script>

<header class="mp-pagehead ad-head">
	<div class="ad-ttl">
		<h1 id="page-title" class="mp-large">Admin center</h1>
		<p class="ad-hsub"><span class="ad-env">Prod</span><span class="mp-foot mp-ink2">{line}</span></p>
	</div>
	<HeadControls />
</header>
<PauseBanner />
<SecNav pages={access.pages} {on} count={access.alertCount} />

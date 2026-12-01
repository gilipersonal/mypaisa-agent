<script lang="ts">
	// Where you're signed in (MA-172; Members and invites 1a, Browser · You): every device and browser, this one marked,
	// each with Sign out, then Sign out everywhere; with only this browser, Sign out of this browser. No extra check: it
	// only takes access away (§4.5). When a row goes, the focus goes to the card's heading.
	import Laptop from '@lucide/svelte/icons/laptop';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Tablet from '@lucide/svelte/icons/tablet';
	import TabletSmartphone from '@lucide/svelte/icons/tablet-smartphone';
	import { tick } from 'svelte';
	import { signOutAll, type Place, type PlaceKind, type You } from '#lib/stub/you.ts';

	let { you, onSignOut, onSignOutAll }: { you: You; onSignOut: (place: Place) => void; onSignOutAll: () => void } =
		$props();

	const ICONS: Record<PlaceKind, typeof Laptop> = {
		laptop: Laptop,
		phone: Smartphone,
		tablet: Tablet,
		fold: TabletSmartphone
	};

	let heading: HTMLHeadingElement | undefined = $state();
	const all = $derived(signOutAll(you));

	async function signOut(place: Place) {
		onSignOut(place);
		await tick();
		heading?.focus();
	}
</script>

<section class="mp-card cpad" aria-labelledby="you-places">
	<h2 bind:this={heading} id="you-places" class="mp-hl yh" tabindex="-1">Where you’re signed in</h2>
	<div class="yrows">
		{#each you.places as place (place.id)}
			{@const Icon = ICONS[place.kind]}
			<div class="yrow">
				<span class="mp-icontile mp-neutral"><Icon class="lc lc-s" aria-hidden="true" /></span>
				<div class="yrtx">
					<span class="mp-sub mp-w6">{place.name}</span>
					<span class="mp-foot mp-ink2">{place.line}</span>
				</div>
				{#if place.here}
					<span class="mp-chip chip-s mp-add">This one</span>
				{:else}
					<button
						type="button"
						class="mp-btn mp-btn-tinted mp-btn-small"
						aria-label="Sign out {place.name}"
						onclick={() => void signOut(place)}
					>
						Sign out
					</button>
				{/if}
			</div>
		{/each}
	</div>
	<div class="yacts">
		<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={onSignOutAll}>
			<LogOut class="lc lc-s" aria-hidden="true" />{all.label}
		</button>
		{#if all.line}<span class="mp-foot mp-ink2 ygrow">{all.line}</span>{/if}
	</div>
</section>

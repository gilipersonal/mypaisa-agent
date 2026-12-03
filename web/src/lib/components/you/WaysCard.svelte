<script lang="ts">
	// Ways to sign in (MA-77; Members and invites 1a, Browser · You and its states): Apple, Google and a passkey, each
	// linked or not. Adding one is the new way's own window and nothing else (no second check, the owner, 29 Oct 2026), then an
	// audit row; the last way in has no Remove. A refusal sits under the heading and says nothing changed. While one way
	// is being added the other Adds stay in their place and in the tab order but do nothing (aria-disabled), so the focus
	// stays put; Remove stays live, as the board draws it.
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Info from '@lucide/svelte/icons/info';
	import type { Way } from '#lib/auth/session.ts';
	import {
		WAY_TITLES,
		addLabel,
		canRemove,
		waitingLine,
		wayLine,
		waysHint,
		type Refusal,
		type You
	} from '#lib/stub/you.ts';
	import ProviderMark from './ProviderMark.svelte';

	let {
		you,
		adding,
		refusal,
		done = $bindable(),
		onAdd,
		onRemove
	}: {
		you: You;
		/** The way whose window is open. */
		adding: Way | undefined;
		refusal: Refusal | undefined;
		/** What was just added or removed, said under the ways. */
		done: string | undefined;
		onAdd: (way: Way) => void;
		onRemove: (way: Way) => void;
	} = $props();

	let doneLine: HTMLParagraphElement | undefined = $state();

	// What was just done takes the focus, as the button that did it has gone (an Add becomes the New chip).
	$effect(() => {
		if (done) doneLine?.focus();
	});
</script>

<section class="mp-card cpad" aria-labelledby="you-ways">
	<h2 id="you-ways" class="mp-hl yh">Ways to sign in</h2>
	{#if refusal}
		<div class="yban {refusal.kind}" role="alert">
			{#if refusal.kind === 'err'}
				<CircleX class="lc" aria-hidden="true" />
			{:else}
				<CircleAlert class="lc" aria-hidden="true" />
			{/if}
			<span><b>{refusal.bold}</b>{refusal.rest}</span>
		</div>
	{/if}
	<div class="yrows">
		{#each you.ways as row (row.way)}
			<div class="yrow">
				<span class="mp-icontile mp-neutral ymark"><ProviderMark way={row.way} /></span>
				<div class="yrtx">
					<span class="mp-sub mp-w6">{WAY_TITLES[row.way]}</span>
					<span class="mp-foot mp-ink2">{adding === row.way ? waitingLine(you, row.way) : wayLine(you, row)}</span>
				</div>
				{#if row.added && row.fresh}
					<span class="mp-chip chip-s mp-add">New</span>
				{:else if row.added && canRemove(you, row)}
					<button
						type="button"
						class="mp-btn mp-btn-plain mp-btn-small"
						aria-label="Remove {WAY_TITLES[row.way]}…"
						aria-haspopup="dialog"
						onclick={() => {
							onRemove(row.way);
						}}
					>
						Remove…
					</button>
				{:else if !row.added}
					<button
						type="button"
						class="mp-btn mp-btn-small"
						class:mp-btn-primary={row.lead}
						class:mp-btn-tinted={!row.lead}
						aria-busy={adding === row.way ? true : undefined}
						aria-disabled={adding && adding !== row.way ? true : undefined}
						onclick={() => {
							if (!adding) onAdd(row.way);
						}}
					>
						{adding === row.way ? 'Adding…' : addLabel(row.way)}
					</button>
				{/if}
			</div>
		{/each}
	</div>
	{#if done}
		<p bind:this={doneLine} class="yok" tabindex="-1">
			<CircleCheck class="lc" aria-hidden="true" /><span>{done}</span>
		</p>
	{:else}
		<p class="yhint"><Info class="lc" aria-hidden="true" /><span>{waysHint(you)}</span></p>
	{/if}
	<p class="sr-only" role="status">{adding ? `Adding ${WAY_TITLES[adding]}…` : ''}</p>
</section>

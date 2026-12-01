<script lang="ts">
	// A correction saved offline, in the row it came from (MA-201; board Web v4 · Correct in place, f1, offline): it is
	// kept in this browser and sent once when the connection is back; Don't send takes it back. If the record moved
	// while it waited, the service refused it: the row says so with the reason and the figure it has now, and nothing
	// was saved.
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Clock from '@lucide/svelte/icons/clock';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { useCorrections } from './queue.svelte.ts';

	/** The figure, as the page names it to the queue: "record:home:value", "budget:plan:Eating out". */
	let { key }: { key: string } = $props();

	const privacy = usePrivacy();
	const corrections = useCorrections();
	const mask = (t: string) => maskAmounts(t, privacy.on);
	const pending = $derived(corrections.waiting(key));
	const settled = $derived(corrections.result(key));
</script>

{#if pending}
	<div class="cx-pend" role="status" data-testid={TestIDs.correctWaiting}>
		<span class="mp-chip chip-s mp-pause"><Clock class="lc" aria-hidden="true" />Waiting to send</span>
		<p class="mp-foot pp">
			You’re offline. {mask(pending.words)} is kept in this browser and sent once, when you’re back. If {pending.what} has
			changed by then, it is refused and nothing is saved. Nothing moves until MyPaisa takes it.
		</p>
		<button
			type="button"
			class="mp-btn mp-btn-plain mp-btn-small"
			onclick={() => {
				corrections.drop(pending.id);
			}}
		>
			Don’t send
		</button>
	</div>
{:else if settled && 'refused' in settled}
	<div class="cx-pend" role="alert" data-testid={TestIDs.correctWaiting}>
		<span class="mp-chip chip-s mp-alertchip"><CircleX class="lc" aria-hidden="true" />Not sent</span>
		<p class="mp-foot pp">Not saved: {mask(settled.refused)}</p>
		<button
			type="button"
			class="mp-btn mp-btn-plain mp-btn-small"
			onclick={() => {
				corrections.forget(key);
			}}
		>
			OK
		</button>
	</div>
{/if}

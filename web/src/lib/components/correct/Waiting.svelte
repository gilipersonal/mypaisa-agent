<script lang="ts">
	// A correction saved offline, in the row it came from (MA-201; board Web v4 · Correct in place, f1, offline): it is
	// kept in this browser and sent once when the connection is back; Don't send takes it back. If the record moved
	// while it waited, the service refused it: the row says so with the reason and the figure it has now, and nothing
	// was saved. One the api took keeps its saved line here, written from the answer (MA-459); one it did not answer
	// still waits, and says so. Only an admin corrects, so only an admin sees it, where the pencil is; a member who is
	// not an admin never sees a waiting line or Don't send (S1).
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Clock from '@lucide/svelte/icons/clock';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { useAdminFlag } from '#lib/components/shell/role.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PendingCorrection } from '#lib/wealth/correct-outbox.ts';
	import { hiddenWords } from '#lib/wealth/edit.ts';
	import { useCorrections } from './queue.svelte.ts';
	import SavedLine from './SavedLine.svelte';

	/** The figure, as the page names it to the queue: "record:home:value", "budget:plan:Eating out". */
	let { key }: { key: string } = $props();

	const privacy = usePrivacy();
	const corrections = useCorrections();
	const admin = useAdminFlag();
	const mask = (t: string) => maskAmounts(t, privacy.on);
	const wordsOf = (p: PendingCorrection) =>
		privacy.on ? hiddenWords(p.words, p.send.to === 'record' ? p.send.correction.field : undefined) : p.words;
	const pending = $derived(admin ? corrections.waiting(key) : undefined);
	const settled = $derived(admin ? corrections.result(key) : undefined);
</script>

{#if pending}
	<div class="cx-pend" role="status" data-testid={TestIDs.correctWaiting}>
		<span class="mp-chip chip-s mp-pause"><Clock class="lc" aria-hidden="true" />Waiting to send</span>
		<p class="mp-foot pp">
			{#if corrections.unanswered(pending.id)}
				MyPaisa did not answer. {wordsOf(pending)} is kept in this browser and sent again when you next open MyPaisa or your
				connection comes back. It is never saved twice.
			{:else}
				You’re offline. {wordsOf(pending)} is kept in this browser and sent once, when you’re back.
			{/if}
			If {pending.what} has changed by then, it is refused and nothing is saved. Nothing moves until MyPaisa takes it.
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
{:else if settled && 'sent' in settled && settled.line}
	<SavedLine saved={settled.line} head={corrections.head(key)} />
{/if}

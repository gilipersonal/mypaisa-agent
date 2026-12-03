<script lang="ts">
	// The /web reply (MA-80 a1, board Browser · The /web reply a1): the web app's address, that the member is on it now,
	// and a foot row, the saved Confirm card's, that copies it. Copying is the web app's answer (the owner, 1 Dec 2026); in
	// the app the same row opens it in Safari.
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import type { AddressCard } from '#lib/cards/kinds.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/flows.css';

	let { card }: { card: AddressCard } = $props();
	const body = $derived(card.body);
	/** What the row says after a tap: copied, or that the browser would not let it copy. */
	let said = $state<'copied' | 'failed' | undefined>();
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		clearTimeout(timer);
		try {
			await navigator.clipboard.writeText(`https://${body.address}`);
			said = 'copied';
		} catch {
			said = 'failed';
		}
		timer = setTimeout(() => (said = undefined), 4000);
	}

	$effect(() => () => {
		clearTimeout(timer);
	});
</script>

<div class="cc">
	<div class="cc-h">
		<span class="mp-over mp-ink2">{body.over}</span>
		<span class="mp-hl">{body.address}</span>
	</div>
	<div class="cc-b cc-addr">
		<span class="mp-sub">{body.text}</span>
		<span class="mp-foot mp-ink2">{body.note}</span>
	</div>
	<button type="button" class="gf-link" data-testid={TestIDs.chatCopyAddress} onclick={() => void copy()}>
		<span aria-live="polite">
			{said === 'copied' ? 'Copied' : said === 'failed' ? 'Could not copy: select the address above' : body.copy}
		</span>
		{#if said === 'copied'}<Check class="lc" aria-hidden="true" />{:else}<Copy class="lc" aria-hidden="true" />{/if}
	</button>
</div>

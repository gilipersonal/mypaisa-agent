<script lang="ts">
	// A refetch that failed (MA-390 1c, t3): a calm banner at the top of the page, and the last figures stay. It is only
	// for a query that already has figures; a page whose first read failed says so in its own card. Try again refetches
	// what failed; the banner goes when every one of them has read again.
	import { useQueryClient, type Query } from '@tanstack/svelte-query';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import { onDestroy } from 'svelte';

	const queries = useQueryClient();
	const failed = (q: Query) => q.state.status === 'error' && q.state.data !== undefined;

	let since: number | undefined = $state();
	const read = () => {
		const stale = queries.getQueryCache().findAll({ predicate: failed });
		since = stale.length ? Math.min(...stale.map((q) => q.state.dataUpdatedAt)) : undefined;
	};
	read();
	const stop = queries.getQueryCache().subscribe(() => {
		queueMicrotask(read);
	});
	onDestroy(stop);

	const at = $derived(
		since === undefined ? '' : new Date(since).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
	);
	let trying = $state(false);
	async function again() {
		trying = true;
		try {
			await queries.refetchQueries({ predicate: failed });
		} finally {
			trying = false;
		}
	}
</script>

{#if since !== undefined}
	<div class="mp-pagepad rb-pad">
		<div class="rb mp-fade" role="status">
			<CloudOff class="lc" aria-hidden="true" />
			<div class="rb-t">
				<span class="mp-sub mp-w6">Couldn’t refresh</span>
				<span class="mp-foot mp-ink2">The figures shown are from {at}. Nothing is lost.</span>
			</div>
			<button type="button" class="mp-btn mp-btn-small mp-btn-tinted min-h-11" onclick={() => void again()}>
				{trying ? 'Trying…' : 'Try again'}
			</button>
		</div>
	</div>
{/if}

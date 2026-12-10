<script lang="ts">
	// The route line (MA-390 1c, t2 and t3): a thin line along the top of the window while a page is on its way, and
	// while a refetch has run past a second ("Refreshing"). It runs, then finishes and fades; it never loops. A refetch
	// under a second shows nothing: only the figures that moved change (use:moved).
	import { useQueryClient } from '@tanstack/svelte-query';
	import { onDestroy } from 'svelte';
	import { routing } from './route.svelte.ts';

	/** A refetch is shown only once it has run this long (t3, "a refetch past a second"). */
	const SLOW_MS = 1000;

	const queries = useQueryClient();
	let slow = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const stop = queries.getQueryCache().subscribe(() => {
		queueMicrotask(() => {
			const busy = queries.isFetching() > 0;
			if (busy && timer === undefined && !slow) {
				timer = setTimeout(() => {
					timer = undefined;
					slow = queries.isFetching() > 0;
				}, SLOW_MS);
			} else if (!busy) {
				clearTimeout(timer);
				timer = undefined;
				slow = false;
			}
		});
	});
	onDestroy(() => {
		stop();
		clearTimeout(timer);
	});

	const running = $derived(routing.moving || slow);
	let shown = $state(false);
	let done = $state(false);
	$effect(() => {
		if (running) {
			shown = true;
			done = false;
			return;
		}
		if (!shown) return;
		done = true;
		const t = setTimeout(() => {
			shown = false;
			done = false;
		}, 400);
		return () => {
			clearTimeout(t);
		};
	});
</script>

{#if shown}
	<div class="rl" class:run={!done} class:done aria-hidden="true"><i></i></div>
{/if}
{#if slow && !routing.moving}
	<p class="sr-only" role="status">Refreshing</p>
{/if}

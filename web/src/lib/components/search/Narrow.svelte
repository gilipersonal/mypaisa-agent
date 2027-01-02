<script lang="ts">
	// What the answer is narrowed to, each a press from being let go, and the ways to narrow it further (MA-502); on a wide
	// page the order stands at its end, on a phone it is one chip by the thumb that goes round.
	import { tick } from 'svelte';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import X from '@lucide/svelte/icons/x';
	import Pic from '#lib/pictures/Pic.svelte';
	import type { Finder } from './finder.svelte.ts';
	import { FindIDs } from './ids.ts';
	import type { FacetId, FindSource, Sort } from './types.ts';

	let {
		finder,
		source,
		phone,
		onlost
	}: {
		finder: Finder;
		source: FindSource;
		phone: boolean;
		/** The chip that had the keyboard has gone. */
		onlost: () => void;
	} = $props();

	const HOW: Record<Sort, readonly [string, string]> = {
		big: ['Largest', 'Largest first'],
		soon: ['Soonest', 'Soonest first'],
		name: ['Name', 'By name']
	};
	const picOf = (f: FacetId, v: string) => (f === 'sub' ? source.subs.find((t) => t.id === v)?.pic : undefined);
	const paintOf = (f: FacetId, v: string) =>
		f === 'type' ? source.types.find((t) => t.id === v)?.pic.paint : undefined;

	let line = $state<HTMLElement>();
	let more = $state(false);
	const edge = () => {
		// with nothing to narrow there is no line
		more = line ? line.scrollWidth - line.clientWidth - line.scrollLeft > 6 : false;
	};
	$effect(() => {
		// another line of chips is another width
		if (finder.named.length + finder.narrowing.length + finder.sorts.length >= 0) edge();
	});

	/** A chip that is pressed goes to the front of the line, and the keyboard with it. */
	async function press(act: () => void, to: string) {
		const had = line?.contains(document.activeElement);
		act();
		await tick();
		if (!had) return;
		const chip = [...(line?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])].find((n) => n.dataset.chip === to);
		if (chip) chip.focus({ preventScroll: true });
		else onlost();
	}
	/** A wheel that only goes up and down moves the line too. */
	function wheel(node: HTMLElement) {
		const turned = (e: WheelEvent) => {
			if (node.scrollWidth <= node.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
			e.preventDefault();
			node.scrollLeft += e.deltaY;
		};
		node.addEventListener('wheel', turned, { passive: false });
		return () => {
			node.removeEventListener('wheel', turned);
		};
	}
</script>

<svelte:window onresize={edge} />

{#if finder.named.length > 0 || finder.narrowing.length > 0 || finder.sorts.length > 0}
	<div class="fnd-top">
		<div
			class="fnd-chips"
			class:more
			role="group"
			aria-label="Narrow what is found"
			bind:this={line}
			onscroll={edge}
			{@attach wheel}
		>
			{#each finder.named as { f, v, label } (`${f}:${v}`)}
				{@const pic = picOf(f, v)}
				{@const paint = paintOf(f, v)}
				<button
					type="button"
					class="fnd-chip on {paint ?? ''}"
					class:dyed={paint !== undefined}
					class:pic={pic !== undefined}
					aria-pressed="true"
					aria-label="{label}, take away"
					data-chip="{f}:{v}"
					data-testid={FindIDs.chip}
					onclick={() => {
						void press(() => {
							finder.drop(f);
						}, `${f}:${v}`);
					}}
				>
					{#if pic}<Pic what={pic.what} look={pic.look} size={phone ? 32 : 28} />{/if}<span>{label}</span>
					<X class="lc" aria-hidden="true" />
				</button>
			{/each}
			{#if phone && finder.sorts.length > 0}
				{@const next = finder.turn()}
				<button
					type="button"
					class="fnd-chip turn"
					aria-label="Sorted: {HOW[finder.sort][1]}. Change to: {HOW[next][1]}"
					data-chip="sort"
					data-testid={FindIDs.sort}
					onclick={() => {
						finder.order(next);
					}}
				>
					<ArrowUpDown class="lc" aria-hidden="true" />{HOW[finder.sort][1]}
				</button>
			{/if}
			{#each finder.narrowing as { id, values }, i (id)}
				{#if i > 0 || finder.named.length > 0 || (phone && finder.sorts.length > 0)}<i class="fnd-sep"></i>{/if}
				{#each values as v (v.id)}
					{@const pic = picOf(id, v.id)}
					<button
						type="button"
						class="fnd-chip"
						class:pic={pic !== undefined}
						aria-pressed="false"
						aria-label="{v.label}, {String(v.count)}"
						data-chip="{id}:{v.id}"
						data-testid={FindIDs.chip}
						onclick={() => {
							void press(() => {
								finder.put({ f: id, v: v.id }, true);
							}, `${id}:${v.id}`);
						}}
					>
						{#if pic}<Pic what={pic.what} look={pic.look} size={phone ? 32 : 28} />{/if}<span>{v.label}</span>
						<span class="fnd-n">{v.count}</span>
					</button>
				{/each}
			{/each}
		</div>
		{#if !phone && finder.sorts.length > 0}
			<div class="fnd-sort" role="group" aria-label="Sort">
				{#each finder.sorts as by (by)}
					<button
						type="button"
						aria-pressed={finder.sort === by}
						data-testid={FindIDs.sort}
						onclick={() => {
							finder.order(by);
						}}
					>
						{HOW[by][0]}
					</button>
				{/each}
			</div>
		{/if}
	</div>
{/if}

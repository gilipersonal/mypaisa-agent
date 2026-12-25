<script lang="ts">
	// What is owned, by kind (MA-477, the pick 1a): a ring and its rows. A slice or a row picks that kind for the three
	// cards about what is owned; a mouse over either lights it. The ring is the rows again, so a screen reader and the keys
	// have the rows alone.
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { ROUND, arcsOf, beside } from './cards.ts';
	import { ALL, type HomeChoice } from './choice.svelte.ts';

	let { choice, whole, part }: { choice: HomeChoice; whole: HomePick; part: HomePick } = $props();
	const uid = $props.id();
	let over = $state<string | undefined>();

	const kinds = $derived(beside(whole.own.kinds, part.own.kinds));
	const arcs = $derived(arcsOf(kinds.map((k) => ({ id: k.of.id, share: k.now?.share ?? 0 }))));
	const picked = $derived(kinds.some((k) => k.of.id === part.id) ? part.id : undefined);
	const lit = $derived(over ?? picked);
	/** What the middle of the ring says: the kind lit, else the largest. */
	const said = $derived(
		kinds.find((k) => k.of.id === lit) ??
			kinds.reduce<(typeof kinds)[number] | undefined>(
				(most, k) => ((k.now?.share ?? 0) > (most?.now?.share ?? 0) ? k : most),
				undefined
			)
	);

	function choose(id: string) {
		over = undefined;
		choice.choose(id);
	}
	const enter = (id: string) => (e: PointerEvent) => {
		if (e.pointerType === 'mouse') over = id;
	};
	const leave = () => (over = undefined);
</script>

<section class="mp-card hm-c hm-own" aria-labelledby="{uid}-t">
	<CardHead
		id="{uid}-t"
		title={part.own.title}
		href={part.own.href}
		link={part.own.link}
		onWhole={part.id === ALL
			? undefined
			: () => {
					choice.whole();
				}}
	>
		{#snippet sub()}<Amount fig={part.own.fig} /> {part.own.note}{/snippet}
	</CardHead>
	<div class="hm-ring" aria-hidden="true">
		<svg viewBox="0 0 120 120">
			<g transform="rotate(-90 60 60)">
				{#each arcs as a, i (a.id)}
					<circle
						class="hm-arc hm-{kinds[i]?.of.tone}"
						class:dim={lit !== undefined && lit !== a.id}
						class:none={a.long === 0}
						cx="60"
						cy="60"
						r="49"
						pathLength={ROUND}
						style:stroke-dasharray="{a.long}
						{ROUND}"
						style:stroke-dashoffset={-a.from}
					/>
				{/each}
				{#each arcs as a (a.id)}
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (a slice is its row again: the keys and a screen reader have the row) -->
					<circle
						class="hm-hit"
						class:none={a.long === 0}
						data-testid={TestIDs.homeSlice}
						cx="60"
						cy="60"
						r="49"
						pathLength={ROUND}
						stroke-dasharray="{a.long} {ROUND}"
						stroke-dashoffset={-a.from}
						onpointerenter={enter(a.id)}
						onpointerleave={leave}
						onclick={() => {
							choose(a.id);
						}}
					/>
				{/each}
			</g>
		</svg>
		{#if said}<div class="hm-mid"><span>{said.of.label}</span><b>{said.now?.pct ?? 'None'}</b></div>{/if}
	</div>
	<div class="hm-list">
		{#each kinds as k (k.of.id)}
			<button
				type="button"
				class="hm-kr"
				class:on={lit === k.of.id}
				class:dim={!k.now}
				aria-pressed={picked === k.of.id}
				data-testid={TestIDs.homeKind}
				onpointerenter={enter(k.of.id)}
				onpointerleave={leave}
				onclick={() => {
					choose(k.of.id);
				}}
			>
				<i class="hm-sw hm-{k.of.tone}"></i>
				<span class="hm-n">{k.of.label}</span>
				<span class="hm-v">
					{#if k.now}<Amount fig={k.now.fig} />{:else}None{/if}
				</span>
				<span class="hm-pc">{k.now?.pct ?? ''}</span>
			</button>
		{/each}
	</div>
</section>

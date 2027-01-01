<script lang="ts">
	// What it is made of (MA-504, h1): the storeys of the house as they stand, the top one first, each with its picture, its
	// part and its amount, and each the way to its kind in Assets. A mouse or the keyboard on one steps it forward in the
	// house. With a member's or a country's part picked the amounts are that part's.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pic from '#lib/pictures/Pic.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import type { KindId } from '#lib/world/house/types.ts';
	import { doorway } from './door.ts';
	import { kindOf } from './house.ts';
	import Short from './Short.svelte';

	let {
		whole,
		part,
		low,
		onstorey
	}: {
		/** All that is owned, whose kinds are the storeys. */
		whole: HomePick;
		/** The member or country picked. */
		part: HomePick | undefined;
		low: boolean;
		onstorey: (id: KindId) => void;
	} = $props();
	const uid = $props.id();
	const own = $derived((part ?? whole).own);
	const storeys = $derived(
		whole.own.kinds
			.filter((slice) => slice.share > 0)
			.toReversed()
			.flatMap(({ id }) => {
				const kind = kindOf(id);
				const slice = own.kinds.find((k) => k.id === id);
				return kind && slice ? [{ kind, slice, none: slice.share <= 0 }] : [];
			})
	);
</script>

<section class="hh-card hh-made" aria-labelledby="{uid}-t">
	<div class="hh-h">
		<h3 id="{uid}-t">{part ? own.title : 'What it is made of'}</h3>
		<a class="isl-link" href={resolve('/assets')} use:doorway={{ tone: 'c1' }}>
			Assets<ChevronRight class="lc" aria-hidden="true" />
		</a>
	</div>
	<div class="hh-floors">
		{#each storeys as { kind, slice, none } (kind.id)}
			<a
				class="hh-floor isl-{kind.tone}"
				class:none
				href={resolve('/assets/kind/[kind]', { kind: kind.id })}
				data-testid={TestIDs.homeKind}
				use:doorway={{ tone: kind.tone }}
				onpointerenter={(e) => {
					if (e.pointerType === 'mouse') onstorey(kind.id);
				}}
				onfocus={(e) => {
					if (e.currentTarget.matches(':focus-visible')) onstorey(kind.id);
				}}
			>
				<span class="hh-pic"><Pic what={kind.what} size={low ? 32 : 26} tone={kind.tone} night={false} /></span>
				<span class="hh-nm">{slice.label}</span>
				<span class="hh-pc">{slice.pct}</span>
				<b><Short fig={slice.fig} most={low ? 12 : 10} /></b>
				{#if low}<ChevronRight class="lc" aria-hidden="true" />{/if}
			</a>
		{/each}
	</div>
</section>

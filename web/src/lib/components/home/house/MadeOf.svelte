<script lang="ts">
	// What it is made of (MA-504, h1): the storeys of the house as they stand, the top one first, each with its picture, its
	// part and its amount, and each the way to its kind in Assets; under its name, small, how many records it is and what
	// they gained and lost (MA-492). A mouse or the keyboard on one steps it forward in the house. With a member's or a
	// country's part picked the amounts are that part's, and the counts and changes, which are everyone's, are not shown.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Pic from '#lib/pictures/Pic.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import type { Isle } from '#lib/wealth/isles.ts';
	import type { KindId } from '#lib/world/house/types.ts';
	import { lengthOf } from '../month/panel.ts';
	import { doorway } from './door.ts';
	import { kindOf } from './house.ts';
	import Short from './Short.svelte';

	let {
		whole,
		part,
		held,
		low,
		small,
		onstorey
	}: {
		/** All that is owned, whose kinds are the storeys. */
		whole: HomePick;
		/** The member or country picked. */
		part: HomePick | undefined;
		/** Each kind's records: how many, and what they gained and lost. None where the page knows only some of them. */
		held: readonly Isle[];
		low: boolean;
		/** A phone too narrow for a crore in full beside the longest name. */
		small: boolean;
		onstorey: (id: KindId) => void;
	} = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const own = $derived((part ?? whole).own);
	const storeys = $derived(
		whole.own.kinds
			.filter((slice) => slice.share > 0)
			.toReversed()
			.flatMap(({ id }) => {
				const kind = kindOf(id);
				const slice = own.kinds.find((k) => k.id === id);
				const isle = part ? undefined : held.find((k) => k.id === kind?.id);
				return kind && slice ? [{ kind, slice, isle, none: slice.share <= 0 }] : [];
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
		{#each storeys as { kind, slice, isle, none } (kind.id)}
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
				<b><Short fig={slice.fig} most={low && !small ? 12 : 10} /></b>
				{#if isle && isle.changes.length > 1}
					<span class="hh-no ways">
						<span class="many long">{isle.count}</span>
						<span class="many short">{isle.things.length} records</span>
						{#each isle.changes as change (change.way)}<Lit {change} plain lead="pct" />{/each}
					</span>
				{:else if isle}
					{@const change = isle.changes[0]}
					<span class="hh-no">{isle.count}</span>
					{#if change}<Lit {change} plain lead={lengthOf(change.fig, privacy.on) > 9 ? 'pct' : 'fig'} />{/if}
				{/if}
				{#if low}<ChevronRight class="lc" aria-hidden="true" />{/if}
			</a>
		{/each}
	</div>
</section>

<style>
	/* a kind that both rose and fell: one line of how many, then both, as the page's single badge is (home-house.css) */
	.ways {
		display: flex;
		align-items: center;
		gap: 3px;
		container: ways / inline-size;
	}
	.ways :global(.lit) {
		--lit-fs: 13px;
		--lit-h: 18px;
		--lit-px: 4px;
		--lit-r: 5px;
		letter-spacing: -0.03em;
		box-shadow: 0 0 0 1px var(--on);
	}
	.many {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.short {
		display: none;
	}
	/* the two and the longest words, "30 funds and shares", do not fit on a small phone or in the narrow card */
	@container ways (max-width: 262px) {
		.long {
			display: none;
		}
		.short {
			display: block;
		}
	}
</style>

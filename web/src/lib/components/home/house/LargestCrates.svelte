<script lang="ts">
	// The three largest of what is owned, or of the part picked (MA-504, h1): crates on a shelf, each front as large as its
	// value, with the picture of what it is. One opens its record, and the rest are a press away.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pic from '#lib/pictures/Pic.svelte';
	import { countryFor, whatOf } from '#lib/pictures/tone.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick, OwnedRow } from '#lib/wealth/home.ts';
	import { doorway } from './door.ts';
	import { kindOfTone } from './house.ts';
	import Short from './Short.svelte';

	let {
		part,
		low,
		even,
		onall
	}: {
		part: HomePick;
		low: boolean;
		/** Amounts are hidden, so every crate is as large as the next. */
		even: boolean;
		onall: () => void;
	} = $props();
	const uid = $props.id();
	const rows = $derived(part.largest.rows);
	const some = $derived(rows.slice(0, 3));
	const full = $derived(low ? 112 : 108);
	const same = $derived(even || some.some((row) => row.side === undefined));
	const sideOf = (row: OwnedRow): number => (same ? 72 : Math.max(22, full * (row.side ?? 0)));
	/** Under this it is too small to hold a picture. */
	const LEAST = 30;
	const columns = $derived(
		same
			? `repeat(${String(some.length)}, minmax(0, 1fr))`
			: `${String(full)}px${' minmax(0, 1fr)'.repeat(some.length - 1)}`
	);
</script>

{#if some.length > 0}
	<section class="hh-card hh-largest" aria-labelledby="{uid}-t">
		<div class="hh-h">
			<h3 id="{uid}-t">{part.largest.title}</h3>
			{#if rows.length > some.length}
				<button type="button" class="isl-link" aria-haspopup="dialog" data-testid={TestIDs.homeShowAll} onclick={onall}>
					{even ? 'All' : `All ${String(rows.length)}`}<ChevronRight class="lc" aria-hidden="true" />
				</button>
			{/if}
		</div>
		<div class="hh-shelf" style:grid-template-columns={columns}>
			{#each some as row (row.id)}
				{@const side = sideOf(row)}
				<a
					class="hh-crate isl-{row.tone}"
					href={resolve(row.href)}
					title={row.name}
					data-testid={TestIDs.homeLargest}
					use:doorway={{ tone: row.tone, from: '.hh-box > i' }}
				>
					<span class="hh-box" style:height="{full}px" aria-hidden="true">
						<i style:width="{side.toFixed(1)}px" style:height="{side.toFixed(1)}px">
							{#if side > LEAST}
								<Pic
									what={whatOf(kindOfTone(row.tone)?.id ?? 'property', row)}
									size={Math.round(side * 0.78 - 4)}
									look={{ id: row.id, country: countryFor(row.where), form: row.form }}
									tone={row.tone}
									night={false}
								/>
							{/if}
						</i>
					</span>
					<span class="hh-nm">{row.name.split(' · ')[0]}</span>
					<b><Short fig={row.fig} /></b>
				</a>
			{/each}
		</div>
	</section>
{/if}

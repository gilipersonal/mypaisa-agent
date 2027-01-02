<script lang="ts">
	// The three largest of what is owned, or of the part picked (MA-504, h1): crates on a shelf, each front as large as its
	// value, with the picture of what it is, and under it its name, whose part it is and its amount. One opens its record,
	// and all of them, with every word there is of each, are a press away.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pic from '#lib/pictures/Pic.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick, OwnedRow } from '#lib/wealth/home.ts';
	import { doorway } from './door.ts';
	import { frontsOf, pictureOf } from './house.ts';
	import Short from './Short.svelte';

	let {
		part,
		low,
		small,
		snug = false,
		even,
		onall
	}: {
		part: HomePick;
		low: boolean;
		/** The smallest phones: the largest's front is less wide, so that the other names have their words whole. */
		small: boolean;
		/** A page with less height to give: the fronts are smaller, and the storeys over them have the room. */
		snug?: boolean;
		/** Amounts are hidden, so every crate is as large as the next. */
		even: boolean;
		onall: () => void;
	} = $props();
	const uid = $props.id();
	const rows = $derived(part.largest.rows);
	const some = $derived(rows.slice(0, 3));
	/** What the first name needs of the shelf, its front being smaller than that. */
	const first = $derived(snug && !low && !even ? '96px' : undefined);
	const full = $derived(low ? (small ? 92 : 112) : snug ? 80 : 100);
	const fronts = $derived(
		frontsOf(
			some.map((row) => row.side),
			full,
			even
		)
	);
	/** Under this it is too small to hold a picture. */
	const LEAST = 30;
	/** No line begins with a dot. */
	const tied = (words: string): string => words.replaceAll(' · ', '\u00a0· ');
	/** A name without where it is held, unless another of them would then be called the same. */
	const heads = $derived(some.map((row) => row.name.split(' · ')[0] ?? row.name));
	const nameOf = (row: OwnedRow, i: number): string =>
		heads.some((head, j) => j !== i && head === heads[i]) ? tied(row.name) : (heads[i] ?? '');
	/** Whose part it is, or when it was valued, first; a phone has the room for the rest of it. */
	const noteOf = (row: OwnedRow): string => (low ? tied(row.note) : (row.note.split(' · ')[0] ?? ''));
	/** A word longer than this may break, or it would push the others off the shelf. */
	const LONG = /\S{10}/;
</script>

{#if some.length > 0}
	<section class="hh-card hh-largest" aria-labelledby="{uid}-t">
		<div class="hh-h">
			<h3 id="{uid}-t">{part.largest.title}</h3>
			<button type="button" class="isl-link" aria-haspopup="dialog" data-testid={TestIDs.homeShowAll} onclick={onall}>
				{even ? 'All' : `All ${String(rows.length)}`}<ChevronRight class="lc" aria-hidden="true" />
			</button>
		</div>
		<div class="hh-shelf" style:--many={some.length}>
			{#each some as row, i (row.id)}
				{@const side = fronts[i] ?? 0}
				{@const name = nameOf(row, i)}
				<a
					class="hh-crate isl-{row.tone}"
					href={resolve(row.href)}
					title={row.name}
					data-testid={TestIDs.homeLargest}
					use:doorway={{ tone: row.tone, from: '.hh-box > i' }}
				>
					<span class="hh-box" style:height="{full}px" style:min-width={i === 0 ? first : undefined} aria-hidden="true">
						<i style:width="{side.toFixed(1)}px" style:height="{side.toFixed(1)}px">
							{#if side > LEAST}
								<Pic {...pictureOf(row, even)} size={Math.round(side * 0.78 - 4)} tone={row.tone} night={false} />
							{/if}
						</i>
					</span>
					<span class="hh-says">
						<span class="hh-nm" class:long={LONG.test(name)}>{name}</span>
						<span class="hh-no" class:long={LONG.test(row.note)}>{noteOf(row)}</span>
					</span>
					<b><Short fig={row.fig} /></b>
				</a>
			{/each}
		</div>
	</section>
{/if}

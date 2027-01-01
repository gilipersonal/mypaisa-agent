<script lang="ts">
	// All the largest, in the sheet over the page (MA-504): each with its picture, its day and its kind, and the way to it.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import Pic from '#lib/pictures/Pic.svelte';
	import { countryFor, whatOf } from '#lib/pictures/tone.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import { kindOfTone } from './house.ts';

	let { part, whole }: { part: HomePick; whole: HomePick } = $props();
	const kindName = (tone: string) => whole.own.kinds.find((k) => k.tone === tone)?.label ?? '';
</script>

{#each part.largest.rows as row (row.id)}
	<a class="isl-row pic" href={resolve(row.href)} data-testid={TestIDs.homeLargest}>
		<span class="isl-mk hh-tile isl-{row.tone}" aria-hidden="true">
			<Pic
				what={whatOf(kindOfTone(row.tone)?.id ?? 'property', row)}
				size={34}
				look={{ id: row.id, country: countryFor(row.where), form: row.form }}
				tone={row.tone}
				night={false}
			/>
		</span>
		<!-- a line never begins with the dot between a name and its place -->
		<span class="isl-nm">{row.name.replaceAll(' · ', '\u00a0· ')}</span>
		<span class="isl-am"><Amount fig={row.fig} /></span>
		<span class="isl-no">{row.note}</span>
		<span class="isl-al">{kindName(row.tone)}</span>
	</a>
{/each}
<div class="hh-goes">
	<a class="isl-more" href={resolve('/assets')}>Open Assets<ChevronRight class="lc" aria-hidden="true" /></a>
</div>

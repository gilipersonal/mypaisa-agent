<script lang="ts">
	// A record near, in words (MA-497, 3a): what went in and what it did, one length on one scale; what needs a look; its
	// two tags with what they mean (MA-491); what it pays on its day and has paid so far; its XIRR with its working
	// (MA-464), read with the record's own sheet, so its page opens at once; and the way to that page.
	import { createQuery } from '@tanstack/svelte-query';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { resolve } from '$app/paths';
	import { assetQuery } from '#lib/api/queries.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { TAG_WORDS } from '#lib/wealth/tags.ts';
	import Lit from '../change/Lit.svelte';
	import Money from '../Money.svelte';
	import RecChip from '../RecChip.svelte';
	import RecIcon from '../RecIcon.svelte';
	import RowTags from '../tags/RowTags.svelte';
	import Tinted from '../Tinted.svelte';
	import XirrChip from '../XirrChip.svelte';
	import { grewOf, inPage, paysOf, type Rec } from './find.ts';
	import type { IslesPage } from './front.svelte.ts';

	let { rec, page }: { rec: Rec; page: IslesPage } = $props();

	const source = useWealth();
	const privacy = usePrivacy();
	const row = $derived(rec.row);
	const tags = $derived(rec.thing.tags ?? row?.tags);
	const change = $derived(rec.thing.change ?? row?.change);
	const grew = $derived(grewOf(rec, page.isles.even === true || privacy.on));
	const part = (way: 'in' | 'out' | 'rest') => row?.moved?.find((m) => m.way === way);
	const put = $derived(part('in'));
	const out = $derived(part('out'));
	const pays = $derived(paysOf(rec.thing.id, page, inPage(rec.thing, page.currency).main));

	const sheet = createQuery(() => ({
		...assetQuery(source, rec.thing.id, page.currency),
		enabled: row?.xirr !== undefined
	}));
	const working = $derived(sheet.data?.id === rec.thing.id ? sheet.data.xirr : undefined);
</script>

{#if grew && change}
	<div class="asl-gr" class:fell={grew.way === 'down'}>
		<div class="asl-bar" aria-hidden="true">
			<i class="in" style:flex={Math.max(0.004, grew.share).toFixed(4)}></i>
			<i class="did" style:flex={Math.max(0.004, 1 - grew.share).toFixed(4)}></i>
		</div>
		<div class="asl-gr-say">
			<span><span><i class="in" aria-hidden="true"></i>{grew.verb}</span><b><Money fig={grew.put} /></b></span>
			<span>
				<span><i class="did" aria-hidden="true"></i>{grew.way === 'up' ? 'Rose' : 'Fell'}</span>
				<Lit {change} />
			</span>
		</div>
	</div>
{:else if put}
	<p class="asl-in"><b><Money fig={put.fig} /></b> put in, and no gain on record yet</p>
{:else if part('rest')}
	<p class="asl-in">What went in is not on record.</p>
{/if}

<ul class="asl-fx">
	{#if row?.chip}
		<li class="chip"><RecChip chip={row.chip} /></li>
	{/if}
	{#if tags}
		<li class="tags">
			{#if row}<RowTags {row} {tags} />{/if}
			<span class="asl-fx-s">{tags.says ?? TAG_WORDS[tags.liquidity].means}</span>
		</li>
	{/if}
	{#if pays}
		<li>
			<CalendarDays class="lc" aria-hidden="true" />
			<span>
				<b><Money fig={pays.main} /></b> on its day{#if pays.own}, <Money fig={pays.own} />{/if}
			</span>
		</li>
	{/if}
	{#if out}
		<li>
			<Undo2 class="lc" aria-hidden="true" />
			<span><b><Money fig={out.fig} /></b> paid out to you so far</span>
		</li>
	{/if}
	{#if row?.xirr}
		<li class="chip">
			{#if working}<XirrChip chip={working} />{:else}
				<span class="mp-chip mchip {row.xirr.tone === 'pause' ? 'mp-pause' : 'mp-neutral'}">
					<RecIcon name="info" small /><Tinted text={row.xirr.text} rate={row.xirr.tone !== 'pause'} />
				</span>
			{/if}
		</li>
	{/if}
</ul>

<a class="asl-open" href={resolve('/assets/[id]', { id: rec.thing.id })} data-testid={TestIDs.isleOpen}>
	Open this record<ChevronRight class="lc" aria-hidden="true" />
</a>

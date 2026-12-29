<script lang="ts">
	// An island in words, under its first line (MA-497, 3a): whose it is, where, and how soon it is money, each a fact and a
	// way to find; what is found, with the way to let it go; its three largest records, each a press away on the picture;
	// and all of them over the page (MA-465), where the search, the order and the day they mature are. Nothing scrolls
	// inside the card.
	import X from '@lucide/svelte/icons/x';
	import LongList from '#lib/components/lists/LongList.svelte';
	import { FIRST_ROWS, keptCount } from '#lib/components/lists/paging.ts';
	import Popup from '#lib/components/lists/Popup.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListRow } from '#lib/wealth/records.ts';
	import { TAG_WORDS, type LiquidityId } from '#lib/wealth/tags.ts';
	import Bits from '../Bits.svelte';
	import KindList from '../KindList.svelte';
	import { kindNoun } from '../kinds.ts';
	import RecordRow from '../RecordRow.svelte';
	import { recordsText } from '../tags/keep.ts';
	import TagArt from '../tags/TagArt.svelte';
	import type { TagView } from '../tags/view.svelte.ts';
	import Cells from './Cells.svelte';
	import { countText } from './find.ts';
	import type { Front, IslesPage } from './front.svelte.ts';
	import ThingRow from './ThingRow.svelte';

	let {
		front,
		page,
		tags,
		tight = false,
		onnear,
		ongo
	}: {
		front: Front;
		page: IslesPage;
		tags: TagView;
		/** Beside the picture where the card is narrow: three lines at most, so it never has more than its height holds. */
		tight?: boolean;
		onnear: (id: string) => void;
		ongo: (kind: NonNullable<Front['kind']>) => void;
	} = $props();

	const isle = $derived(front.isle);
	const group = $derived(page.groups.find((g) => g.id === isle?.id));
	const things = $derived(front.things);
	const first = $derived(things.slice(0, Math.min(keptCount(things.length), tight ? FIRST_ROWS : Infinity)));
	const total = $derived(front.records.size);
	/** The one word every record here carries, when there is but one: a fact, and nothing to press. */
	const only = $derived.by<LiquidityId | undefined>(() => {
		if (!isle) return undefined;
		if (isle.soon.length > 0) return isle.soon.length === 1 ? isle.soon[0]?.id : undefined;
		return isle.things[0]?.tags?.liquidity;
	});
	/** The step of the money trail it is kept to, in the trail's own words. */
	const step = $derived.by(() => {
		const { step } = front;
		if (!step) return undefined;
		const trail = step.of ? page.groups.find((g) => g.id === step.of)?.trail : page.trail;
		return trail?.steps.find((s) => s.way === step.way);
	});
	/** The list holds these alone when the list of the kind could not say why. */
	const some = $derived(front.who !== undefined || front.where !== undefined || front.step !== undefined);
	const rows = $derived(things.flatMap((t) => front.records.get(t.id)?.row ?? []));
	const partOf = (id: string) =>
		front.step && front.records.get(id)?.row?.moved?.find((m) => m.way === front.step?.way)?.fig;

	let open = $state(false);
</script>

{#snippet lines(list: readonly ListRow[])}
	{#each list as r (r.id)}<RecordRow row={r} base="/assets" />{/each}
{/snippet}

{#if isle}
	{#if isle.who.length > 1 || isle.where.length > 1 || isle.soon.length > 1 || only}
		<div class="asl-facts">
			{#if isle.who.length > 1}
				<Cells
					label="Whose"
					cells={isle.who}
					chosen={front.who}
					even={page.isles.even}
					onpick={(who: string) => {
						front.keep({ who });
					}}
				/>
			{/if}
			{#if isle.where.length > 1}
				<Cells
					label="Where"
					cells={isle.where}
					chosen={front.where}
					even={page.isles.even}
					onpick={(where: string) => {
						front.keep({ where });
					}}
				/>
			{/if}
			{#if isle.soon.length > 1 && tags.totals.length > 0}
				<Cells
					label="How soon"
					cells={isle.soon.map((s) => ({ ...s, label: TAG_WORDS[s.id].word }))}
					chosen={tags.chosen}
					even={page.isles.even}
					onpick={(id: string) => {
						tags.pick(id as LiquidityId);
					}}
				/>
			{:else if only}
				<p class="asl-fact"><TagArt id={only} /><b>{TAG_WORDS[only].word}</b> <span>{TAG_WORDS[only].means}</span></p>
			{/if}
		</div>
	{/if}

	{#if front.on}
		<div class="asl-found" data-testid={TestIDs.isleFound}>
			<p>
				{#if step}<b>{step.name}.</b>{/if}
				<b>{String(front.count)}</b> of {recordsText(total)}
			</p>
			<button
				type="button"
				class="asl-x"
				onclick={() => {
					front.clear();
				}}
			>
				<X class="lc" aria-hidden="true" />Clear
			</button>
		</div>
		{#if step && step.note.length > 0}<p class="asl-say"><Bits bits={step.note} /></p>{/if}
	{/if}

	<div class="asl-list">
		{#each first as t (t.id)}
			<ThingRow
				thing={t}
				row={front.records.get(t.id)?.row}
				currency={page.currency}
				part={partOf(t.id)}
				onpick={onnear}
			/>
		{:else}
			<p class="asl-none">Nothing here fits.</p>
		{/each}
	</div>

	{#if front.on && front.others.length > 0}
		<div class="asl-else">
			<span>{things.length > 0 ? 'And on' : 'Look on'}</span>
			{#each front.others as o (o.isle.id)}
				<button
					type="button"
					class="asl-e isl-{o.isle.tone}"
					onclick={() => {
						ongo(o.isle.id);
					}}
				>
					{o.isle.label}&nbsp;· {String(o.count)}
				</button>
			{/each}
		</div>
	{/if}

	{#if things.length > first.length && group}
		<div class="asl-all">
			<Popup
				label="Show all {some || front.on
					? `${String(things.length)} ${kindNoun(group).many}`
					: countText(isle, isle.things.length)}"
				title={isle.label}
				testid={TestIDs.listShowAll}
				bind:open
			>
				{#snippet children(shut: () => void)}
					{#if some}
						<LongList
							title={isle.label}
							groups={[{ id: 'all', rows }]}
							rows={lines}
							onClose={shut}
							onFollow={() => (open = false)}
						>
							{#snippet sub()}{countText(isle, things.length)}{/snippet}
						</LongList>
					{:else}
						<KindList {group} base="/assets" onClose={shut} onFollow={() => (open = false)} />
					{/if}
				{/snippet}
			</Popup>
		</div>
	{/if}
{/if}

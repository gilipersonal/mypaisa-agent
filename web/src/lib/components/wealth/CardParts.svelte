<script lang="ts">
	// A wealth card's parts, as board 1a draws each: meters, the stacked bar with its legend, dated rows, run-off bars
	// on one time axis, record rows, a list that starts a conversation, a line of text and a link. Home's chart cards
	// (MA-359) draw themselves: WealthCardView hands them to their own components. Bars keep their
	// proportions in privacy mode; only the amounts are masked. On Home an admin corrects a valuation check-in's figure
	// and a record's value in Largest assets in place (MA-201, f1), when the page hands its cards `c`. Dated rows past five
	// show three and open over the page under their year (MA-465).
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed, keptCount } from '#lib/components/lists/paging.ts';
	import NavIcon from '#lib/components/shell/NavIcon.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import Editor from '#lib/components/correct/Editor.svelte';
	import { recordKey, type RecordCorrecting } from '#lib/components/correct/record-correcting.ts';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import Waiting from '#lib/components/correct/Waiting.svelte';
	import { hideAmounts } from '#lib/privacy/mask.ts';
	import { fromRecord } from '#lib/wealth/edit.ts';
	import type { DueItem, Part } from '#lib/wealth/overview.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import type { Saved } from '#lib/wealth/projection.ts';
	import Amount from './Amount.svelte';

	let {
		parts,
		title,
		onStart,
		c
	}: {
		parts: Part[];
		/** The card's, over a long list it opens. */
		title: string;
		onStart?: ((id: string) => void) | undefined;
		/** Home's corrections in place; absent, every figure is drawn plain. */
		c?: RecordCorrecting | undefined;
	} = $props();
	const privacy = usePrivacy();
	const recordOf = (e: RecordEdit) => e.label.replace(/^Value of /, '');
	/** A long list is open over the page: a figure is corrected there, and the page's rows have no pencil. */
	let over = $state(false);
	const pc = (share: number) => `${String(Math.round(share * 1000) / 10)}%`;
</script>

{#snippet after(place: string, edit: RecordEdit | undefined, saved: Saved | undefined)}
	{#if c && edit}
		{#if c.editing(place)}
			<Editor
				edit={fromRecord(edit, recordOf(edit), edit.sub)}
				error={c.error}
				busy={c.busy}
				onSave={(v: string) => {
					c.save(place, edit, v);
				}}
				onCancel={() => {
					c.cancel();
				}}
			/>
		{/if}
		<Waiting key={recordKey(edit)} />
		{@const line = c.line ?? saved}
		{#if line && c.saved === place && !c.editing(place)}<SavedLine saved={line} />{/if}
	{/if}
{/snippet}

{#snippet dueRows(rows: readonly DueItem[], live: boolean)}
	{#each rows as it (it.id)}
		{@const place = `due:${it.id}`}
		<div class="drow" class:moved={it.done}>
			<div class="dtile" class:today={it.today}>
				<span class="mp-cap mp-w6">{it.weekday}</span>
				<span class="mp-t3">{it.day}</span>
				<span class="mp-cap">{it.month}</span>
				{#if it.year}<span class="mp-cap">{it.year}</span>{/if}
			</div>
			<div class="rtx">
				<div class="mp-sub mp-w6">{it.title}</div>
				{#if c && live && it.noteEdit && it.noteFig}
					{@const edit = it.noteEdit}
					<div class="mp-foot mp-ink2 cx-nl">
						{it.note}
						<EditFigure
							id="home-fig-{place}"
							label="Correct {recordOf(edit)}’s value"
							open={c.editing(place)}
							onclick={() => {
								c.open(place);
							}}
						>
							<Amount fig={it.noteFig} />
						</EditFigure>
					</div>
				{:else}
					<div class="mp-foot mp-ink2">
						{it.note}
						{#if it.noteFig}<Amount fig={it.noteFig} />{/if}
					</div>
				{/if}
			</div>
			<div class="tr">
				{#if it.fig}<div class="mp-sub mp-w6 nowrap"><Amount fig={it.fig} /></div>{/if}
				<span class="mp-chip chip-s mp-{it.chip.tone}">{it.chip.text}</span>
			</div>
		</div>
		{#if live}{@render after(place, it.noteEdit, it.saved)}{/if}
	{/each}
{/snippet}

{#snippet everyDue(rows: readonly DueItem[])}<div class="drows">{@render dueRows(rows, true)}</div>{/snippet}

{#each parts as part, i (i)}
	{#if part.kind === 'meters'}
		<div class="mrows">
			{#each part.items as it (it.label)}
				<div>
					<div class="flex items-center justify-between gap-2">
						<span class="mp-sub mp-w6">{it.label}</span>
						<span class="mp-sub mp-w6 nowrap"><Amount fig={it.fig} /></span>
					</div>
					{#if it.share !== undefined}
						<div class="mp-track mbar" role="img" aria-label={hideAmounts(it.aria, privacy.on)}>
							<span class="tone-{it.tone}" style:width={pc(it.share)}></span>
						</div>
					{/if}
					<div class="mp-foot mp-ink2">
						{it.note}
						{#if it.noteFig}<Amount fig={it.noteFig} />{/if}
					</div>
				</div>
			{/each}
		</div>
	{:else if part.kind === 'stack'}
		<div>
			<div class="stk mp-track" role="img" aria-label={part.aria}>
				{#each part.items as it (it.label)}
					<span class="tone-{it.tone}" style:width={pc(it.share)}></span>
				{/each}
			</div>
			<div class="lrows">
				{#each part.items as it (it.label)}
					<div class="lrow">
						<span class="sw tone-{it.tone}"></span>
						<div class="rtx">
							<div class="mp-sub mp-w6">{it.label}</div>
							<div class="mp-foot mp-ink2">
								{it.note}
								{#if it.noteFig}<Amount fig={it.noteFig} />{/if}
								{it.noteAfter ?? ''}
							</div>
						</div>
						<div class="mp-sub mp-w6 tr nowrap"><Amount fig={it.fig} /></div>
					</div>
				{/each}
			</div>
		</div>
	{:else if part.kind === 'due'}
		<div class="drows">
			{@render dueRows(part.items.slice(0, keptCount(part.items.length)), !over)}
			{#if part.items.length > keptCount(part.items.length)}
				<ShowAll {title} noun="records" groups={headed(part.items, (it) => it.year)} rows={everyDue} bind:open={over} />
			{/if}
		</div>
	{:else if part.kind === 'runoff'}
		<div class="rorows">
			{#each part.items as it (it.id)}
				<div>
					<div class="flex items-center justify-between gap-2">
						<span class="mp-sub mp-w6 clip">{it.name}</span>
						<span class="mp-sub mp-w6 nowrap"><Amount fig={it.fig} /></span>
					</div>
					<div class="mp-track rotk" role="img" aria-label={it.aria}>
						<span class="tone-meter" style:width={pc(it.share)}></span>
					</div>
					<div class="mp-foot mp-ink2 flex justify-between gap-2">
						<span>
							{it.note}
							{#if it.noteFig}<Amount fig={it.noteFig} />{/if}
						</span>
						<span class="nowrap">{it.ends}</span>
					</div>
				</div>
			{/each}
			{#if part.axis.length > 0}
				<div class="mp-chartaxis roax" aria-hidden="true">
					{#each part.axis as tick, n (tick.label)}
						<span class:ax0={n === 0} class:ax1={n === part.axis.length - 1} style:left={pc(tick.at)}>
							{tick.label}
						</span>
					{/each}
				</div>
			{/if}
		</div>
	{:else if part.kind === 'rows'}
		<div class="rows">
			{#each part.items as it (it.id)}
				{@const place = `rows:${it.id}`}
				<div class="rrow">
					<span class="mp-row-lead mp-neutral" aria-hidden="true">{it.lead}</span>
					<div class="rtx">
						<div class="mp-sub mp-w6 clip">{it.name}</div>
						<div class="mt-0.5 flex flex-wrap items-center gap-1.5">
							<span class="mp-chip chip-s mp-neutral">{it.place}</span>
							{#if it.joint}<span class="mp-chip chip-s mp-hold">{it.joint}</span>{/if}
							<span class="mp-foot mp-ink2">{it.note}</span>
						</div>
					</div>
					<div class="tr">
						{#if c && it.edit}
							{@const edit = it.edit}
							<div class="mp-sub mp-w6 nowrap">
								<EditFigure
									id="home-fig-{place}"
									label="Correct {recordOf(edit)}’s value"
									open={c.editing(place)}
									onclick={() => {
										c.open(place);
									}}
								>
									<Amount fig={it.fig} />
								</EditFigure>
							</div>
						{:else}
							<div class="mp-sub mp-w6 nowrap"><Amount fig={it.fig} /></div>
						{/if}
						{#if it.alt}<div class="mp-foot mp-ink2 nowrap"><Amount fig={it.alt} /></div>{/if}
					</div>
				</div>
				{@render after(place, it.edit, it.saved)}
			{/each}
		</div>
	{:else if part.kind === 'list'}
		<div class="lrows">
			{#each part.items as it (it.id)}
				<button type="button" class="lrow" onclick={() => onStart?.(it.id)}>
					<span class="mp-icontile mp-neutral"><NavIcon name={it.icon} small /></span>
					<span class="rtx">
						<span class="mp-sub mp-w6 block">{it.title}</span>
						<span class="mp-foot mp-ink2 block">{it.note}</span>
					</span>
					<span class="mp-foot mp-acc nowrap">{it.action}</span>
				</button>
			{/each}
		</div>
	{:else if part.kind === 'text'}
		<p class="mp-foot mp-ink2 pp">
			{part.text}
			{#if part.fig}<Amount fig={part.fig} />{/if}
			{part.after ?? ''}
		</p>
	{:else if part.kind === 'link'}
		<a class="mp-btn mp-btn-plain mp-btn-small lnk" href={resolve(part.href)}>
			{part.text}<ChevronRight class="lc lc-s" aria-hidden="true" />
		</a>
	{/if}
{/each}

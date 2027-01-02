<script lang="ts">
	// What stands under the band of figures on an asset's page (MA-501, 1b): what happened, or what is inside an account and
	// what it came to; its payments and balances, how it grew, its What if and what to know; and its details, what is not
	// on record yet and its files. Side by side where there is room, one after the other where there is not. Nothing here
	// opens more than one thing over the page.
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lock from '@lucide/svelte/icons/lock';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Picture, Timeline } from '#lib/wealth/picture.ts';
	import type { KeyDetail, RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
	import type { LedgerTab } from '../accounts.ts';
	import Bits from '../Bits.svelte';
	import Inside from '../Inside.svelte';
	import type { CopyState } from '../key-details.svelte.ts';
	import Ledger from '../Ledger.svelte';
	import LineChart from '../LineChart.svelte';
	import OneValue from '../OneValue.svelte';
	import PaysIncome from '../PaysIncome.svelte';
	import Details from '../picture/Details.svelte';
	import Graph from '../picture/Graph.svelte';
	import type { FootTile, Lead, Over, Parts } from '../picture/page.ts';
	import Returns from '../Returns.svelte';
	import WentIn from '../WentIn.svelte';
	import Events from './Events.svelte';
	import Grown from './Grown.svelte';
	import { balancesOf, bareOf, columnsOf, grownOf, yearsOf } from './press.ts';
	import WhatIf from './WhatIf.svelte';
	import Years from './Years.svelte';

	let {
		sheet,
		picture,
		parts,
		tiles,
		time,
		here,
		tried,
		near,
		uid,
		editing,
		claimed,
		copy,
		tab = $bindable(),
		onGo,
		onTry,
		onOpen,
		onEdit,
		onOpenFile,
		editor,
		after
	}: {
		sheet: RecordSheet;
		picture: Picture;
		parts: Parts;
		/** What opens over the page, and what to know. */
		tiles: readonly FootTile[];
		time: Timeline;
		/** The date in front; none while something else is. */
		here: number | undefined;
		tried: number | undefined;
		/** The part the picture has gone near to, which a graph lights too. */
		near: string | null;
		uid: string;
		editing: string | undefined;
		claimed: readonly string[];
		copy: CopyState;
		/** Which of an account's two lists is in front. */
		tab?: LedgerTab | undefined;
		onGo: (place: number) => void;
		onTry: (place: number | undefined) => void;
		onOpen: (over: Over, from: HTMLElement) => void;
		onEdit: (field: string, from?: HTMLElement) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		editor: Snippet<[RecordEdit]>;
		after: Snippet<[readonly string[]]>;
	} = $props();

	const privacy = usePrivacy();
	const whatIf = $derived(privacy.on ? undefined : sheet.trail?.whatIf);
	const notes = $derived(tiles.filter((t) => t.over.kind === 'note'));
	const rows = $derived(tiles.filter((t) => t.over.kind !== 'note'));
	/** A pension's or an account's, where the api sends one: no other record has a graph. */
	const draw = $derived(picture.draw?.kind === 'graph' ? picture.draw : undefined);
	const curve = $derived(parts.ledger && !draw ? undefined : parts.curve?.section);
	const years = $derived(yearsOf(picture));
	const columns = $derived(
		columnsOf({
			account: parts.inside !== undefined || parts.returns !== undefined,
			events: parts.events !== undefined,
			inside: parts.inside !== undefined,
			returns: parts.returns !== undefined,
			ledger: parts.ledger !== undefined,
			grown: parts.grew !== undefined || curve !== undefined || years.length > 0,
			lead: parts.lead !== undefined,
			whatIf: whatIf !== undefined,
			notes: notes.length > 0,
			details: (parts.details?.on.length ?? 0) > 0,
			rows: rows.length > 0 || sheet.lock !== undefined
		})
	);
	const IDS: Partial<Record<Over['kind'], string>> = {
		asks: TestIDs.pictureAsks,
		missing: TestIDs.pictureMissing,
		files: TestIDs.pictureFiles
	};
</script>

{#snippet graph()}
	{#if draw}<Graph {draw} {picture} sections={sheet.sections} {near} masked={privacy.on} />{/if}
{/snippet}

{#snippet led({ section, index }: Lead)}
	{@const id = `${uid}-s${String(index)}`}
	{#if section.kind === 'one_value'}
		<OneValue {section} {id} />
	{:else if section.kind === 'income'}
		<PaysIncome {section} {id} />
	{:else if section.kind === 'went_in'}
		<!-- the two bars' lengths are the loss or the gain: hidden, none is drawn -->
		<WentIn section={privacy.on ? { ...section, rows: section.rows.map((r) => ({ ...r, share: 0 })) } : section} {id} />
	{:else}
		<LineChart chart={section.chart} large />
	{/if}
{/snippet}

<div class="ap-cols" style:--n={columns.length}>
	{#each columns as column, c (c)}
		<div class="ap-col">
			{#each column as part (part)}
				{#if part === 'events' && parts.events}
					<Events section={parts.events.section} {uid} {time} {here} today={picture.today} {onGo} />
				{:else if part === 'inside' && parts.inside}
					{@const { section, index } = parts.inside}
					<div class="ap-part">
						<Inside section={privacy.on ? bareOf(section) : section} id="{uid}-s{String(index)}" />
					</div>
				{:else if part === 'returns' && parts.returns}
					<div class="ap-part">
						<Returns section={parts.returns.section} {uid} {editing} {onEdit} {editor} {after} />
					</div>
				{:else if part === 'ledger' && parts.ledger}
					{@const { section, index } = parts.ledger}
					<div class="ap-part">
						<Ledger {section} {uid} {index} {editing} {onEdit} {editor} {after} bind:tab />
					</div>
				{:else if part === 'grown'}
					{#if parts.grew}
						{@const { section } = parts.grew}
						<Grown
							title="How it grew"
							values={grownOf(section)}
							years={draw?.years ?? []}
							graph={draw ? graph : undefined}
							id="{uid}-gr"
						/>
					{:else if curve}
						<Grown
							title="How it grew"
							values={parts.ledger ? [] : balancesOf(curve)}
							years={draw?.years ?? []}
							graph={draw ? graph : undefined}
							id="{uid}-gr"
						/>
					{:else}
						<Years
							title={picture.draw?.kind === 'payouts' ? 'What each year pays' : 'What each year adds'}
							{years}
							id="{uid}-gr"
						/>
					{/if}
				{:else if part === 'lead' && parts.lead}
					<div class="ap-part">{@render led(parts.lead)}</div>
				{:else if part === 'whatIf' && whatIf}
					<WhatIf {whatIf} {tried} {onTry} />
				{:else if part === 'notes'}
					{#each notes as n (n.id)}
						<section class="ap-sec">
							<h3>{n.label}</h3>
							<p class="ap-know"><b>{n.title}</b> <Bits bits={n.sub} /></p>
						</section>
					{/each}
				{:else if part === 'details' && parts.details}
					<Details details={parts.details} {uid} {claimed} {copy} {onEdit} {onOpenFile} />
				{:else if part === 'rows'}
					<div class="ap-tiles">
						{#each rows as t (t.id)}
							<button
								type="button"
								class="ap-tile"
								aria-haspopup="dialog"
								data-testid={IDS[t.over.kind]}
								onclick={(e) => {
									onOpen(t.over, e.currentTarget);
								}}
							>
								<span><small>{t.label}</small><b>{t.title}</b><small><Bits bits={t.sub} /></small></span>
								<ChevronRight class="lc" aria-hidden="true" />
							</button>
						{/each}
						{#if sheet.lock}
							<p class="cx-lockn ap-note" data-testid={TestIDs.correctLock}>
								<Lock class="lc lc-s" aria-hidden="true" /><span>{sheet.lock}</span>
							</p>
						{/if}
					</div>
				{/if}
			{/each}
		</div>
	{/each}
</div>

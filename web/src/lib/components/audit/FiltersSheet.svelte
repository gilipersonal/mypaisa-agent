<script lang="ts">
	// The filters under 600 px (MA-184, 1a, Browser · Audit, the filters, phone): a sheet from the bottom with Made by as
	// chips, Record as a row that opens its list in the same sheet, Date as chips with Choose dates, and Show, which
	// names how many it would show. The focus stays inside until Show or Esc, then returns to the Filters pill.
	import { Dialog } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { AuditFilters, DateRange, FilterMenus } from '#lib/api/audit.ts';
	import DateChoices from './DateChoices.svelte';
	import RecordChoices from './RecordChoices.svelte';
	import { counted } from '#lib/stub/audit.ts';
	import type { AuditTab } from './view.ts';

	let {
		tab,
		filters,
		menus,
		pill,
		preview,
		onChange
	}: {
		tab: AuditTab;
		filters: AuditFilters;
		menus: FilterMenus | undefined;
		pill: Snippet;
		preview: (f: AuditFilters) => Promise<number>;
		onChange: (f: AuditFilters) => void;
	} = $props();

	let open = $state(false);
	let draft: AuditFilters = $state({ who: null, record: null, range: { kind: 'week' } });
	let records = $state(false);
	let shows: number | undefined = $state();
	const unit = $derived(tab === 'files' ? 'file' : 'row');
	const base: DateRange = $derived(tab === 'files' ? { kind: 'all' } : { kind: 'week' });

	$effect(() => {
		if (open) {
			draft = { ...filters };
			records = false;
		}
	});
	$effect(() => {
		const f = draft;
		let live = true;
		void preview(f).then((n) => {
			if (live) shows = n;
		});
		return () => {
			live = false;
		};
	});

	const recordName = $derived(
		draft.record === null
			? 'Every record'
			: ([...(menus?.records ?? []), ...(menus?.everything ?? [])].find((r) => r.id === draft.record)?.label ??
					draft.record)
	);
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger
		class="vpill au-flt au-fpill"
		aria-label={`Filters, ${filters.who || filters.record ? 'some set' : 'none set'}`}
	>
		{@render pill()}
	</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim vscrim" />
		<Dialog.Content class="mp mp-sheet vsheet au-fsheet">
			<div class="mp-grabber" aria-hidden="true"></div>
			{#if records && menus}
				<div class="au-shh back">
					<button type="button" class="au-iconbtn" aria-label="Back to the filters" onclick={() => (records = false)}>
						<ChevronLeft class="lc" aria-hidden="true" />
					</button>
					<Dialog.Title class="mp-t3">Record</Dialog.Title>
				</div>
				<RecordChoices
					{menus}
					value={draft.record}
					sheet
					onChoose={(record: string | null) => {
						draft = { ...draft, record };
						records = false;
					}}
				/>
			{:else}
				<div class="au-shh">
					<Dialog.Title class="mp-t3">Filters</Dialog.Title>
					<button
						type="button"
						class="au-lnk au-lnk-b"
						onclick={() => {
							draft = { who: null, record: null, range: base };
						}}
					>
						Clear
					</button>
				</div>
				<div class="au-fsec">
					<span class="mp-foot mp-w6 mp-ink2" id="au-f-who">{tab === 'files' ? 'Sent by' : 'Made by'}</span>
					<div class="au-chips" role="group" aria-labelledby="au-f-who">
						{#each menus?.who ?? [] as w (w.id)}
							<button
								type="button"
								class="au-lchip"
								aria-pressed={(draft.who ?? '') === w.id}
								onclick={() => {
									draft = { ...draft, who: w.id || null };
								}}
							>
								{w.label}
							</button>
						{/each}
					</div>
				</div>
				<div class="au-fsec">
					<span class="mp-foot mp-w6 mp-ink2">Record</span>
					<button type="button" class="au-recrow" onclick={() => (records = true)}>
						<span>{recordName}</span><ChevronRight class="lc" aria-hidden="true" />
					</button>
				</div>
				<div class="au-fsec">
					<span class="mp-foot mp-w6 mp-ink2">Date</span>
					{#if menus}
						<DateChoices
							{menus}
							value={draft.range}
							chips
							onChoose={(range: DateRange) => {
								draft = { ...draft, range };
							}}
						/>
					{/if}
				</div>
				<button
					type="button"
					class="mp-btn mp-btn-primary au-show"
					onclick={() => {
						onChange(draft);
						open = false;
					}}
				>
					Show {shows === undefined ? `the ${unit}s` : counted(shows, unit)}
				</button>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

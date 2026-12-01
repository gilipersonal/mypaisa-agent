<script lang="ts">
	// The page's own bar (MA-184, 1a): a switch between two views, the filters and the count. From 600 px the three
	// filters are three pills of the header's own kind: what each filters, then what it is set to; a set filter has an
	// ink ring and a cross to clear it. Each opens a menu on paper under its pill: Esc closes it and puts the focus back
	// on the pill, the arrows move through its rows. Under 600 px they fold into one Filters pill, which carries the
	// number set, beside the range and the count; it opens a sheet.
	import { DropdownMenu, Popover } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import X from '@lucide/svelte/icons/x';
	import type { AuditFilters, DateRange, FilterMenus } from '#lib/api/audit.ts';
	import DateChoices from './DateChoices.svelte';
	import FiltersSheet from './FiltersSheet.svelte';
	import RecordChoices from './RecordChoices.svelte';
	import { rangeText, setCount, type AuditTab } from './view.ts';

	let {
		tab,
		filters,
		menus,
		count,
		short,
		compact,
		hideFilters = false,
		seg,
		preview,
		onChange
	}: {
		tab: AuditTab;
		filters: AuditFilters;
		/** Undefined while the page reads: the pills are there and usable from the first frame. */
		menus: FilterMenus | undefined;
		count: string | undefined;
		short: string | undefined;
		compact: boolean;
		/** A household with nothing yet: the filters wait until there is something to filter. */
		hideFilters?: boolean;
		seg: Snippet;
		/** How many the sheet's choices would show, for its Show button. */
		preview: (f: AuditFilters) => Promise<number>;
		onChange: (f: AuditFilters) => void;
	} = $props();

	const base: DateRange = $derived(tab === 'files' ? { kind: 'all' } : { kind: 'week' });
	const whoWord = $derived(tab === 'files' ? 'Sent by' : 'Made by');
	const whoName = $derived(
		filters.who === null ? 'Everyone' : (menus?.who.find((w) => w.id === filters.who)?.label ?? filters.who)
	);
	const recordName = $derived(
		filters.record === null
			? 'Every record'
			: ([...(menus?.records ?? []), ...(menus?.everything ?? [])].find((r) => r.id === filters.record)?.label ??
					filters.record)
	);
	const dateSet = $derived(filters.range.kind !== base.kind);
	let recordOpen = $state(false);
	let whoMenu: HTMLElement | null = $state(null);
	let dateOpen = $state(false);
</script>

{#snippet clear(label: string, reset: () => void)}
	<button type="button" class="au-clr" aria-label={`Clear ${label}`} onclick={reset}>
		<X class="lc" aria-hidden="true" />
	</button>
{/snippet}

<div class="au-abar">
	{@render seg()}
	{#if !hideFilters}
		{#if compact}
			<FiltersSheet {tab} {filters} {menus} {preview} {onChange}>
				{#snippet pill()}
					<ListFilter class="lc" aria-hidden="true" /><span>Filters</span>{#if setCount(filters, tab) > 0}<span
							class="au-n"
							aria-label={`${String(setCount(filters, tab))} set`}
						>
							{setCount(filters, tab)}
						</span>{/if}
				{/snippet}
			</FiltersSheet>
			<span class="au-cnt au-short" aria-live="polite">
				{#if short}{short}{:else}<span class="mp-skel au-skl-t" aria-hidden="true"></span>{/if}
			</span>
		{:else}
			<div class="au-frow">
				<span class="au-fgrp" class:set={filters.who !== null}>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger class="vpill au-flt" aria-label={`${whoWord}: ${whoName}. Change it`}>
							<span class="au-fl">{whoWord}</span><span>{whoName}</span>{#if filters.who === null}<ChevronDown
									class="lc chv"
									aria-hidden="true"
								/>{/if}
						</DropdownMenu.Trigger>
						<DropdownMenu.Portal>
							<DropdownMenu.Content
								class="mp vpop au-pop"
								align="start"
								sideOffset={8}
								aria-label={whoWord}
								bind:ref={whoMenu}
								onOpenAutoFocus={(e: Event) => {
									// it opens on the row in force, as the header's menus do
									const row = whoMenu?.querySelector<HTMLElement>('[aria-checked="true"]');
									if (!row) return;
									e.preventDefault();
									row.focus();
								}}
							>
								<div class="vm-h" aria-hidden="true">{menus?.whoHeading ?? whoWord}</div>
								<DropdownMenu.RadioGroup
									value={filters.who ?? ''}
									onValueChange={(v: string) => {
										onChange({ ...filters, who: v || null });
									}}
								>
									{#each menus?.who ?? [{ id: '', label: 'Everyone' }] as w (w.id)}
										<DropdownMenu.RadioItem class="vm-i" value={w.id}>
											{#snippet children({ checked })}
												<span class="vm-b">
													<span class="vm-t" class:au-strong={w.id === ''}>{w.label}</span>{#if w.sub}<span
															class="vm-s"
														>
															{w.sub}
														</span>{/if}
												</span>
												{#if w.count !== undefined}<span class="vm-code">{w.count}</span>{/if}
												{#if checked}<Check class="lc chk" aria-hidden="true" />{:else}<span
														class="chk"
														aria-hidden="true"
													></span>{/if}
											{/snippet}
										</DropdownMenu.RadioItem>
									{/each}
								</DropdownMenu.RadioGroup>
							</DropdownMenu.Content>
						</DropdownMenu.Portal>
					</DropdownMenu.Root>
					{#if filters.who !== null}{@render clear(whoWord, () => {
							onChange({ ...filters, who: null });
						})}{/if}
				</span>
				<span class="au-fgrp" class:set={filters.record !== null}>
					<Popover.Root bind:open={recordOpen}>
						<Popover.Trigger class="vpill au-flt" aria-label={`Record: ${recordName}. Change it`}>
							<span class="au-fl">Record</span><span class="au-fv">
								{recordName}
							</span>{#if filters.record === null}<ChevronDown class="lc chv" aria-hidden="true" />{/if}
						</Popover.Trigger>
						<Popover.Portal>
							<Popover.Content class="mp vpop au-pop au-pop-w" align="start" sideOffset={8} aria-label="Record">
								{#if menus}
									<RecordChoices
										{menus}
										value={filters.record}
										onChoose={(record: string | null) => {
											recordOpen = false;
											onChange({ ...filters, record });
										}}
									/>
								{/if}
							</Popover.Content>
						</Popover.Portal>
					</Popover.Root>
					{#if filters.record !== null}{@render clear('Record', () => {
							onChange({ ...filters, record: null });
						})}{/if}
				</span>
				<span class="au-fgrp" class:set={dateSet}>
					<Popover.Root bind:open={dateOpen}>
						<Popover.Trigger class="vpill au-flt" aria-label={`Date: ${rangeText(filters.range)}. Change it`}>
							<span class="au-fl">Date</span><span>{rangeText(filters.range)}</span>{#if !dateSet}<ChevronDown
									class="lc chv"
									aria-hidden="true"
								/>{/if}
						</Popover.Trigger>
						<Popover.Portal>
							<Popover.Content class="mp vpop au-pop au-pop-w" align="start" sideOffset={8} aria-label="Date">
								{#if menus}
									<DateChoices
										{menus}
										value={filters.range}
										onChoose={(range: DateRange) => {
											dateOpen = false;
											onChange({ ...filters, range });
										}}
									/>
								{/if}
							</Popover.Content>
						</Popover.Portal>
					</Popover.Root>
					{#if dateSet}{@render clear('Date', () => {
							onChange({ ...filters, range: base });
						})}{/if}
				</span>
			</div>
			<span class="au-cnt" aria-live="polite">
				{#if count}{count}{:else}<span class="mp-skel au-skl-t" aria-hidden="true"></span>{/if}
			</span>
		{/if}
	{:else}
		<span class="au-cnt">{count ?? ''}</span>
	{/if}
</div>

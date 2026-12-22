<script lang="ts">
	// What moved net worth (MA-95; board MA-95 b 2b, the parts ranked): the month's change, then the parts the attribution
	// engine splits it into, largest first, each with a bar from no change (a fall points left), its figure with ▲ or ▼
	// and "added" or "took off", so colour is never the only signal. A part's row opens the records behind it in place, past
	// five the first three and the rest over the page (MA-465); each record opens its page. The parts with nothing in them share one quiet line, the ruled total adds them up, Why?
	// puts its question in the chat's composer, never sent (MA-80), and Technical shows the engine's working. Before the first prices only the parts that need
	// none show, and no total; on the first day of a month the month before, closed, is one tap away. Nothing is edited
	// here. With Hide amounts on every amount is the mask; the bars stay.
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed, keptCount } from '#lib/components/lists/paging.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Moved, MovedRecord } from '#lib/wealth/overview.ts';
	import { figText, pc } from './text.ts';
	import Words from './Words.svelte';
	import '../charts/charts.css';
	import './cards.css';

	let { moved }: { moved: Moved } = $props();
	const privacy = usePrivacy();
	const shell = useShell();
	const uid = $props.id();

	let open = $state<string | undefined>();
	let technical = $state(false);
	let previous = $state(false);
</script>

{#snippet recordRows(rows: readonly MovedRecord[])}
	{#each rows as r (r.id)}
		<a class="g-rec" href={resolve(r.href)}>
			<span class="g-recn">
				<span class="mp-sub">{r.name}</span>
				<span class="mp-foot mp-ink2"><Words parts={r.note} /></span>
			</span>
			<span class="mp-sub mp-w6 mp-num nowrap" class:g-up={r.up} class:g-dn={!r.up}>
				{figText(r.fig, privacy.on)}
			</span>
			<ChevronRight class="lc lc-s chv" aria-hidden="true" />
		</a>
	{/each}
{/snippet}

{#snippet body(m: Moved, key: string)}
	{#if m.head}
		<div class="g-head">
			<span class="g-big mp-num" class:g-up={m.head.up} class:g-dn={!m.head.up}>{figText(m.head.fig, privacy.on)}</span>
			<span class="mp-sub mp-ink2 pp"><Words parts={m.head.line} /></span>
		</div>
	{:else if m.wait}
		<div class="g-head">
			<span class="g-wait">{m.wait.title}</span>
			<span class="mp-sub mp-ink2 pp">{m.wait.text}</span>
		</div>
	{/if}
	<div class="gp">
		{#each m.parts as p, i (p.id)}
			{#if p.fig}
				{@const id = `${key}-${p.id}`}
				<button
					type="button"
					class="gp-row"
					class:on={open === id}
					aria-expanded={open === id}
					aria-controls="{uid}-{id}"
					data-testid={TestIDs.homeMovedPart}
					onclick={() => (open = open === id ? undefined : id)}
				>
					<span class="gp-n">
						<span class="mp-sub mp-w6">{p.label}</span>
						<span class="mp-foot mp-ink2"><Words parts={p.note} /></span>
					</span>
					<span class="gp-bar" role="img" aria-label={p.aria}>
						{#if p.bar}
							<i
								class="gp-fill"
								class:up={p.up}
								class:dn={!p.up}
								style:left={pc(p.bar.from)}
								style:width={pc(p.bar.width)}
								style:transform-origin={p.up ? '0 50%' : '100% 50%'}
								style:--i={i}
							></i>
							<i class="gp-axis" style:left={pc(p.bar.axis)}></i>
						{/if}
					</span>
					<span class="rv">
						<span class="mp-sub mp-w6 mp-num nowrap" class:g-up={p.up} class:g-dn={!p.up}>
							{figText(p.fig, privacy.on)}
						</span>
						<span class="mp-foot mp-ink2 nowrap">{p.verb}</span>
					</span>
					<ChevronDown class="lc chv{open === id ? ' up' : ''}" aria-hidden="true" />
				</button>
				{#if open === id}
					<div class="g-recs" id="{uid}-{id}" role="group" aria-label="{p.label}, the records behind it">
						{@render recordRows(p.records.slice(0, keptCount(p.records.length)))}
						{#if p.records.length > keptCount(p.records.length)}
							<ShowAll
								title={p.label}
								noun="records"
								groups={headed(p.records, (r) => (r.up ? 'Added' : 'Took off'))}
								rows={recordRows}
							/>
						{/if}
						<p class="pp mp-foot mp-ink2">{p.recordsNote}</p>
					</div>
				{/if}
			{:else}
				<div class="gp-row gp-wait">
					<span class="gp-n">
						<span class="mp-sub mp-w6">{p.label}</span>
						<span class="mp-foot mp-ink2"><Words parts={p.note} /></span>
					</span>
					<span class="gp-bar" role="img" aria-label={p.aria}><i class="gp-none"></i></span>
					<span class="rv">
						<span class="mp-sub mp-w6">Not yet</span>
						<span class="mp-foot mp-ink2 nowrap">{p.verb}</span>
					</span>
					<span aria-hidden="true"></span>
				</div>
			{/if}
		{/each}
	</div>
	{#if m.zero}
		<div class="g-zero">
			<span class="mp-foot mp-ink2">{m.zero.text}</span>
			<span class="mp-foot mp-num g-zv">{figText(m.zero.fig, privacy.on)}</span>
		</div>
	{/if}
	{#if m.total}
		<div class="gp-tot">
			<span class="g-totn">
				<span class="mp-hl">Net change</span>
				<span class="mp-foot mp-ink2">the parts above, added</span>
			</span>
			<span class="g-tv mp-num" class:g-up={m.total.up} class:g-dn={!m.total.up}>
				{figText(m.total.fig, privacy.on)}
			</span>
		</div>
	{/if}
	{#if m.technical && technical}
		<div class="g-tech" id="{uid}-tech-{key}">
			<p class="pp mp-foot mp-ink2">{m.technical.lead}</p>
			<div class="g-mono">
				<span>{m.technical.head}</span>
				{#each m.technical.rows as row (row.key)}
					<span>{row.key.padEnd(9, ' ')}<Words parts={row.value} /></span>
				{/each}
			</div>
		</div>
	{/if}
	{#if m.why !== undefined || m.technical}
		<div class="btnrow">
			{#if m.why}
				{@const why = m.why}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					data-testid={TestIDs.homeMovedWhy}
					onclick={() => {
						shell.compose(why, 'Home');
					}}
				>
					<MessageCircle class="lc lc-s" aria-hidden="true" />Why?
				</button>
			{/if}
			{#if m.technical}
				<button
					type="button"
					class="mp-btn mp-btn-plain mp-btn-small g-techbtn"
					aria-expanded={technical}
					aria-controls="{uid}-tech-{key}"
					data-testid={TestIDs.homeMovedTechnical}
					onclick={() => (technical = !technical)}
				>
					Technical<ChevronDown class="lc lc-s chv{technical ? ' up' : ''}" aria-hidden="true" />
				</button>
			{/if}
		</div>
	{/if}
{/snippet}

<section class="mp-card cpad gcard" aria-labelledby="{uid}-title" data-testid={TestIDs.homeMoved}>
	<div class="ctl">
		<h2 id="{uid}-title" class="mp-hl ttl">{moved.title}</h2>
		<span class="mp-foot mp-ink2">{moved.aside}</span>
	</div>
	{#if moved.previous}
		{@const before = moved.previous}
		{@render body(moved, 'now')}
		<div class="gp">
			<button
				type="button"
				class="gp-row g-prev"
				class:on={previous}
				aria-expanded={previous}
				aria-controls="{uid}-previous"
				onclick={() => (previous = !previous)}
			>
				<span class="gp-n">
					<span class="mp-sub mp-w6">{before.label}</span>
					<span class="mp-foot mp-ink2">{before.note}</span>
				</span>
				<span class="mp-sub mp-w6 nowrap">Its parts</span>
				<ChevronRight class="lc chv{previous ? ' down' : ''}" aria-hidden="true" />
			</button>
		</div>
		{#if previous}
			<div class="g-before" id="{uid}-previous">
				<span class="mp-foot mp-ink2">{before.moved.aside}</span>
				{@render body(before.moved, 'before')}
			</div>
		{/if}
	{:else}
		{@render body(moved, 'now')}
	{/if}
</section>

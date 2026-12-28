<script lang="ts">
	// What a tile at the foot of an asset's page opens over it (MA-489, 1a): its events with every payment, what is not on
	// record yet with a pencil each, its files, what to know, and any part of the record the picture does not say again. A
	// row is corrected in its place, by the one editor the sheet holds.
	import type { Snippet } from 'svelte';
	import Eye from '@lucide/svelte/icons/eye';
	import Lock from '@lucide/svelte/icons/lock';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Pencil from '@lucide/svelte/icons/pencil';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { FileRow, RecordEdit } from '#lib/wealth/records.ts';
	import type { GapAsk } from '#lib/wealth/trail.ts';
	import Bits from '../Bits.svelte';
	import DatedRows from '../DatedRows.svelte';
	import History from '../History.svelte';
	import Inside from '../Inside.svelte';
	import { detailsFoot } from '../key-details.svelte.ts';
	import Money from '../Money.svelte';
	import Returns from '../Returns.svelte';
	import SheetTrail from '../SheetTrail.svelte';
	import WentIn from '../WentIn.svelte';
	import { hush, type Over, type Parts } from './page.ts';

	let {
		what,
		parts,
		asks,
		uid,
		editing,
		masked,
		keeps,
		onEdit,
		onSay,
		editor,
		after,
		files,
		ledger
	}: {
		what: Over;
		parts: Parts;
		asks: readonly GapAsk[];
		uid: string;
		editing: string | undefined;
		masked: boolean;
		/** The details' fields, whose saved line shows here while this is open. */
		keeps: readonly string[];
		onEdit: (field: string) => void;
		/** Opens the chat with an ask. */
		onSay: (ask: string) => void;
		editor: Snippet<[RecordEdit]>;
		after: Snippet<[readonly string[]]>;
		files: Snippet<[readonly FileRow[]]>;
		/** The record's payments and balances, each with its pencils. */
		ledger: Snippet;
	} = $props();
</script>

{#if what.kind === 'note'}
	<p class="mp-hl m-0">{what.note.title}</p>
	<p class="mp-sub pp"><Bits bits={what.note.text} /></p>
{:else if what.kind === 'asks'}
	<ul class="pg-list">
		{#each asks as a (a.title)}
			<li>
				<button
					type="button"
					class="pg-li"
					title="Opens the chat"
					onclick={() => {
						onSay(a.ask);
					}}
				>
					<span><b>{a.title}</b><span class="mp-foot mp-ink2">{a.note}</span></span>
					<span class="pg-do"><MessageCircle class="lc lc-s" aria-hidden="true" />Say it</span>
				</button>
			</li>
		{/each}
	</ul>
	<p class="mp-foot mp-ink2 pp">Each opens the chat. Nothing is added on this page.</p>
{:else if what.kind === 'missing' && parts.details}
	<ul class="pg-list">
		{#each parts.details.off as r (r.id)}
			<li>
				{#if r.edit && editing === r.edit.field}
					{@render editor(r.edit)}
				{:else if r.edit}
					{@const field = r.edit.field}
					<button
						id="{uid}-e-{field}"
						type="button"
						class="pg-li"
						data-testid={TestIDs.keyDetailEdit}
						onclick={() => {
							onEdit(field);
						}}
					>
						<span>{r.label}</span>
						<span class="pg-do"><Pencil class="lc lc-s" aria-hidden="true" />Add</span>
					</button>
				{:else}
					<div class="pg-li"><span>{r.label}</span><span class="mp-foot mp-ink2">Not on record</span></div>
				{/if}
			</li>
		{:else}
			<li class="mp-sub">Every detail is on record.</li>
		{/each}
	</ul>
	<div class="pg-keep">{@render after(keeps)}</div>
	{@const under = detailsFoot(parts.details.foot, parts.details.on, masked)}
	{#if under}
		<p class="ftn mp-foot mp-ink2 pp"><Eye class="lc" aria-hidden="true" /><span>{under.text}</span></p>
	{/if}
{:else if what.kind === 'events' && parts.events}
	{@const { rows, history, foot } = parts.events.section}
	<DatedRows rows={masked ? hush(rows) : rows} />
	{#if history}<History {history} uid="{uid}-h{parts.events.index}" />{/if}
	{#if foot}<p class="mp-foot mp-ink2 pp">{foot}</p>{/if}
{:else if what.kind === 'files' && parts.files}
	{@const { rows, empty } = parts.files.section}
	{#if rows.length > 0}
		<div>{@render files(rows)}</div>
		{#if parts.details?.from}
			<p class="mp-foot mp-ink2 pp">The key details were read from {parts.details.from}.</p>
		{/if}
		<p class="ftn mp-foot mp-ink2 pp">
			<Lock class="lc" aria-hidden="true" /><span>
				A file opens with a link that works for five minutes, and the opening is logged.
			</span>
		</p>
	{:else}
		<p class="mp-sub pp">{empty}</p>
	{/if}
{:else if what.kind === 'returns' && parts.returns}
	<div class="pg-in">
		<Returns section={parts.returns.section} {uid} {editing} {onEdit} {editor} {after} />
	</div>
{:else if what.kind === 'ledger'}
	<div class="pg-in">{@render ledger()}</div>
{:else if what.kind === 'inside' && parts.inside}
	<div class="pg-in"><Inside section={parts.inside.section} id="{uid}-s{parts.inside.index}" /></div>
{:else if what.kind === 'went_in' && parts.wentIn}
	<div class="pg-in"><WentIn section={parts.wentIn.section} id="{uid}-s{parts.wentIn.index}" /></div>
{:else if what.kind === 'others'}
	<ul class="pg-list">
		{#each parts.others as s (s.id)}
			<li>
				{#if s.edit && editing === s.edit.field}
					{@render editor(s.edit)}
				{:else if s.edit}
					{@const field = s.edit.field}
					<div class="pg-li">
						<span>{s.label}</span>
						<EditFigure
							id="{uid}-e-{field}"
							label="Correct {s.label}"
							open={false}
							onclick={() => {
								onEdit(field);
							}}
						>
							{#if s.fig}<Money fig={s.fig} />{:else}{s.text}{/if}
						</EditFigure>
					</div>
				{/if}
				{#if s.edit}<div class="pg-keep">{@render after([s.edit.field])}</div>{/if}
			</li>
		{/each}
	</ul>
{:else if what.kind === 'trail' && parts.trail}
	{@const { whatIf: _tried, ...steps } = parts.trail}
	<div class="pg-in"><SheetTrail trail={steps} id="{uid}-trail" /></div>
{/if}

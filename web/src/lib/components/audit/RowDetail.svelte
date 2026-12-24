<script lang="ts">
	// One row's whole story (MA-184, 1a): what it was before and after, who, when and through what, the chain, the run
	// that made it and the file behind it, with Open. Audit only reads: no Save, no Add, no delete on any row, for an
	// admin or a member. It has the page to itself (MA-473): on two sides, with the way back over
	// its name, from 900 px of page; under that the page's head names it.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Clock from '@lucide/svelte/icons/clock';
	import Eye from '@lucide/svelte/icons/eye';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import ShieldX from '@lucide/svelte/icons/shield-x';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trash from '@lucide/svelte/icons/trash';
	import { resolve } from '$app/paths';
	import type { RowDetail } from '#lib/api/audit.ts';
	import TwoSides from '#lib/components/shell/TwoSides.svelte';
	import BackLink from './BackLink.svelte';
	import FileTile from './FileTile.svelte';
	import Said from './Said.svelte';
	import { shellIfAny } from '#lib/components/shell/actions.ts';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		detail,
		wide = false,
		back,
		onOpen
	}: {
		detail: RowDetail;
		/** The page has room for two sides: the card then names what it shows, with the way back over it. Without, the
		 * page's own head does. */
		wide?: boolean;
		back?: { href: string; label: string } | undefined;
		onOpen: (file: string, opener: HTMLElement) => void;
	} = $props();
	// MA-309: Audit only reads; an admin's restore is drafted in the chat, still a card, Confirm and the second check
	const shell = shellIfAny();
</script>

{#snippet changed()}
	{#if detail.deleted}
		<section><p class="au-fnote pp"><Trash class="lc" aria-hidden="true" /><span>{detail.deleted}</span></p></section>
	{/if}
	{#if detail.fields.length}
		<section>
			<div class="au-bag" class:many={detail.fields.length > 2} role="table" aria-label="Before and after">
				<div class="au-bag-r" role="row">
					<span class="h" role="columnheader">What</span><span class="h" role="columnheader">Before</span><span
						class="h"
						role="columnheader"
					>
						After
					</span>
				</div>
				{#each detail.fields as f (f.field)}
					<div class="au-bag-r" role="row">
						<span class="c f" role="rowheader">{f.field}</span><span class="c b" role="cell">
							<Said words={[f.before]} />
						</span><span class="c a" role="cell"><span class="sr-only">became </span><Said words={[f.after]} /></span>
					</div>
				{/each}
			</div>
			{#if detail.note}<p class="mp-foot mp-ink2 pp"><Said words={detail.note} /></p>{/if}
		</section>
	{/if}
{/snippet}

{#snippet facts()}
	<section>
		<div class="au-kvs">
			{#each detail.facts as f (f.label)}
				<div class="au-kvr">
					<span>{f.label}</span>
					<span class:au-code={f.code} class:au-badv={f.bad}>
						{#if f.bad}<ShieldX class="lc" aria-hidden="true" />{/if}{f.value}
					</span>
				</div>
			{/each}
		</div>
	</section>
	<section>
		{#if 'id' in detail.run}
			<div class="au-shd">
				<span class="mp-sub mp-w6">{detail.run.title}</span>
				<a class="au-lnk" href={resolve(`/activity?run=${detail.run.id}`)}>
					Open the run<ChevronRight class="lc" aria-hidden="true" />
				</a>
			</div>
			<span class="mp-foot mp-ink2"><Said words={detail.run.line} /></span>
			{#if detail.run.tools}<span class="au-tl">{detail.run.tools}</span>{/if}
		{:else}
			<span class="mp-sub mp-w6">{detail.run.title}</span>
			<span class="mp-foot mp-ink2 pp">{detail.run.gone}</span>
		{/if}
	</section>
{/snippet}

{#snippet file()}
	<section>
		{#if detail.file}
			{@const file = detail.file}
			<div class="au-ftile">
				<FileTile tile={file.tile} picture={file.picture} />
				<div class="au-fbody">
					<span class="au-fnm">{file.name}</span>
					<span class="mp-foot mp-ink2">{file.facts}</span>
					<span class="mp-foot mp-ink2">{file.sent}</span>
				</div>
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					aria-haspopup="dialog"
					onclick={(e: MouseEvent) => {
						onOpen(file.id, e.currentTarget as HTMLElement);
					}}
				>
					<Eye class="lc" aria-hidden="true" />Open<span class="sr-only"> {file.name}</span>
				</button>
			</div>
			<p class="au-fnote pp">
				<Clock class="lc" aria-hidden="true" /><span>
					Opens through a link that lasts five minutes, made only after your role is checked. Each opening is itself a
					row here.
				</span>
			</p>
		{:else if detail.noFile}
			<p class="au-fnote pp"><Paperclip class="lc" aria-hidden="true" /><span>{detail.noFile}</span></p>
		{/if}
	</section>
{/snippet}

{#snippet restore()}
	{#if detail.restore && shell}
		{@const words = detail.restore}
		<section>
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				data-testid={TestIDs.auditRestore}
				onclick={() => {
					shell.compose(words, 'Audit');
				}}
			>
				<RotateCcw class="lc" aria-hidden="true" />Restore it in the chat
			</button>
			<p class="mp-foot mp-ink2 pp">
				For admins: opens the chat with “{words}” drafted, still a card, Confirm and the second check.
			</p>
		</section>
	{/if}
{/snippet}

<article class="mp-card au-insp" aria-label="The chosen change">
	{#if wide}
		<section>
			{#if back}
				<BackLink to={back} />
			{/if}
			<div class="au-shd">
				<h2 class="mp-t3 au-ttl">{detail.heading}</h2>
				<span class="mp-foot mp-ink2 nowrap">Row #{detail.id}</span>
			</div>
			<p class="mp-foot mp-ink2 pp au-about">{detail.about}</p>
		</section>
		<TwoSides>
			{#snippet left()}
				{@render changed()}
				{@render file()}
				{@render restore()}
			{/snippet}
			{#snippet right()}{@render facts()}{/snippet}
		</TwoSides>
	{:else}
		{@render changed()}
		{@render facts()}
		{@render file()}
		{@render restore()}
	{/if}
</article>

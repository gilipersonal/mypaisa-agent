<script lang="ts">
	// About this photo, or this file (MA-148, board Web v4 · A file opened, A): beside the stage from 600 px, under it
	// on a phone. What it gave the record (MA-463), once it is not covered. Sent by, Kept, Type, Size and With in a list (a one-line summary on a phone), the five minutes in plain
	// words, then Download and Close. Download waits while the file is opening, could not be opened or is covered: it
	// stays a button that takes the focus (never disabled) and says so. Each press asks the api again, a logged opening.
	import Clock from '@lucide/svelte/icons/clock';
	import Check from '@lucide/svelte/icons/check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Download from '@lucide/svelte/icons/download';
	import { TestIDs } from '#lib/test-ids.ts';
	import Bits from './Bits.svelte';
	import { clockLabel, keptLabel, sizeLabel, typeLabel } from './file-facts.ts';
	import type { FileViewerState } from './viewer.svelte.ts';

	let {
		viewer,
		hidden,
		onclose
	}: {
		viewer: FileViewerState;
		/** Hide amounts is on. */
		hidden: boolean;
		onclose: () => void;
	} = $props();

	const uid = $props.id();
	const link = $derived(viewer.link);
	const record = $derived(viewer.file?.record ?? '');
	const opened = $derived(viewer.openedAt ? clockLabel(viewer.openedAt) : undefined);
	const covered = $derived(viewer.phase === 'open' && viewer.covered(hidden));
	const ready = $derived(viewer.phase === 'open' && !covered);
	const type = $derived(link ? typeLabel(link.mime, viewer.pages) : undefined);

	const note = $derived.by(() => {
		if (viewer.phase === 'opening')
			return 'The opening is logged in Audit before the link exists. The link then works for five minutes.';
		if (viewer.phase === 'failed')
			return opened
				? `The opening was logged at ${opened}, but the file could not be shown. Try again asks for a new link.`
				: 'Nothing was opened. Try again asks for a new link.';
		if (covered) return `Nothing is shown until you ask; the opening was logged at ${opened ?? ''}.`;
		return `Opened at ${opened ?? ''}, and the opening is logged in Audit. Its link works for five minutes; after that what is on screen stays until you close it.`;
	});
	const waits = $derived(
		viewer.phase === 'opening'
			? 'Download waits until the file is open.'
			: viewer.phase === 'failed'
				? 'Download waits until the file opens.'
				: 'Download waits until you show the file.'
	);
</script>

{#snippet fact(label: string, value: string | undefined)}
	<div>
		<dt class="mp-foot mp-ink2">{label}</dt>
		<dd class="mp-sub">
			{#if value !== undefined}{value}{:else}<span class="mp-skel fo-skv" aria-hidden="true"></span><span
					class="sr-only"
				>
					not known yet
				</span>{/if}
		</dd>
	</div>
{/snippet}

<div class="fo-side">
	<span class="mp-hl fo-abt">{viewer.photo ? 'About this photo' : 'About this file'}</span>
	{#if viewer.phase !== 'failed' || link}
		<dl class="fo-dl">
			{@render fact('Sent by', link?.sentBy)}
			{@render fact('Kept', link ? keptLabel(link.sentAt) : undefined)}
			{@render fact('Type', type)}
			{@render fact('Size', link ? sizeLabel(link.size) : undefined)}
			{@render fact('With', record)}
		</dl>
	{:else}
		<dl class="fo-dl">{@render fact('With', record)}</dl>
	{/if}
	{#if link}
		<p class="mp-foot mp-ink2 pp fo-meta">
			Sent by {link.sentBy} · kept {keptLabel(link.sentAt, false)} · {type} · {sizeLabel(link.size)}
		</p>
	{/if}
	{#if viewer.file?.gave && !covered}
		<p class="fo-gave"><Check class="lc" aria-hidden="true" /><span><Bits bits={viewer.file.gave} /></span></p>
	{/if}
	<div class="fo-note">
		<Clock class="lc" aria-hidden="true" />
		<span class="mp-foot">{note}</span>
	</div>
	<div class="fo-acts">
		<button
			type="button"
			class="mp-btn mp-btn-small fo-btn"
			data-testid={TestIDs.fileViewerDownload}
			aria-disabled={ready ? undefined : 'true'}
			aria-busy={viewer.downloading || undefined}
			aria-describedby={ready ? undefined : `${uid}-w`}
			onclick={() => void viewer.download(hidden)}
		>
			<Download class="lc lc-s" aria-hidden="true" />{viewer.downloading ? 'Downloading…' : 'Download'}
		</button>
		<button type="button" class="mp-btn mp-btn-small fo-btn" onclick={onclose}>Close</button>
	</div>
	{#if !ready}<span id="{uid}-w" class="sr-only">{waits}</span>{/if}
	{#if viewer.downloadRefusal}
		<p class="cx-warn pp" role="alert">
			<CircleX class="lc" aria-hidden="true" /><span>{viewer.downloadRefusal}</span>
		</p>
	{/if}
</div>

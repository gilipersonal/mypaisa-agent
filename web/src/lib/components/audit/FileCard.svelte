<script lang="ts">
	// The chosen file (MA-184, 1a, Browser · Files, a file chosen): its first page, who sent it, when and where it was
	// kept, what it fed, and every opening, each its own row. Open asks for a five-minute link and shows the file in the
	// viewer over the page. From 900 px of page its first page stands at the left, its story at the right (MA-473). MA-37 (cdraw): a member's file kept and not read says so, and offers an admin, and only an
	// admin, Read it into a card, which opens the chat with a card from it.
	import BookOpenText from '@lucide/svelte/icons/book-open-text';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Clock from '@lucide/svelte/icons/clock';
	import Eye from '@lucide/svelte/icons/eye';
	import { resolve } from '$app/paths';
	import type { FileDetail } from '#lib/api/audit.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import TwoSides from '#lib/components/shell/TwoSides.svelte';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import BackLink from './BackLink.svelte';
	import FileTile from './FileTile.svelte';

	let {
		file,
		wide = false,
		back,
		onOpen,
		onRead
	}: {
		file: FileDetail;
		/** The page has room for two sides: the card then names what it shows, with the way back over it. Without, the
		 * page's own head does. */
		wide?: boolean;
		back?: { href: string; label: string } | undefined;
		onOpen: (file: string, opener: HTMLElement) => void;
		/** MA-37: Read it into a card, an admin's act. */
		onRead?: (file: string) => void;
	} = $props();
	const privacy = usePrivacy();
</script>

{#snippet firstPage()}
	{#if file.pages[0]}
		<section class="au-pvw" aria-hidden="true">
			<img class="au-pvimg" class:pic={file.picture} src={file.pages[0]} alt="" />
		</section>
	{:else}
		<section>
			<div class="au-nopv">
				<FileTile tile={file.tile} picture={file.picture} />
				<span class="mp-foot mp-ink2">
					{file.shape ? `${file.shape} · ` : ''}a {file.tile === 'XLSX' ? 'spreadsheet' : 'file'} can’t be shown here; Open
					offers Download.
				</span>
			</div>
		</section>
	{/if}
{/snippet}

{#snippet story()}
	<section>
		<div class="au-kvs">
			{#each file.facts2 as f (f.label)}
				<div class="au-kvr"><span>{f.label}</span><span>{f.value}</span></div>
			{/each}
		</div>
	</section>
	<section>
		<div class="au-shd">
			<span class="mp-sub mp-w6">{file.fed.title}</span>
			{#if file.fed.row}
				<a class="au-lnk" href={resolve(`/audit?row=${String(file.fed.row)}`)}>
					Open the change<ChevronRight class="lc" aria-hidden="true" />
				</a>
			{/if}
		</div>
		{#if file.fed.row}
			<div class="au-xrow au-xrow-p">
				<span>{maskAmounts(file.fed.text, privacy.on)}</span><span>#{file.fed.row}</span>
			</div>
		{:else}
			<p class="mp-sub mp-ink2 pp">{file.fed.text}</p>
		{/if}
		{#if file.unread}
			<p class="mp-foot mp-ink2 pp">{file.unread.text}</p>
			{#if file.unread.canRead && onRead}
				<button
					type="button"
					class="mp-btn mp-btn-primary mp-btn-small min-h-11"
					data-testid={TestIDs.auditFileRead}
					onclick={() => {
						onRead(file.id);
					}}
				>
					<BookOpenText class="lc" aria-hidden="true" />Read it into a card
				</button>
				<p class="mp-foot mp-ink2 pp">
					The chat opens with a card from this file. Nothing is saved until you tap Confirm.
				</p>
			{/if}
		{/if}
	</section>
	<section>
		<div class="au-shd">
			<span class="mp-sub mp-w6">{file.openingsTitle}</span>
			<span class="mp-foot mp-ink2">each opening is a row</span>
		</div>
		{#if file.openings.length}
			<div class="au-xrows">
				{#each file.openings as o (o.row)}
					<div class="au-xrow au-xrow-p"><span>{o.text}</span><span>#{o.row}</span></div>
				{/each}
			</div>
		{/if}
		<p class="au-fnote pp">
			<Clock class="lc" aria-hidden="true" /><span>
				Open makes a link that lasts five minutes, only after your role is checked.
			</span>
		</p>
	</section>
{/snippet}

<article class="mp-card au-insp" aria-label="The chosen file">
	<section>
		{#if wide && back}
			<BackLink to={back} />
		{/if}
		<div class="au-shd au-fhd">
			{#if wide}<h2 class="mp-t3 au-ttl au-fnmw">{file.name}</h2>{:else}<span class="au-ftile au-solo-ft">
					<FileTile tile={file.tile} picture={file.picture} /><span class="au-fbody">
						<span class="mp-foot mp-ink2">{file.facts}</span><span class="mp-foot mp-ink2">{file.sent}</span>
					</span>
				</span>{/if}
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
		{#if wide}<p class="mp-foot mp-ink2 pp au-about">{file.facts}</p>{/if}
	</section>
	{#if wide}
		<TwoSides>
			{#snippet left()}{@render firstPage()}{/snippet}
			{#snippet right()}{@render story()}{/snippet}
		</TwoSides>
	{:else}
		{@render firstPage()}
		{@render story()}
	{/if}
</article>

<script lang="ts">
	// The chosen file (MA-184, 1a, Browser · Files, a file chosen): its first page, who sent it, when and where it was
	// kept, what it fed, and every opening, each its own row. Open asks for a five-minute link and shows the file in the
	// viewer over the page.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Clock from '@lucide/svelte/icons/clock';
	import Eye from '@lucide/svelte/icons/eye';
	import { resolve } from '$app/paths';
	import type { FileDetail } from '#lib/api/audit.ts';
	import FileTile from './FileTile.svelte';

	let {
		file,
		solo = false,
		onOpen
	}: { file: FileDetail; solo?: boolean; onOpen: (file: string, opener: HTMLElement) => void } = $props();
</script>

<aside class="mp-card au-insp" class:solo aria-label="The chosen file">
	<section>
		<div class="au-shd au-fhd">
			{#if !solo}<h2 class="mp-t3 au-ttl au-fnmw">{file.name}</h2>{:else}<span class="au-ftile au-solo-ft">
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
		{#if !solo}<p class="mp-foot mp-ink2 pp au-about">{file.facts}</p>{/if}
	</section>
	{#if file.pages[0]}
		<section class="au-pvw" aria-hidden="true">
			<img class="au-pvimg" class:pic={file.picture} src={file.pages[0]} alt="" />
		</section>
	{:else}
		<section>
			<div class="au-nopv">
				<FileTile tile={file.tile} picture={file.picture} />
				<span class="mp-foot mp-ink2">
					{file.shape} · a {file.tile === 'XLSX' ? 'spreadsheet' : 'file'} can’t be shown here; Open offers Download.
				</span>
			</div>
		</section>
	{/if}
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
			<div class="au-xrow au-xrow-p"><span>{file.fed.text}</span><span>#{file.fed.row}</span></div>
		{:else}
			<p class="mp-sub mp-ink2 pp">{file.fed.text}</p>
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
</aside>

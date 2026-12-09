<script lang="ts">
	// Files (MA-184, 1a; MA-381, option a): every file a member sent, newest first, in days, each with the change it fed.
	// Today is open and every day before it is one line naming its files. The same keys as Audit's list: Return on the
	// chosen file opens it.
	import Eye from '@lucide/svelte/icons/eye';
	import type { DayGroup, FileItem } from '#lib/api/audit.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import DayList from './DayList.svelte';
	import FileTile from './FileTile.svelte';
	import { filesLine } from './fold.ts';

	let {
		days,
		chosen,
		split,
		cap,
		onChoose,
		onEnter
	}: {
		days: readonly DayGroup<FileItem>[];
		chosen: string | null;
		split: boolean;
		cap: number;
		onChoose: (id: string) => void;
		onEnter: (id: string) => void;
	} = $props();
	const privacy = usePrivacy();
</script>

{#snippet row(f: FileItem)}
	<FileTile tile={f.tile} picture={f.picture} />
	<span class="au-mn">
		<span class="mp-sub mp-w6 au-nm">{f.name}</span>
		<span class="mp-foot mp-ink2">{f.line}</span>
		<!-- MA-37: what a file fed can name an amount ("valued at £428,000"): masked under Hide amounts -->
		<span class="mp-foot mp-ink2">{maskAmounts(f.fed, privacy.on)}</span>
	</span>
	<span class="au-rt">
		{#if f.opened}
			<span class="mp-chip chip-s mp-neutral au-how"><Eye class="lc" aria-hidden="true" />{f.opened}</span>
		{/if}
	</span>
{/snippet}

<DayList
	{days}
	label="Files"
	unit="file"
	idOf={(f: FileItem) => f.id}
	{chosen}
	{split}
	{cap}
	line={filesLine}
	rowClass="au-frow"
	{row}
	{onChoose}
	{onEnter}
/>

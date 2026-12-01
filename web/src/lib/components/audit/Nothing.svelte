<script lang="ts">
	// Nothing to show (MA-184, board 7): one card, said plainly, with the way on. It takes the place of both columns:
	// an empty detail beside an empty list would say nothing.
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import SearchX from '@lucide/svelte/icons/search-x';
	import type { DateRange, Nothing } from '#lib/api/audit.ts';

	let {
		nothing,
		files = false,
		onWiden,
		onClear,
		onChat
	}: {
		nothing: Nothing;
		files?: boolean;
		onWiden: (range: DateRange) => void;
		onClear: () => void;
		onChat: () => void;
	} = $props();
</script>

<div class="mp-card au-estate" role="status">
	<span class="mp-icontile mp-neutral" aria-hidden="true">
		{#if nothing.kind === 'filtered'}<SearchX class="lc lc-s" />{:else if files}<FolderOpen
				class="lc lc-s"
			/>{:else}<ClipboardCheck class="lc lc-s" />{/if}
	</span>
	<div class="au-es-t">
		<h2 class="mp-hl">{nothing.title}</h2>
		<p class="mp-sub mp-ink2">{nothing.text}</p>
	</div>
	{#if nothing.widen !== undefined || nothing.clear || nothing.chat}
		<div class="au-es-a">
			{#if nothing.widen}
				{@const widen = nothing.widen}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onWiden(widen.range);
					}}
				>
					{widen.label}
				</button>
			{/if}
			{#if nothing.clear}
				<button type="button" class="au-lnk au-lnk-b" onclick={onClear}>Clear the filters</button>
			{/if}
			{#if nothing.chat}
				<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={onChat}>
					<MessageCircle class="lc" aria-hidden="true" />Open the chat
				</button>
			{/if}
		</div>
	{/if}
</div>

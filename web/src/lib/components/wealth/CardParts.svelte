<script lang="ts">
	// A wealth card's parts, as board 1a draws them: a list that starts a conversation, and a line of text. They are all
	// the empty Home has (HomeEmpty.svelte), the one page that draws these cards since MA-477; the bars, dated rows,
	// record rows and link of the old Home went with it (MA-391). Home's chart cards (MA-359) draw themselves:
	// WealthCardView hands them to their own components.
	import NavIcon from '#lib/components/shell/NavIcon.svelte';
	import type { Part } from '#lib/wealth/overview.ts';
	import Amount from './Amount.svelte';

	let {
		parts,
		onStart
	}: {
		parts: Part[];
		onStart?: ((id: string) => void) | undefined;
	} = $props();
</script>

{#each parts as part, i (i)}
	{#if part.kind === 'list'}
		<div class="lrows">
			{#each part.items as it (it.id)}
				<button type="button" class="lrow" onclick={() => onStart?.(it.id)}>
					<span class="mp-icontile mp-neutral"><NavIcon name={it.icon} small /></span>
					<span class="rtx">
						<span class="mp-sub mp-w6 block">{it.title}</span>
						<span class="mp-foot mp-ink2 block">{it.note}</span>
					</span>
					<span class="mp-foot mp-acc nowrap">{it.action}</span>
				</button>
			{/each}
		</div>
	{:else if part.kind === 'text'}
		<p class="mp-foot mp-ink2 pp">
			{part.text}
			{#if part.fig}<Amount fig={part.fig} />{/if}
			{part.after ?? ''}
		</p>
	{/if}
{/each}

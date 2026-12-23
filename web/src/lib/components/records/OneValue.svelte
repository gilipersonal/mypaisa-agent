<script lang="ts">
	// A pension with one value on record (MA-471; board Web v5 · A pension 1a, Only a value): the value as a point with a
	// dashed drop to its day, since one value makes no line, and what to send for one. An admin's button opens the chat
	// with the question, never a form.
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { useShell } from '#lib/components/shell/actions.ts';
	import type { OneValueSection } from '#lib/wealth/pension.ts';

	let { section, id }: { section: OneValueSection; id: string } = $props();
	const shell = useShell();
</script>

<section class="sec" aria-labelledby={id}>
	<h3 {id} class="mp-hl m-0">{section.title}</h3>
	<div class="one">
		<i class="drop" aria-hidden="true"></i>
		<i class="dot" aria-hidden="true"></i>
		<p>{section.head}<small>{section.text}</small></p>
	</div>
	<p class="mp-foot mp-ink2 pp">{section.note}</p>
	{#if section.ask}
		{@const ask = section.ask}
		<button
			type="button"
			class="mp-btn mp-btn-tinted mp-btn-small self-start"
			title="Opens the chat"
			onclick={() => {
				shell.openChat(ask);
			}}
		>
			<MessageCircle class="lc lc-s" aria-hidden="true" />Send a picture
		</button>
	{/if}
</section>

<style>
	.one {
		position: relative;
		height: 150px;
		border-bottom: 1px solid var(--mp-ink-3);
		background: repeating-linear-gradient(0deg, transparent 0 49px, var(--mp-line) 49px 50px);
	}
	.drop,
	.dot {
		position: absolute;
	}
	.drop {
		right: 27px;
		top: 42px;
		bottom: 0;
		border-left: 2px dashed var(--mp-ink-3);
	}
	.dot {
		right: 20px;
		top: 34px;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: var(--mp-ink);
		box-shadow: 0 0 0 3px var(--mp-surface);
	}
	.one p {
		position: absolute;
		right: 46px;
		top: 30px;
		margin: 0;
		text-align: right;
		font: 600 14px/20px var(--mp-font);
	}
	.one small {
		display: block;
		font: 400 13px/18px var(--mp-font);
		color: var(--mp-ink-2);
	}
	@media (prefers-reduced-motion: no-preference) {
		.dot {
			animation: mo-dotpop var(--mo-base) var(--mo-bouncy) backwards;
		}
	}
</style>

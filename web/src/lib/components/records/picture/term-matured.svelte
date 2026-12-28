<script lang="ts">
	// A certificate whose day has passed (MA-489, 1a): the certificate, stamped, the months since, and an empty place for
	// where the money went while nobody has said. Pressing that opens the chat; nothing changes here.
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import type { Player } from '#lib/components/home/month/leaves-motion.ts';
	import { shellIfAny } from '#lib/components/shell/actions.ts';
	import type { TermDraw } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Hit from './Hit.svelte';
	import { arriveOnce, many, partsOf } from './steps-common.ts';
	import { sinceOf } from './term-days.ts';

	let { draw, sheet, pic }: DrawProps<TermDraw> = $props();
	const uid = $props.id();
	const shell = shellIfAny();

	const end = $derived(draw.days?.findLast((d) => d.what === 'end') ?? draw.days?.at(-1));
	const day = $derived(end && partsOf(end.day));
	const today = $derived(sheet.picture?.today);
	const since = $derived(day && today ? sinceOf(day, partsOf(today)) : undefined);
	/** How long since; nothing on the day itself, which is today's. */
	const ago = $derived(
		draw.since ? `${many(draw.since, 'month')} ago` : end?.day === today ? '' : 'Less than a month ago'
	);
	const ask = $derived(sheet.picture?.asks?.[0]);
	/** What it is, as the page's own first line says it: "Kisan Vikas Patra". */
	const scheme = $derived(sheet.over.split(' · ')[0] ?? '');

	let card: HTMLElement | undefined;
	/** The months turn over, from the day to now. */
	function flick(player: Player, wait: number, step: number): void {
		card?.querySelectorAll<HTMLElement>('.term-mo').forEach((leaf, i) => {
			if (i === 0) return;
			const over = { transform: 'perspective(400px) rotateX(-80deg)', offset: 0.35 };
			player.move(leaf, [{ transform: 'none' }, over, { transform: 'none' }], 320, {
				fill: 'none',
				delay: wait + i * step
			});
		});
	}
	function play(player: Player): void {
		const one = (name: string) => card?.querySelector<HTMLElement>(name);
		player.move(one('.term-cert'), [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(-8px)' }], 340);
		player.move(
			one('.term-stamp'),
			[
				{ transform: 'rotate(-14deg) scale(1.7)', opacity: 0 },
				{ transform: 'rotate(-5deg) scale(0.95)', opacity: 1, offset: 0.7 },
				{ transform: 'rotate(-5deg)', opacity: 1 }
			],
			300,
			{ delay: 300 }
		);
		player.move(one('.term-way'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 260, { delay: 560 });
		flick(player, 200, 24);
	}
</script>

{#snippet wave(at: 'top' | 'foot')}
	<svg class="term-wave {at}" aria-hidden="true">
		<defs>
			<pattern id="{uid}-{at}" width="28" height="12" patternUnits="userSpaceOnUse">
				<path d="M0 6 Q7 -4 14 6 T28 6" /><path d="M0 6 Q7 16 14 6 T28 6" /><path d="M0 6 H28" />
			</pattern>
		</defs>
		<rect width="100%" height="12" fill="url(#{uid}-{at})" />
	</svg>
{/snippet}

<div
	class={['term term-mat', { alone: !ask }]}
	style:--rows={since?.rows ?? 0}
	{@attach (node: HTMLElement) => {
		card = node;
		return arriveOnce(node, play);
	}}
>
	<div
		class={['term-cert', { on: pic.is('out') }]}
		data-part="out"
		style:--y="{pic.is('out') || pic.is('whose') ? -5 : 0}px"
	>
		{@render wave('top')}
		<div class="term-ct">
			<span class="mp-w6">{scheme}</span>
			<b><Money fig={sheet.value} /></b>
			<span class={['term-out', { on: pic.is('out') }]}>{draw.counted ? 'In the totals' : 'Not in the totals'}</span>
		</div>
		<div class={['term-stamp', { on: pic.is('end') }]}>
			<span>Matured</span>{#if day}<b>{day.d} {day.month} {day.y}</b>{/if}
		</div>
		{@render wave('foot')}
	</div>
	{#if ask}
		<svg class={['term-way', { on: pic.is('where') }]} viewBox="0 0 40 24" aria-hidden="true">
			<path d="M2 12 H34" /><path class="tip" d="M27 4 L36 12 L27 20" />
		</svg>
		<button
			type="button"
			class={['term-place', { on: pic.is('where') }]}
			title="Opens the chat"
			onclick={(e) => {
				if (!pic.is('where')) pic.press('where', e.currentTarget);
				shell?.openChat(ask.ask);
			}}
		>
			<b>Where did the money go?</b>
			<span class="act"><MessageCircle class="lc" aria-hidden="true" />Say where</span>
		</button>
	{/if}
	<i class="term-gnd"></i>
	{#if since && day}
		<div
			class={['term-cal', { yrs: since.years, two: since.rows > 1, tell: pic.is('end') }]}
			aria-hidden="true"
			style:--all={since.leaves.length}
			style:--from={since.column}
		>
			{#if since.rows > 1 && since.column > 2}<b class="term-yr">{day.y}</b>{/if}
			{#each since.leaves as leaf, i (i)}
				<div
					class={['term-mo', leaf.kind, { on: i === 0 && pic.is('end') }]}
					style:--i={i}
					style:--y="{i === 0 && pic.is('end') ? -4 : 0}px"
				>
					<span>
						{#if since.years}{leaf.month}{:else}{leaf.month.slice(0, 1)}<span class="st-wide">
								{leaf.month.slice(1)}
							</span>{/if}
					</span>
					{#if leaf.day}<b>{leaf.day}</b>{:else}<i></i>{/if}
				</div>
			{/each}
		</div>
		<div class="term-cap">
			<span><b>Matured</b> <span class="st-wide">{day.y}</span></span><span>{ago}</span><b>Today</b>
		</div>
	{/if}
	<Hit
		{pic}
		key="out"
		label="{scheme}, {draw.counted ? 'in the totals' : 'kept out of the totals'}"
		style="left:0;top:0;height:154px;width:{ask ? 'var(--cw)' : '100%'}"
	/>
	{#if end}
		<Hit
			{pic}
			key="end"
			label="Matured {end.label}{ago ? `, ${ago.toLowerCase()}` : ', today'}"
			style="left:0;width:100%;bottom:0;top:166px"
		/>
	{/if}
</div>

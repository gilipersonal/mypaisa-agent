<script lang="ts" generics="P extends string">
	// The labels on the turning island (MA-501, MA-505): each beside the part it names, its point towards it. One that does
	// something is a real button. They go with the picture from frame to frame (`plates.ts` works out where they stand), and
	// step aside while another holds the page (`hide`).
	import './through.css';
	import { untrack } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { hideAmounts } from '#lib/privacy/mask.ts';
	import { ThroughIDs } from './ids.ts';
	import { labelled, type Label } from './plates.ts';
	import type { PartPlateOf, PlatesPropsOf } from './types.ts';

	let { items, through, keep, hide = false }: PlatesPropsOf<P> = $props();
	const privacy = usePrivacy();

	/** What is kept clear at the picture's own sides, in px. */
	const SIDE = 8;
	let layer = $state<HTMLElement>();
	let stands = $state.raw<ReadonlyMap<string, Label>>(new Map());

	function place(): void {
		if (!layer || !through) return;
		if (hide) {
			// gone near, every part is elsewhere: no label keeps a side from there
			stands = new Map();
			return;
		}
		const nodes = new Map(
			[...layer.querySelectorAll<HTMLElement>('[data-plate]')].map((node) => [node.dataset.plate, node])
		);
		const asks = items.map((p) => {
			const node = nodes.get(p.id);
			const spot = through.at(p.part);
			return {
				id: p.id,
				at: spot.front ? spot : null,
				w: node?.offsetWidth ?? 0,
				h: node?.offsetHeight ?? 0,
				side: p.side ?? 'left',
				above: p.above,
				was: stands.get(p.id)?.stand
			};
		});
		const room = { l: SIDE, t: SIDE, r: layer.clientWidth - SIDE, b: layer.clientHeight - SIDE };
		stands = new Map(labelled(asks, room, keep?.() ?? []).map((l) => [l.id, l]));
	}

	$effect(() => through?.on('frame', place));
	$effect(() => {
		// other labels, or other words on the same ones: they are measured anew
		const said = [items, privacy.on, hide];
		if (said.length) untrack(place);
	});
	$effect(() => {
		// the app's own font lands after the first labels are measured
		void document.fonts.ready.then(place);
	});

	const heard = (p: PartPlateOf<P>) => (p.say === undefined ? undefined : hideAmounts(p.say, privacy.on));
	const moved = (l: Label | undefined) => (l ? `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0)` : undefined);
</script>

{#snippet words(p: PartPlateOf<P>, l: Label | undefined)}
	<span class="in">
		{#if l}<i class="to" style:--at="{l.point.toFixed(1)}px" aria-hidden="true"></i>{/if}
		{#if p.text}<span class="n">{p.text}</span>{/if}
		{#if p.fig}<span class="s"><Amount fig={p.fig} /></span>{/if}
		{#if p.sub}<span class="s">{p.sub}</span>{/if}
	</span>
{/snippet}

<div class="thr-plates" class:off={hide} inert={hide} bind:this={layer}>
	{#each items as p (p.id)}
		{@const l = stands.get(p.id)}
		{#if p.go}
			<button
				type="button"
				class="thr-plate {l?.stand ?? ''}"
				class:gone={!l}
				style:transform={moved(l)}
				aria-label={heard(p)}
				data-testid={ThroughIDs.plate}
				data-plate={p.id}
				onclick={p.go}
			>
				{@render words(p, l)}
			</button>
		{:else}
			<div class="thr-plate {l?.stand ?? ''}" class:gone={!l} style:transform={moved(l)} data-plate={p.id}>
				{@render words(p, l)}
			</div>
		{/if}
	{/each}
</div>

<script lang="ts">
	// What stands on the range at a month (MA-496, 1d): a flag where a loan ends, with the ring its chain is made fast to; a
	// plain flag; a lamp on its post; a notch in the ridge. A button when it can be pressed. Its foot is at 0, 0 of its box.
	import type { RidgeMark } from '../parts.ts';
	import { dye } from './paper.ts';

	interface Props {
		mark: RidgeMark;
		nth: number;
		big: boolean;
		/** How many flags of the same month hang under it; null when one of its colour hangs there already. */
		up: number | null;
		press?: ((e: MouseEvent) => void) | undefined;
	}
	let { mark, nth, big, up, press }: Props = $props();

	const RING = 'M-5.6 0.6a5.6 2.8 0 1 0 11.2 0a5.6 2.8 0 1 0 -11.2 0';
	const scale = $derived(big ? 1 : 0.82);
	const y = $derived(-32 - (up ?? 0) * 13);
	const pole = $derived(`M0 2V${String(y - 2)}${mark.kind === 'end' ? RING : ''}`);
	const flag = $derived(
		mark.kind === 'end'
			? `M1 ${String(y)}h18l-4.4 6l4.4 6h-18Z`
			: `M1 ${String(y)}c5 -2.6 10 2.6 18 0v12c-8 2.6 -13 -2.6 -18 0Z`
	);
</script>

{#snippet drawing()}
	{#if up !== null}
		<svg
			width={60 * scale}
			height={72 * scale}
			viewBox="-14 -64 60 72"
			style="left:{(mark.kind === 'notch' ? 22 : 16) - 14 * scale}px;top:{(mark.kind === 'notch' ? 22 : 46) -
				64 * scale}px"
			aria-hidden="true"
		>
			{#if mark.kind === 'notch'}
				<path d="M-8 -1.5L0 11L8 -1.5" class="rz-notch" />
			{:else if mark.kind === 'lamp'}
				<circle cy="-25" r="13" class="rz-lamp-glow" />
				<path d="M0 1V-17" class="rz-pole" />
				<path d="M-5 -18H5L4 -30H-4Z" class="rz-lamp" />
				<path d="M-6 -30H6L0 -36ZM-6 -18H6V-16H-6Z" class="rz-lamp-cap" />
			{:else}
				<path d={pole} class="rz-pole-halo" />
				<path d={pole} class="rz-pole" />
				<path d={flag} class="rz-flag" style="{dye(mark.tone, nth)};--up:{y}px" />
			{/if}
		</svg>
	{/if}
{/snippet}

{#if press}
	<button type="button" class="rz-mark {mark.kind}" aria-label={mark.say} data-ridge-mark={mark.id} onclick={press}>
		{@render drawing()}
	</button>
{:else}
	<span class="rz-mark {mark.kind}" aria-hidden="true">{@render drawing()}</span>
{/if}

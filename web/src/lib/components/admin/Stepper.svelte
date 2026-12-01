<script lang="ts">
	// A typed figure with a step either side (the ceiling, the hard limit, the AWS cap): − and + move it by `step`, and
	// the figure itself is typed. A refused value rings red and says why under it; Hide amounts masks the figure as Home
	// does, its sign then the dots (MA-95).
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { MASK } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';

	let {
		value = $bindable(),
		sign,
		label,
		sub,
		step = 10,
		state = 'ok'
	}: {
		value: number;
		sign: '$' | '£';
		/** The field's spoken name: "The prod ceiling, in dollars". */
		label: string;
		sub: string;
		step?: number;
		state?: 'ok' | 'err' | 'same';
	} = $props();

	const privacy = usePrivacy();
	const uid = $props.id();
	let text = $derived(String(value));

	function typed(raw: string) {
		const n = Number(raw.replace(/[^\d.]/g, ''));
		if (raw.trim() !== '' && Number.isFinite(n)) value = n;
	}
</script>

<div class="ad-stepper">
	<button
		type="button"
		class="iconbtn"
		aria-label="Lower by {sign}{step}"
		onclick={() => {
			value = Math.max(0, Math.round(value) - step);
		}}
	>
		<Minus class="lc" aria-hidden="true" />
	</button>
	<div class="ad-stepv" class:err={state === 'err'} class:ok={state === 'ok'}>
		{#if privacy.on}
			<span class="ad-stepin mp-num-l" role="img" aria-label="hidden">{sign}{MASK}</span>
		{:else}
			<span class="ad-stepin mp-num-l">
				<span aria-hidden="true">{sign}</span><input
					id="{uid}-v"
					inputmode="numeric"
					autocomplete="off"
					aria-label={label}
					aria-describedby="{uid}-s"
					aria-invalid={state === 'err' ? true : undefined}
					size={Math.max(2, text.length)}
					value={text}
					oninput={(e: Event) => {
						typed((e.currentTarget as HTMLInputElement).value);
					}}
				/>
			</span>
		{/if}
		<span id="{uid}-s" class="mp-foot mp-ink2">{sub}</span>
	</div>
	<button
		type="button"
		class="iconbtn"
		aria-label="Raise by {sign}{step}"
		onclick={() => {
			value = Math.round(value) + step;
		}}
	>
		<Plus class="lc" aria-hidden="true" />
	</button>
</div>

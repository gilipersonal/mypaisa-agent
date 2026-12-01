<script lang="ts">
	// One row's small stepper (the steps, the guards): its name and what it is now, then − value +.
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';

	let {
		value = $bindable(),
		title,
		sub,
		shown,
		step = 1,
		min,
		max,
		changed = false
	}: {
		value: number;
		title: string;
		sub: string;
		/** The value as the row shows it: "80%", "3 ×". */
		shown: string;
		step?: number;
		min: number;
		max: number;
		changed?: boolean;
	} = $props();
</script>

<div class="ad-srow">
	<div class="rtx">
		<div class="mp-sub mp-w6">{title}</div>
		<div class="mp-foot mp-ink2">{sub}</div>
	</div>
	<div class="ad-mini" role="group" aria-label={title}>
		<button
			type="button"
			class="iconbtn"
			aria-label="Lower {title}"
			aria-disabled={value - step < min ? true : undefined}
			onclick={() => {
				if (value - step >= min) value -= step;
			}}
		>
			<Minus class="lc" aria-hidden="true" />
		</button>
		<span class="v" class:ok={changed} aria-live="polite">{shown}</span>
		<button
			type="button"
			class="iconbtn"
			aria-label="Raise {title}"
			aria-disabled={value + step > max ? true : undefined}
			onclick={() => {
				if (value + step <= max) value += step;
			}}
		>
			<Plus class="lc" aria-hidden="true" />
		</button>
	</div>
</div>

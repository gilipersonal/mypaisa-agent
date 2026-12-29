<script lang="ts">
	// The walker (MA-496, 1d): a paper figure in a long coat and a coral scarf, a lantern held out ahead. Their feet are at
	// 0, 0. How they walk is `gait.ts`'s; this draws it. By night the lantern lights the paper round them.
	import { Gait, type Step } from './gait.ts';

	let { size }: { size: number } = $props();

	const COAT = 'M-5.4 -50C-9 -41 -13.6 -27 -15.6 -15.4L-4.6 -12.6L10.8 -15C9.8 -27 8 -41 5.6 -50Z';
	const HAT = 'M-9 -58.6L12.2 -60.4L11.4 -62.2L7.2 -62.2L5.4 -70.4L-3.8 -69.4L-4.8 -61.4L-9.2 -60.4Z';
	const BOOT = 'M-2.6 -1.6L2.4 -1.6C3.4 0.6 6 1.2 7 2V3.4H-2.8Z';

	const gait = $derived(new Gait(size));
	let turn = $state<SVGElement>();
	let pool = $state<SVGElement>();
	let body = $state<SVGElement>();
	let tail = $state<SVGElement>();
	let lamp = $state<SVGElement>();
	const legs = $state<Partial<Record<'near' | 'far' | 'nearHalo' | 'farHalo', SVGElement>>>({});
	const boots = $state<Partial<Record<'near' | 'far', SVGElement>>>({});

	function draw(s: Step): void {
		for (const side of ['near', 'far'] as const) {
			legs[side]?.setAttribute('d', s[side].bones);
			legs[`${side}Halo`]?.setAttribute('d', s[side].bones);
			boots[side]?.setAttribute('transform', s[side].boot);
		}
		if (turn) turn.style.transform = s.way < 0 ? 'scaleX(-1)' : 'none';
		if (pool) pool.style.transform = `rotate(${s.pool.toFixed(1)}deg)`;
		if (body) body.style.transform = s.body;
		if (tail) tail.style.transform = s.tail;
		if (lamp) lamp.style.transform = s.lamp;
	}

	/** On to `x`, on a slope: a step of the way when they walk, else stood there. */
	export function step(x: number, slope: number, walks: boolean): void {
		if (walks) draw(gait.walk(x, slope));
		else {
			gait.put(x);
			draw(gait.stand(slope));
		}
	}
</script>

<svg width={84 * size} height={84 * size} viewBox="-42 -74 84 84" aria-hidden="true">
	<g bind:this={turn}>
		<g class="rz-wk-shine">
			<g bind:this={pool}>
				<ellipse cx="21" cy="0" rx="25" ry="5.2" class="rz-wk-pool" />
				<ellipse cx="20" cy="0" rx="14" ry="2.8" class="rz-wk-pool-in" />
			</g>
			<path d="M16 -19L4 0H42L20.6 -19Z" class="rz-wk-ray" />
		</g>
		<path class="rz-wk-leg halo" bind:this={legs.farHalo} />
		<path class="rz-wk-leg halo" bind:this={legs.nearHalo} />
		<path class="rz-wk-leg far" bind:this={legs.far} />
		<path d={BOOT} class="rz-wk-dark rz-wk-boot far" bind:this={boots.far} />
		<path class="rz-wk-leg" bind:this={legs.near} />
		<path d={BOOT} class="rz-wk-dark rz-wk-boot" bind:this={boots.near} />
		<g class="rz-wk-body" bind:this={body}>
			<path
				d="M-4 -50.6C-10 -51.6 -14 -47 -22 -49.4L-20 -43.6C-13.4 -42 -9.4 -45.6 -3.6 -45.8Z"
				class="rz-wk-scarf rz-wk-tail"
				bind:this={tail}
			/>
			<path d="{COAT}{HAT}M-4 -56a5.4 5.4 0 1 0 10.8 0a5.4 5.4 0 1 0 -10.8 0" class="rz-wk-halo" />
			<path d={COAT} class="rz-wk-coat" />
			<path d="M-5.4 -50C-9 -41 -13.6 -27 -15.6 -15.4L-4.6 -12.6C-4 -26 -2.6 -40 -0.6 -50Z" class="rz-wk-fold" />
			<path d="M5.6 -50L1.6 -49L3 -35L7.4 -42.6Z" class="rz-wk-lapel" />
			<circle cx="1.4" cy="-56" r="5.4" class="rz-wk-skin" />
			<path d={HAT} class="rz-wk-dark" />
			<path d="M-4.8 -61.8L7.2 -62.9L6.6 -65.4L-4.5 -64.4ZM-6 -53L7 -52.4L7.4 -47.4L-6.4 -46.8Z" class="rz-wk-scarf" />
			<g class="rz-wk-lamp" bind:this={lamp}>
				<path d="M18 -37.6V-33.4" class="rz-wk-wire" />
				<rect x="13.8" y="-31" width="8.4" height="11" class="rz-wk-pane" />
				<path d="M18 -29C20.6 -25.6 20.4 -22 18 -21.4C15.6 -22 15.4 -25.6 18 -29Z" class="rz-wk-scarf" />
				<path d="M13 -31L15 -34H21L23 -31ZM12.8 -20H23.2V-18H12.8Z" class="rz-wk-dark" />
			</g>
			<path d="M0.6 -46.6L5.6 -47L18.4 -40L16.8 -35.8L2 -39Z" class="rz-wk-arm" />
			<circle cx="18" cy="-37.8" r="2.1" class="rz-wk-skin" />
		</g>
	</g>
</svg>

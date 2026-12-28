<script lang="ts">
	// A fund bought every month (MA-489, 1a): a stair a payment, the line of what they are worth over them, and today's
	// block at the end. A mouse, a finger or the arrow keys read a month. With amounts hidden the stairs count the
	// payments and nothing says what they came to.
	import type { PlanDraw } from '#lib/wealth/picture.ts';
	import { bitsSaid } from '../curve.ts';
	import { figText } from '../parts.ts';
	import { keyPoint } from '../grew.ts';
	import type { DrawProps } from './draw.ts';
	import { arrive } from './holding-arrive.ts';
	import Block from './holding-block.svelte';
	import { gainOf, putOf, rise, stackOf, worthOf } from './holding-block.ts';
	import { monthLit, monthOf, stairAt, stairsOf, worthAt, yearsOf } from './plan-stairs.ts';

	let { draw, sheet, pic, masked }: DrawProps<PlanDraw> = $props();

	const months = $derived(draw.months);
	const newest = $derived(months.at(-1));
	const stairs = $derived(stairsOf(months, masked));
	const years = $derived(yearsOf(months));

	/** One scale while the What if is open: the slider's, from its first stop on. */
	const whatIf = $derived(sheet.trail?.whatIf);
	const tried = $derived(pic.trying && !masked ? (pic.stop ?? whatIf?.stops[whatIf.at]) : undefined);
	const heights = $derived.by(() => {
		const [worth, put] = tried?.heights ?? [];
		return { worth: worth ?? newest?.y ?? 0, put: put ?? newest?.inY ?? 0 };
	});
	/** What went in is one amount on both scales, so it says how the months stand on the slider's. */
	const scale = $derived(newest && newest.inY > 0 ? heights.put / newest.inY : 1);
	const at = $derived(stackOf(heights.worth, heights.put, 0.11));

	const lit = $derived(monthLit(pic.lit, months.length));
	const read = $derived(lit === undefined ? undefined : months[lit]);
	const across = $derived(lit === undefined ? 0 : ((lit + 0.5) / months.length) * 100);

	const said = (i: number): string => {
		const m = months[i];
		if (!m) return '';
		// a month may have no payment, or two: only the months are counted here
		if (masked) return `${m.label}: month ${String(i + 1)} of ${String(months.length)}`;
		const says = sheet.picture?.says?.find((s) => s.key === `month:${String(i)}`);
		return says
			? bitsSaid(says.text, false)
			: `${m.label}: ${figText(m.paidIn, false)} in, worth ${figText(m.worth, false)}`;
	};

	const go = (i: number) => {
		pic.scrub(`month:${String(i)}`);
	};
	let held = false;
	const under = (e: PointerEvent & { currentTarget: HTMLElement }) => {
		const box = e.currentTarget.getBoundingClientRect();
		return monthOf((e.clientX - box.left) / box.width, months.length);
	};
	function down(e: PointerEvent & { currentTarget: HTMLElement }) {
		held = true;
		const i = under(e);
		// a tap on the month being read puts it back
		if (e.pointerType !== 'mouse' && i === lit) pic.clear();
		else go(i);
	}
	function leave(e: PointerEvent) {
		held = false;
		if (e.pointerType === 'mouse' && lit !== undefined) pic.clear();
	}
	function key(e: KeyboardEvent) {
		const last = months.length - 1;
		const to = keyPoint(lit ?? last, e.key, months.length);
		if (to === undefined) return;
		e.preventDefault();
		go(to);
	}
</script>

<div class="hold-fit" data-draw={draw.kind}>
	<div class="hold sips" class:trying={pic.stop !== undefined} {@attach arrive}>
		<div class="sips-run">
			<div class="sips-scale" style:transform="scaleY({scale.toFixed(4)})" aria-hidden="true">
				<svg
					class="sips-lay sips-over"
					viewBox="0 0 {months.length} 100"
					preserveAspectRatio="none"
					style:--y={pic.is('put') || pic.is('gain') ? '-8px' : '0px'}
				>
					{#if !masked}
						<path class="won" class:is-lit={pic.is('gain')} d={stairs.won} />
						<path class="lost" class:is-lit={pic.is('gain')} d={stairs.lost} />
						<path class="worth" d={stairs.worth} />
					{/if}
				</svg>
				<svg class="sips-lay sips-in" viewBox="0 0 {months.length} 100" preserveAspectRatio="none">
					<path class="put" class:is-lit={pic.is('put')} d={stairs.put} />
					<path class="step" d={stairs.edge} />
				</svg>
			</div>
			{#each years as y (y.year)}
				<span class="sips-yr" class:odd={y.odd} style:left="{y.at * 100}%" aria-hidden="true">
					{#if y.named}{y.year}{/if}
				</span>
			{/each}
			{#if read && lit !== undefined}
				<div class="sips-pin" style:left="{across}%" aria-hidden="true">
					<i class="bar"></i>
					<b style:transform="translateX(-{across}%)">{read.label}</b>
					{#if !masked}<i class="dot" style:bottom="{worthAt(months, lit + 0.5) * scale * 100}%"></i>{/if}
					<i class="dot put" style:bottom="{stairAt(months, lit, masked) * scale * 100}%"></i>
				</div>
			{/if}
			<div
				class="sips-knob"
				role="slider"
				data-scrub
				tabindex="0"
				aria-label="Month by month"
				aria-valuemin={1}
				aria-valuemax={months.length}
				aria-valuenow={(lit ?? months.length - 1) + 1}
				aria-valuetext={said(lit ?? months.length - 1)}
				onpointerdown={down}
				onpointermove={(e) => {
					if (held || e.pointerType === 'mouse') go(under(e));
				}}
				onpointerup={() => (held = false)}
				onpointercancel={() => (held = false)}
				onpointerleave={leave}
				onkeydown={key}
			></div>
		</div>
		{#if !masked}
			<Block
				cols={[1]}
				{at}
				{pic}
				{masked}
				worth={worthOf(sheet, pic.stop)}
				put={putOf(sheet) ?? newest?.paidIn}
				gain={gainOf(sheet, pic.stop)}
				stacked
			>
				{#if pic.stop && newest}
					<!-- where the record's own value stands, while another is tried -->
					<div class="hold-ride sips-was" style:transform={rise(newest.y * scale)} aria-hidden="true">
						<div class="hold-at"></div>
					</div>
				{/if}
				<span class="sips-now" aria-hidden="true">{pic.stop ? 'What if' : 'Now'}</span>
			</Block>
		{/if}
	</div>
</div>

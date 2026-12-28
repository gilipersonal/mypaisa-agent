<script lang="ts">
	// A finger, a mouse or the arrow keys along a drawing's steps or days (MA-489): the one reached lights, and the line
	// above says it. A second tap on it puts it out. Before the first is nothing lit, which is the record at rest.
	import type { PicState } from './pic.svelte.ts';

	let {
		pic,
		keys,
		label,
		rest,
		said,
		at,
		up = false,
		style
	}: {
		pic: PicState;
		/** What each stop lights, in order. */
		keys: readonly string[];
		label: string;
		/** What it says with nothing lit, and with a stop reached. */
		rest: string;
		said: (index: number) => string;
		/** The stop at a place across it, 0 to 1; from its foot when it runs `up`. */
		at: (along: number) => number;
		up?: boolean;
		style?: string;
	} = $props();

	let down = false;
	const now = $derived(keys.indexOf(pic.lit ?? ''));

	function to(index: number): void {
		const key = keys[Math.min(keys.length - 1, Math.max(0, index))];
		if (key !== undefined && key !== pic.lit) pic.scrub(key);
	}

	function point(e: PointerEvent & { currentTarget: HTMLElement }, tap = false): void {
		const { left, width, bottom, height } = e.currentTarget.getBoundingClientRect();
		const [gone, long] = up ? [bottom - e.clientY, height] : [e.clientX - left, width];
		const index = at(long > 0 ? gone / long : 0);
		if (tap && e.pointerType !== 'mouse' && index === now) pic.clear();
		else to(index);
	}

	function press(e: KeyboardEvent): void {
		let index: number;
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') index = now + 1;
		else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') index = now - 1;
		else if (e.key === 'Home') index = 0;
		else if (e.key === 'End') index = keys.length - 1;
		else return;
		e.preventDefault();
		if (index < 0) pic.clear();
		else to(index);
	}
</script>

<div
	class="st-scrub"
	{style}
	role="slider"
	tabindex="0"
	aria-label={label}
	aria-orientation={up ? 'vertical' : 'horizontal'}
	aria-valuemin="0"
	aria-valuemax={keys.length}
	aria-valuenow={now + 1}
	aria-valuetext={now < 0 ? rest : said(now)}
	onpointerdown={(e) => {
		down = true;
		point(e, true);
	}}
	onpointermove={(e) => {
		if (down || e.pointerType === 'mouse') point(e);
	}}
	onpointerup={() => {
		down = false;
	}}
	onpointercancel={() => {
		down = false;
	}}
	onpointerleave={(e) => {
		down = false;
		if (e.pointerType === 'mouse' && now >= 0) pic.clear();
	}}
	onkeydown={press}
></div>

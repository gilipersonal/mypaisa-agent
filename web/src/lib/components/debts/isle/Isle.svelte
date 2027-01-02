<script lang="ts">
	// A debt's thing on its small island (MA-496, 1d), still: for the picker, a card, a row, a sheet's head. It keeps its
	// box from the first moment, so nothing jumps when the 3D one is there; where there is no 3D the same thing is drawn flat
	// in the same box (`plastic.ts`). It says nothing by itself: the words beside it do.
	import type { IsleProps } from '../parts.ts';
	import './isle.css';
	import { stillIsle } from './plastic.ts';

	interface Props extends IsleProps {
		/** On a card that wears the kind's own colour: pale shades, or it would sink into it. */
		pale?: boolean;
	}

	let { what, tone, nth, where, form, repaid, size, still = false, pale = false }: Props = $props();
</script>

<span
	class="debt-isle"
	style:width="{size}px"
	style:height="{size}px"
	aria-hidden="true"
	{@attach (box: HTMLElement) => stillIsle(box, { what, tone, nth, where, form, repaid, size, still, pale })}
></span>

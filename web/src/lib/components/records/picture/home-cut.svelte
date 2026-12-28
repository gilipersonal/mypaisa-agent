<script lang="ts">
	// Shows its children only between two places of the box, by sliding three boxes over one another and never by a width
	// or a height (MA-489): the pieces of a wall that a What if moves are the same drawing, seen through another opening.
	// `from` and `to` are 0 to 1 of the box, from the left, or from the ground when it stands `up`. The three slides always
	// add up to nothing, so what is seen stays where it is while the opening moves.
	import type { Snippet } from 'svelte';
	import type { Player } from '#lib/components/home/month/leaves-motion.ts';
	import { slides } from './home-draw.ts';

	interface Props {
		from: number;
		to: number;
		up?: boolean;
		children: Snippet;
	}
	let { from, to, up = false, children }: Props = $props();

	const at = $derived(slides(from, to, up));
	const boxes: (HTMLElement | undefined)[] = $state([]);

	/** Opens from another place to its own, over what is already drawn. */
	export function open(player: Player, was: { from: number; to: number }, ms: number, delay: number): void {
		const first = slides(was.from, was.to, up);
		boxes.forEach((box, i) => {
			player.move(box, [{ transform: first[i] ?? 'none' }, { transform: at[i] ?? 'none' }], ms, { delay });
		});
	}
</script>

<div class="cut">
	<div class="cut-in" style:transform={at[0]} bind:this={boxes[0]}>
		<div class="cut-in" style:transform={at[1]} bind:this={boxes[1]}>
			<div class="cut-all" style:transform={at[2]} bind:this={boxes[2]}>{@render children()}</div>
		</div>
	</div>
</div>

<style>
	.cut,
	.cut-in,
	.cut-all {
		position: absolute;
		inset: 0;
	}
	.cut,
	.cut-in {
		overflow: hidden;
	}
	@media (prefers-reduced-motion: no-preference) {
		.cut-in,
		.cut-all {
			transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
		}
	}
</style>

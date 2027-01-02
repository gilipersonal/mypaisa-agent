/** The drawn safe with its door open (MA-501): the flat picture of a deposit has only the closed one. In the picture's own
 * units, laid over its door. */
import type { PicPen } from '#lib/pictures/pen.ts';
import type { Shape } from '#lib/world/flat/pen.ts';

/** How many coins lie in each heap of the vault, and where: x, the shelf's y, how many. */
const HEAPS = [
	[-20, -22, 7],
	[-3, -22, 7],
	[15, -22, 6],
	[-13, -52, 5],
	[8, -52, 6]
] as const;

export function vaultOf(f: PicPen): Shape[] {
	f.rect('tone-dark', -36, -83, 72, 65, 5);
	f.rect(f.mix('tone-dark', 'ink', 0.45), -31, -78, 62, 56, 3);
	f.path(f.mix('gold', 'tone-dark', 0.45), 'M-31 -22H31L22 -30H-22Z');
	f.rect('tone-lit', -31, -52, 62, 3.4);
	for (const [x, shelf, count] of HEAPS)
		for (let i = 0; i < count; i++)
			f.rect(i % 2 ? f.mix('gold', 'white', 0.3) : 'gold', x - 7, shelf - 3.2 * (i + 1), 14, 3.2, 1.4);
	return f.shapes;
}
/** On its hinge, at the left: its face until it stands edge on, and then its back. */
export function doorOf(f: PicPen, open: number): Shape {
	const turn = Math.cos(open * 1.85);
	f.rect('tone-deep', 0, -84, 72, 67, 6);
	f.rect('tone-wash', 3, -81, 66, 61, 4);
	f.oval('tone-deep', 36, -50.5, 25);
	if (turn > 0) {
		f.oval(null, 36, -50.5, 20.5, 20.5, 'gold', 6.5);
		f.line('white', 'M36 -50.5V-64M36 -50.5L46 -44.5M36 -50.5L26 -44.5', 4.4);
		f.oval('gold', 36, -50.5, 4.6);
	} else {
		f.oval('tone', 36, -50.5, 19);
		f.line('tone-pale', 'M60 -72V-29M12 -72V-29', 4);
	}
	const wide = Math.abs(turn) < 0.05 ? 0.05 : turn;
	const high = 1 + 0.07 * Math.sin(open * 1.85);
	return {
		tag: 'g',
		at: { transform: `translate(-36 0) scale(${wide.toFixed(4)} ${high.toFixed(4)})` },
		kids: f.shapes
	};
}

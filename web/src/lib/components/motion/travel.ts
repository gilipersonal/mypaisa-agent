/** The one gesture of Home, Assets and Debts (MA-484, the pick 2a "Follow the money"): a piece lifts, travels, settles
 * and goes back. A piece always already sits where it rests, and is only seen to come from elsewhere, so stopping the
 * player at any moment leaves the page true. Transforms alone; nothing here reads or works out a figure. */
import type { Player } from '#lib/components/home/month/leaves-motion.ts';

export interface Place {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface Trip {
	/** How long the trip takes, in milliseconds, its wait, and how far the piece lifts first, in px. */
	ms?: number;
	delay?: number;
	lift?: number;
}

const SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)';
const TRAVEL = 'cubic-bezier(0.45, 0, 0.15, 1)';
export const TRIP_MS = 560;
export const RETURN_MS = 320;
/** The wait between one piece and the next, at most eight of them. */
export const waitOf = (i: number, step = 30): number => Math.min(i, 8) * step;

type Part = HTMLElement | SVGElement | null | undefined;
type Mover = Pick<Player, 'move'>;

export const placeOf = (node: Element): Place => {
	const { left, top, width, height } = node.getBoundingClientRect();
	return { left, top, width, height };
};

const drawn = (p: Place): boolean => p.width > 0 && p.height > 0;
const by = (from: Place, to: Place, up = 0): string =>
	`translate(${String(from.left - to.left)}px, ${String(from.top - to.top - up)}px) scale(${String(from.width / to.width)}, ${String(from.height / to.height)})`;

/** The slice of a bar a piece takes: `at` where it starts along it and `part` its length, both 0 to 1. */
export const sliceOf = (bar: Place, at: number, part: number): Place => ({
	left: bar.left + bar.width * at,
	top: bar.top,
	width: Math.max(1, bar.width * part),
	height: bar.height
});

/** `node`, at rest where it belongs, is seen to lift off `from` and travel to its place. */
export function comeFrom(
	player: Mover,
	node: Part,
	from: Place,
	{ ms = TRIP_MS, delay = 0, lift = 7 }: Trip = {}
): void {
	if (!node) return;
	const rest = placeOf(node);
	if (!drawn(rest) || !drawn(from)) return;
	player.move(
		node as HTMLElement,
		[
			{ transformOrigin: '0 0', transform: by(from, rest), easing: SMOOTH },
			{ transformOrigin: '0 0', transform: by(from, rest, lift), offset: 0.22, easing: TRAVEL },
			{ transformOrigin: '0 0', transform: 'none' }
		],
		ms,
		{ delay, easing: 'linear' }
	);
}

/** `node` leaves its place for `to` and stays there until the player stops; the caller then takes it away. */
export function goTo(player: Mover, node: Part, to: Place, { ms = RETURN_MS, delay = 0, lift = 4 }: Trip = {}): void {
	if (!node) return;
	const rest = placeOf(node);
	if (!drawn(rest) || !drawn(to)) return;
	player.move(
		node as HTMLElement,
		[
			{ transformOrigin: '0 0', transform: 'none' },
			{ transformOrigin: '0 0', transform: `translateY(${String(-lift)}px)`, offset: 0.2 },
			{ transformOrigin: '0 0', transform: by(to, rest) }
		],
		ms,
		{ delay, easing: TRAVEL, fill: 'both' }
	);
}

/** Lifts a piece out of its bar, or lets it back down: `up` is where it now rests. */
export function lift(player: Mover, node: Part, up: boolean, px = 9): void {
	const [down, high] = [{ transform: 'none' }, { transform: `translateY(${String(-px)}px)` }];
	player.move(node as HTMLElement, up ? [down, high] : [high, down], 260);
}

/** Notes where `nodes` stand; the function it gives back, called after the page has changed, slides each from there. */
export function slideFrom(player: Mover, nodes: Iterable<HTMLElement>, ms = 420): () => void {
	const were = [...nodes].map((node) => [node, node.getBoundingClientRect()] as const);
	return () => {
		for (const [node, was] of were) {
			const now = node.getBoundingClientRect();
			const down = was.top - now.top;
			if (!now.height || Math.abs(down) < 0.5 || Math.abs(was.left - now.left) >= 1) continue;
			player.move(node, [{ transform: `translateY(${String(down)}px)` }, { transform: 'none' }], ms);
		}
	};
}

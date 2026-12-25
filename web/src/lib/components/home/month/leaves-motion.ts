/** How the calendar leaves move (MA-481, board Web v6 · Paying out 1a): a leaf tears off and its money flies to the
 * total, a leaf flips back, and every pad flips to its day as the card arrives. Each piece plays over what is already
 * drawn and true, through one player, so stopping the player at any moment leaves the truth and nothing running. */
import { browserCountEnv, type CountEnv } from '#lib/components/home/count.ts';
import type { Decimal } from '#lib/formatting/money.ts';
import { rollAt } from '#lib/wealth/fresh.ts';

/** `--mo-smooth` and `--mo-spring-soft` of motion.css, which a script's animation cannot read. */
const SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SPRING =
	'linear(0, 0.0737 5%, 0.2343 10%, 0.418 15%, 0.5891 20%, 0.7311 25%, 0.8394 30%, 0.9161 35%, 0.9664 40%, 0.9966 45%, 1.0125 50%, 1.0189 55%, 1.0197 60%, 1.0175 65%, 1.0141 70%, 1.0104 75%, 1.0072 80%, 1.0046 85%, 1.0026 90%, 1)';
const BOUNCE = 'cubic-bezier(0.3, 1.5, 0.5, 1)';
/** The stagger between siblings (`--mo-step`). */
export const STEP_MS = 45;
/** How long a coin flies, and when in its flight its money is in the total. */
export const FLY_MS = 620;
const LANDED_MS = 600;
/** How much of the card is on the screen before it arrives. */
const SEEN = 0.3;

export interface LeavesEnv extends CountEnv {
	/** Calls `go` once when enough of the card is on the screen; returns a stop. */
	seen(card: Element, go: () => void): () => void;
	/** The spring, or a plain ease where the browser does not know `linear()`: there it would throw. */
	spring(): string;
}

export function browserLeavesEnv(): LeavesEnv {
	return {
		...browserCountEnv(),
		seen(card, go) {
			const watch = new IntersectionObserver(
				(seen) => {
					if ((seen.at(-1)?.intersectionRatio ?? 0) < SEEN) return;
					watch.disconnect();
					go();
				},
				// a step past it too: the ratio told at a threshold may be a hair short of it
				{ threshold: [SEEN, SEEN + 0.05] }
			);
			watch.observe(card);
			return () => {
				watch.disconnect();
			};
		},
		spring: () => (CSS.supports('transition-timing-function', 'linear(0, 1)') ? SPRING : SOFT)
	};
}

/** A figure on its way: from where it stood to where it goes. */
export interface Track {
	from: Decimal;
	to: Decimal;
	delay: number;
	ms: number;
}

type Part = HTMLElement | null | undefined;

/** Everything that is moving, and the one way to stop it. */
export class Player {
	readonly #stops = new Set<() => void>();

	constructor(readonly env: LeavesEnv) {}

	/** Plays frames over a part, holding the first until its turn comes. A part that is not drawn has nothing to play. */
	move(node: Part, frames: Keyframe[], ms: number, more: KeyframeAnimationOptions = {}): void {
		if (!node) return;
		const playing = node.animate(frames, { duration: ms, easing: SOFT, fill: 'backwards', ...more });
		this.#stops.add(() => {
			playing.cancel();
		});
	}

	/** Keeps a figure's room while its digits roll, so nothing beside it wraps again. */
	hold(node: Part): void {
		if (!node) return;
		node.style.minWidth = `${String(node.offsetWidth)}px`;
		this.#stops.add(() => {
			node.style.minWidth = '';
		});
	}

	/** Rolls figures together, each in its own time: `show` gets every frame's, then `undefined` once all have landed. */
	roll(tracks: readonly Track[], show: (figures: readonly Decimal[] | undefined) => void): void {
		let id = 0;
		let start: number | undefined;
		const step = (t: number) => {
			start ??= t;
			const gone = t - start;
			if (tracks.every(({ delay, ms }) => gone >= delay + ms)) {
				show(undefined);
				return;
			}
			show(tracks.map(({ from, to, delay, ms }) => rollAt(from, to, gone - delay, ms)));
			id = this.env.frame(step);
		};
		show(tracks.map(({ from }) => from));
		id = this.env.frame(step);
		this.#stops.add(() => {
			this.env.cancel(id);
		});
	}

	later(go: () => void, ms: number): void {
		this.#stops.add(this.env.later(go, ms));
	}

	stop(): void {
		for (const stop of this.#stops) stop();
		this.#stops.clear();
	}
}

/** When each leaf tears, and when each of its coins leaves and lands, for the days that pay together: how many payouts
 * each has. The next leaf comes away 90 ms after the last, and no two coins leave together. */
export function scheduleOf(payouts: readonly number[]): { tear: number; coins: { leave: number; land: number }[] }[] {
	let coin = 0;
	return payouts.map((many, order) => {
		const tear = order * STEP_MS * 2;
		return {
			tear,
			coins: Array.from({ length: many }, () => {
				const leave = tear + 90 + coin++ * STEP_MS * 1.5;
				return { leave, land: leave + LANDED_MS };
			})
		};
	});
}

/** How the total rolls to what has paid: from when the first coin lands until a little after the last. */
export const totalTrack = (from: Decimal, to: Decimal, land: number): Track =>
	land > 0 ? { from, to, delay: 640, ms: Math.max(300, land - 380) } : { from, to, delay: 0, ms: 300 };

export function fade(player: Player, node: Part, ms = 180, delay = 0): void {
	player.move(node, [{ opacity: 0 }, { opacity: 1 }], ms, { delay });
}

/** The figure takes the money: a small swell as the last coin lands. */
export function swell(player: Player, node: Part, delay: number): void {
	const frames = [{ transform: 'none' }, { transform: 'scale(1.09)', offset: 0.35 }, { transform: 'none' }];
	player.move(node, frames, 420, { delay });
}

/** A part of the strip fills, or empties. */
export function fill(player: Player, node: Part, full: boolean, delay = 0): void {
	const [none, all] = [{ transform: 'scaleX(0)' }, { transform: 'none' }];
	player.move(node, full ? [none, all] : [all, none], 260, { delay });
}

const part = (day: ParentNode | null | undefined, name: string): Part => day?.querySelector<HTMLElement>(name);

/** A day's leaf comes away, down over the rows under it, and the tick and Paid come up beneath. */
export function tear(player: Player, day: ParentNode | undefined, delay: number): void {
	const over = { zIndex: 12 };
	player.move(part(day, '.hm-leaf'), [{ zIndex: 5 }, { zIndex: 5 }], 560 + delay);
	player.move(
		part(day, '.hm-face'),
		[
			{ ...over, transform: 'none', opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
			{
				...over,
				transform: 'rotateX(38deg) rotate(-2deg)',
				opacity: 1,
				offset: 0.3,
				easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)'
			},
			{ ...over, transform: 'translate(9px, 26px) rotateX(12deg) rotate(9deg)', opacity: 1, offset: 0.62 },
			{ ...over, transform: 'translate(20px, 74px) rotate(21deg)', opacity: 0 }
		],
		560,
		{ delay, easing: 'linear' }
	);
	const small = { transform: 'scale(.2) rotate(-24deg)', opacity: 0 };
	const own = { transform: 'none', opacity: 1 };
	player.move(part(day, '.hm-done .lc'), [small, own], 380, { delay: delay + 230, easing: BOUNCE });
	player.move(part(day, '.hm-done small'), [{ transform: 'translateY(5px)', opacity: 0 }, own], 300, {
		delay: delay + 300
	});
}

/** A leaf flips down on its pad, its shade lifting as it lands. */
export function flap(player: Player, leaf: Part, ms: number, delay: number): void {
	player.move(part(leaf, '.hm-shade'), [{ opacity: 0.6 }, { opacity: 0 }], ms, { delay });
	player.move(
		leaf,
		[
			{ transform: 'rotateX(89deg)', opacity: 0 },
			{ transform: 'rotateX(86deg)', opacity: 1, offset: 0.03 },
			{ transform: 'none', opacity: 1 }
		],
		ms,
		{ delay, easing: player.env.spring() }
	);
}

/** A paid day comes back: its leaf flips down over the tick, which stays seen until it is covered. */
export function flipBack(player: Player, day: ParentNode | undefined, delay: number): void {
	player.move(part(day, '.hm-done'), [{ visibility: 'visible' }, { visibility: 'visible' }], 380 + delay);
	flap(player, part(day, '.hm-face'), 380, delay);
}

/** Where a coin starts, over its amount, and where it drops, on the total: in the card's own pixels. */
export interface Flight {
	from: { x: number; y: number };
	to: { x: number; y: number };
	leave: number;
}

type Box = Pick<DOMRect, 'left' | 'top'>;
export function flightOf(card: Box, amount: Box, total: Box, leave: number): Flight {
	return {
		from: { x: amount.left - card.left, y: amount.top - card.top },
		to: { x: total.left - card.left + 16, y: total.top - card.top + 6 },
		leave
	};
}

/** One amount leaves its row, rises over the head and drops onto the total. The coin moves across, and what is in it up
 * and down, so its way is a curve. */
export function fly(player: Player, coin: HTMLElement, { from, to, leave }: Flight): void {
	const x = (at: number) => ({ transform: `translateX(${String(at)}px)` });
	const y = (at: number, scale: string) => ({ transform: `translateY(${String(at)}px) scale(${scale})` });
	player.move(coin, [x(from.x), x(to.x)], FLY_MS, {
		delay: leave,
		easing: 'cubic-bezier(0.45, 0, 0.35, 1)',
		fill: 'both'
	});
	player.move(
		part(coin, 'span'),
		[
			{ ...y(from.y, '1'), opacity: 0 },
			{ opacity: 1, offset: 0.08 },
			{ ...y(to.y - 22, '1.12'), opacity: 1, offset: 0.7, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
			{ ...y(to.y, '.8'), opacity: 0 }
		],
		FLY_MS,
		{ delay: leave, easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)', fill: 'both' }
	);
}

/** A part of the card rises into its place as the card arrives. */
export function rise(player: Player, node: Part, delay: number): void {
	const frames = [
		{ opacity: 0, transform: 'translateY(12px)' },
		{ opacity: 1, transform: 'none' }
	];
	player.move(node, frames, 340, { delay });
}

/** When a pad arrives, when each of the leaves on it flips past, and when its own day lands. */
export function arrivalOf(order: number, flips: number): { start: number; past: number[]; own: number } {
	const start = 60 + order * STEP_MS * 2;
	const nth = (i: number) => start + 120 + i * 95;
	return { start, past: Array.from({ length: flips }, (_, i) => nth(i)), own: nth(flips) };
}

/** How the list of kinds moves (MA-484, the pick 2a "Follow the money"): an opened kind's bar goes off in pieces, each to
 * the record it stands for; closed, they go home to the bar; and what is below slides. The list itself is drawn as it
 * already is, and this lays the motion over it, so `rest` at any moment leaves the truth. */
import { flushSync } from 'svelte';
import { Player, browserLeavesEnv, type LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import {
	RETURN_MS,
	comeFrom,
	goTo,
	placeOf,
	slideFrom,
	sliceOf,
	waitOf,
	type Place
} from '#lib/components/motion/travel.ts';

const SLIDE_MS = 420;
const FADE_MS = 140;
const HOME_STEP = 20;
/** Room over a kind brought back into view. */
const ROOM = 60;

/** A kind pressed: which opens, which closes, and what makes it so. */
export interface Turn {
	opening?: string | undefined;
	closing?: string | undefined;
	turn: () => void;
}

/** The whole of a kind's drawn bar: the plain one, or the parts of the one with what rose and fell. */
export function barOf(head: Element): Place | undefined {
	const parts = [...head.querySelectorAll('.kb > i, .l5-bar > span')].map(placeOf);
	const [first] = parts;
	const last = parts.at(-1);
	return first && last ? { ...first, width: last.left + last.width - first.left } : undefined;
}

/** What may move when the list grows or shrinks: its own lines, and all that stands after it on the page. */
export function movesWith(nav: HTMLElement): HTMLElement[] {
	const all: HTMLElement[] = [];
	const add = (node: Element) => {
		// a box of its own, or one with none (`display: contents`), whose children have theirs
		if (node.getBoundingClientRect().height > 0) all.push(node as HTMLElement);
		else for (const child of node.children) add(child);
	};
	for (const line of nav.children) add(line);
	for (let up: Element | null = nav; up && up.id !== 'main'; up = up.parentElement)
		for (let after = up.nextElementSibling; after; after = after.nextElementSibling) add(after);
	return all;
}

export class KindsShow {
	/** The kind just closed, whose pieces are still on their way home. */
	leaving = $state<string | undefined>();

	readonly #env: LeavesEnv;
	readonly #player: Player;

	constructor(env: LeavesEnv = browserLeavesEnv()) {
		this.#env = env;
		this.#player = new Player(env);
	}

	/** Everything lands at once: what is left is what is true. */
	rest(): void {
		this.#player.stop();
		this.leaving = undefined;
	}

	press(nav: HTMLElement | undefined, { opening, closing, turn }: Turn): void {
		if (!nav) {
			this.rest();
			turn();
			return;
		}
		const headOf = (id: string | undefined) =>
			id === undefined
				? undefined
				: (nav.querySelector(`[data-kind="${id}"]`)?.closest<HTMLElement>('.l5-kt') ?? undefined);
		const topOf = (node: Element | null | undefined) => node?.getBoundingClientRect().top ?? 0;
		const player = this.#player;
		if (this.#env.reduced()) {
			const top = topOf(nav.firstElementChild);
			this.rest();
			flushSync(turn);
			this.#keep(nav, topOf(nav.firstElementChild) - top, headOf(opening));
			return;
		}

		// Where all of it is seen now, in the middle of the last press or not; then that press lands.
		const slide = slideFrom(player, movesWith(nav), SLIDE_MS);
		const card = nav.parentElement;
		const tall = card?.offsetHeight ?? 0;
		const top = topOf(nav.firstElementChild);
		const stood = topOf(headOf(opening));
		this.rest();
		flushSync(() => {
			this.leaving = closing;
			turn();
		});

		const head = headOf(opening);
		this.#keep(nav, topOf(nav.firstElementChild) - top, head);

		// All is measured where it rests, before any of it slides.
		const body = head?.nextElementSibling as HTMLElement | null | undefined;
		if (head && body) {
			this.#send(head, body);
			// room over it for the pieces, which start on the bar
			const shut = { clipPath: 'inset(-96px 0 100% 0)' };
			player.move(body, [shut, { clipPath: 'inset(-96px 0 0 0)' }], SLIDE_MS);
			const down = stood - topOf(head);
			if (Math.abs(down) >= 0.5)
				player.move(body, [{ transform: `translateY(${String(down)}px)` }, { transform: 'none' }], SLIDE_MS);
		}
		this.#gather(headOf(closing));
		// A card that closed up shrinks with the lines that slide on it, never ahead of them.
		if (card && tall > card.offsetHeight) {
			const from = { transform: `scaleY(${String(tall / card.offsetHeight)})` };
			player.move(card, [from, { transform: 'none' }], SLIDE_MS, { pseudoElement: '::before' });
		}
		slide();
	}

	/** The list stays where it is read when something above it changed height, and an opened kind never ends up over the
	 * top of the page because the one above it closed. */
	#keep(nav: HTMLElement, shift: number, head: HTMLElement | undefined): void {
		const main = nav.closest('#main');
		if (!main) return;
		if (Math.abs(shift) >= 1) main.scrollTop += shift;
		const over = head ? head.getBoundingClientRect().top - main.getBoundingClientRect().top : 0;
		if (over < 0) main.scrollTop += over - ROOM;
	}

	#send(head: Element, body: Element): void {
		const bar = barOf(head);
		if (!bar) return;
		[...body.querySelectorAll<HTMLElement>('.kp')].forEach((piece, i) => {
			comeFrom(this.#player, piece, sliceOf(bar, ...along(piece)), { ms: 540, delay: waitOf(i), lift: 8 });
		});
	}

	#gather(head: Element | undefined): void {
		const body = head?.nextElementSibling;
		const bar = head && barOf(head);
		if (!body) return;
		const pieces = [...body.querySelectorAll<HTMLElement>('.kp')];
		if (bar)
			pieces.forEach((piece, i) => {
				goTo(this.#player, piece, sliceOf(bar, ...along(piece)), { delay: waitOf(i, HOME_STEP), lift: 2 });
			});
		for (const words of body.querySelectorAll<HTMLElement>('.rr, .l5-more > :not(.kp-way)'))
			this.#player.move(words, [{ opacity: 1 }, { opacity: 0 }], FADE_MS, { fill: 'both' });
		this.#player.later(
			() => {
				this.leaving = undefined;
			},
			pieces.length > 0 ? RETURN_MS + waitOf(pieces.length - 1, HOME_STEP) : FADE_MS
		);
	}
}

const along = (piece: HTMLElement): [number, number] => [Number(piece.dataset.at), Number(piece.dataset.part)];

/** How the list of kinds moves (MA-484, the pick 2a "Follow the money"): an opened kind's bar goes off in pieces, each to
 * the record it stands for; closed, they go home to the bar; and what is below slides. The list itself is drawn as it
 * already is, and this lays the motion over it, so `rest` at any moment leaves the truth. Kept to a word (MA-491), what
 * stays travels to its new place and what comes back opens in its own. */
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
/** A line that comes back, and the wait between one and the next. */
const COME_MS = 260;
const COME_STEP = 30;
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

/** A node with a box of its own, or one with none (`display: contents`), whose children have theirs. */
function addDrawn(node: Element, all: HTMLElement[]): void {
	if (node.getBoundingClientRect().height > 0) all.push(node as HTMLElement);
	else for (const child of node.children) addDrawn(child, all);
}

/** What may move when the list grows or shrinks: its own lines, and all that stands after it on the page. */
export function movesWith(nav: HTMLElement): HTMLElement[] {
	const all: HTMLElement[] = [];
	for (const line of nav.children) addDrawn(line, all);
	return [...all, ...standsAfter(nav)];
}

/** What stands after the list on the page. */
function standsAfter(nav: HTMLElement): HTMLElement[] {
	const all: HTMLElement[] = [];
	for (let up: Element | null = nav; up && up.id !== 'main'; up = up.parentElement)
		for (let after = up.nextElementSibling; after; after = after.nextElementSibling) addDrawn(after, all);
	return all;
}

/** The list's own lines by name: each kind's, the open one's records and what stands under them. */
const linesOf = (nav: HTMLElement): Map<string, HTMLElement> =>
	new Map([...nav.querySelectorAll<HTMLElement>('[data-line]')].map((line) => [line.dataset.line ?? '', line]));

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
		this.#closeUp(card, tall);
		slide();
	}

	/** The list kept to a word, or whole again (MA-491): what is gone is gone at once, what stays travels from where it is
	 * seen now, and what is new opens downwards, one after another. */
	keep(nav: HTMLElement | undefined, turn: () => void): void {
		if (!nav || this.#env.reduced()) {
			this.rest();
			flushSync(turn);
			return;
		}
		const were = [...linesOf(nav)].map(([name, line]) => ({ name, top: placeOf(line).top }));
		const slide = slideFrom(this.#player, standsAfter(nav), SLIDE_MS);
		const card = nav.parentElement;
		const tall = card?.offsetHeight ?? 0;
		this.rest();
		flushSync(turn);

		const wasAt = (name: string) => were.find((line) => line.name === name)?.top;
		const lines = [...linesOf(nav)].map(([name, line]) => ({ line, was: wasAt(name), now: placeOf(line).top }));
		let fresh = 0;
		for (const { line, was, now } of lines) {
			if (was === undefined) {
				const shut = { clipPath: 'inset(0 0 100% 0)' };
				const delay = waitOf(fresh++, COME_STEP);
				this.#player.move(line, [shut, { clipPath: 'inset(0 0 0 0)' }], COME_MS, { delay });
			} else if (Math.abs(was - now) >= 0.5) {
				const from = { transform: `translateY(${String(was - now)}px)` };
				this.#player.move(line, [from, { transform: 'none' }], SLIDE_MS);
			}
		}
		this.#closeUp(card, tall);
		slide();
	}

	/** A card that closed up shrinks with the lines that slide on it, never ahead of them. */
	#closeUp(card: HTMLElement | null, tall: number): void {
		if (!card || tall <= card.offsetHeight) return;
		const from = { transform: `scaleY(${String(tall / card.offsetHeight)})` };
		this.#player.move(card, [from, { transform: 'none' }], SLIDE_MS, { pseudoElement: '::before' });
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

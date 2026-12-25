/** Which payout is open, and how it opens (MA-483, the pick 1a "Turn the leaf over"): only one at a time, where it stands.
 * Its leaf turns over, the rest slide apart and its story unfolds; the one before it folds away in the same move. The page
 * is changed first and the motion is laid over it, so stopping it at any moment leaves the truth. It is open for the month
 * it was opened at alone: another month is drawn with it closed, before anything of that month's moves. */
import { flushSync } from 'svelte';
import { Player, browserLeavesEnv, fill, type LeavesEnv } from './leaves-motion.ts';
import { isSame, type Opened } from './leaves-story.ts';

export const MOVE_MS = 380;
const TURN_MS = 560;
const LINE_MS = 720;
/** The room kept between an open payout and what would cover it, and its roof. */
const ROOM = 12;
const ROOF = 16;

/** Where to go for the pressed payout to be seen whole: down by as much as is hidden, never so far that its top goes. */
export function reach(day: { top: number; bottom: number }, roof: number, floor: number): number {
	return day.bottom <= floor ? 0 : Math.max(0, Math.min(day.bottom - floor, day.top - roof));
}

/** The one folding away: which, and how far down its row it was. */
interface Leaving extends Opened {
	top: number;
}

export class LeavesOpen {
	#open = $state.raw<(Opened & { at: number }) | undefined>();
	leaving = $state.raw<Leaving | undefined>();
	/** For a screen reader. */
	said = $state('');
	#press: HTMLElement | undefined;
	readonly #env: LeavesEnv;
	readonly #player: Player;

	constructor(env: LeavesEnv = browserLeavesEnv()) {
		this.#env = env;
		this.#player = new Player(env);
	}

	/** What is open at a month. */
	at(month: number): Opened | undefined {
		return this.#open?.at === month ? this.#open : undefined;
	}

	/** Pressed: it opens, or closes if it is the one open. */
	toggle(card: HTMLElement, what: Opened, month: number, press: HTMLElement, said: string): void {
		const shut = isSame(this.at(month), what);
		this.#set(card, shut ? undefined : { ...what, at: month }, press, shut ? 'Closed.' : said);
		this.#press = press;
		// Safari gives a pressed button no focus, and Escape is heard from it
		press.focus({ preventScroll: true });
	}

	/** Folds it away and goes back to what was pressed. */
	close(card: HTMLElement, turn = true): void {
		const press = this.#press;
		if (!this.#open || !press) return;
		this.#set(card, undefined, press, 'Closed.', turn);
		press.focus({ preventScroll: true });
	}

	/** The month shown is another: what was open at the last one is let go. */
	drop(month: number): void {
		if (!this.#open || this.#open.at === month) return;
		this.stop();
		this.#open = undefined;
		this.said = '';
	}

	/** Takes every motion away: what is left is what is true. */
	stop(): void {
		this.#player.stop();
		this.leaving = undefined;
	}

	#set(
		card: HTMLElement,
		next: (Opened & { at: number }) | undefined,
		press: HTMLElement,
		said: string,
		turn = true
	): void {
		const moving = !this.#env.reduced();
		const was = this.#open;
		const story = card.querySelector<HTMLElement>('.hm-story:not(.hm-folding)');
		// where everything is seen now, half way through a move or not
		const y = press.getBoundingClientRect().top;
		const places = moving ? placesOf(card) : undefined;
		this.stop();
		// the card beside it stays as tall as the two are at rest (payout-story.css)
		if (!was) card.parentElement?.style.setProperty('--hm-rest', `${String(card.offsetHeight)}px`);
		this.leaving = moving && was && story ? { on: was.on, id: was.id, top: story.offsetTop } : undefined;
		this.#open = next;
		this.said = said;
		flushSync();
		const page = card.closest<HTMLElement>('#main');
		if (page) this.#keep(page, card, press, y);
		if (places) this.#move(card, places, { from: was, to: next, turn });
	}

	/** What was pressed stays under the finger; the page moves only when the story would be hidden. */
	#keep(page: HTMLElement, card: HTMLElement, press: HTMLElement, y: number): void {
		page.scrollTop += press.getBoundingClientRect().top - y;
		const day = card.querySelector('.hm-day.hm-opened');
		if (!day) return;
		const seen = page.getBoundingClientRect();
		const tabs = page.ownerDocument.querySelector('.mp-shell-tabs')?.getBoundingClientRect();
		const dock = page.querySelector('.hm-dock.on > div')?.getBoundingClientRect();
		page.scrollTop += reach(
			day.getBoundingClientRect(),
			(dock?.bottom ?? seen.top) + ROOF,
			(tabs?.height ? tabs.top : seen.bottom) - ROOM
		);
	}

	#move(
		card: HTMLElement,
		were: Places,
		{ from, to, turn }: { from: Opened | undefined; to: Opened | undefined; turn: boolean }
	): void {
		const player = this.#player;
		const part = (what: string) => card.querySelector<HTMLElement>(what);
		const opened = part('.hm-day.hm-opened');
		const now = placesOf(card);
		const down = (node: HTMLElement): number => {
			const [a, b] = [were.get(node), now.get(node)];
			return a?.height && b?.height ? a.top - b.top : 0;
		};
		for (const [node, place] of now) {
			const grew = place.height - (were.get(node)?.height ?? place.height);
			let up = node.parentElement;
			while (up && !now.has(up)) up = up.parentElement;
			const by = down(node) - (up ? down(up) : 0);
			const [first, last]: [Keyframe, Keyframe] = [{}, {}];
			if (Math.abs(by) > 0.5) [first.transform, last.transform] = [`translateY(${String(by)}px)`, 'none'];
			const edge = node === card ? '0px' : node === opened ? '-12px' : undefined;
			if (edge !== undefined && grew > 1) {
				const clip = (foot: number) =>
					`inset(${edge} ${edge} ${String(foot)}px round ${node === card ? 'var(--mp-r-card)' : '0px'})`;
				[first.clipPath, last.clipPath] = [clip(grew), clip(edge === '0px' ? 0 : -12)];
			}
			if (Object.keys(first).length > 0) player.move(node, [first, last], MOVE_MS);
		}
		const gone = part('.hm-story.hm-folding');
		const fold = ['inset(0 -12px 0 -12px)', 'inset(0 -12px 100% -12px)'].map((clipPath) => ({ clipPath }));
		player.move(gone, fold, MOVE_MS, { fill: 'both' });
		if (from && from.on !== to?.on && turn) this.#turn(gone?.closest('.hm-day'), false);
		if (to) {
			if (from?.on !== to.on) this.#turn(opened, true);
			player.move(part('.hm-story:not(.hm-folding)'), [...fold].reverse(), MOVE_MS);
			for (const line of card.querySelectorAll<HTMLElement>('.hm-story:not(.hm-folding) .hm-time')) {
				const late = { delay: 60 };
				const [run, today] = [
					line.querySelector<HTMLElement>('.hm-went'),
					line.querySelector<HTMLElement>('.hm-today')
				];
				player.move(run, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(var(--gone))' }], LINE_MS, late);
				const along = ['0%', 'calc(var(--gone) * 100%)'].map((x) => ({ transform: `translateX(${x})` }));
				player.move(today, along, LINE_MS, late);
			}
			for (const lit of card.querySelectorAll<HTMLElement>('.hm-strip u.hm-lit')) fill(player, lit, true);
		}
		player.later(() => {
			this.stop();
		}, LINE_MS + 120);
	}

	/** A leaf turns over to its other side, or back. A paid one has its tick, and no other side. */
	#turn(day: ParentNode | null | undefined, over: boolean): void {
		const back = day?.querySelector<HTMLElement>('.hm-other');
		if (!back) return;
		const how = { easing: this.#env.spring(), fill: 'both' as const };
		const sides = (from: number, to: number) => [from, to].map((deg) => ({ transform: `rotateY(${String(deg)}deg)` }));
		const face = day?.querySelector<HTMLElement>('.hm-face');
		this.#player.move(face, over ? sides(0, -180) : sides(-180, 0), TURN_MS, how);
		this.#player.move(back, over ? sides(180, 0) : sides(0, 180), TURN_MS, how);
	}
}

type Places = Map<HTMLElement, DOMRect>;

/** Everything that an opening or a closing payout moves: the page's other cards, and the days and rows of this one. */
function placesOf(card: HTMLElement): Places {
	const nodes: Element[] = [...(card.parentElement?.children ?? [])];
	const cards = card.closest('.hm-cards');
	for (const node of cards?.parentElement?.children ?? [])
		if (node !== cards && !node.matches('.hm-dock, .hm-past')) nodes.push(node);
	nodes.push(...card.querySelectorAll('.hm-day, .hm-cell, .hm-same, .hm-row, .hm-leaf'));
	return new Map(nodes.map((node) => [node as HTMLElement, node.getBoundingClientRect()]));
}

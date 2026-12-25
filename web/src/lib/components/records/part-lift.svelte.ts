/** What moves on the bar of parts (MA-484, the pick 2a "Follow the money"): a pressed part lifts out of the bar and its
 * colour travels to its row; the switch takes the bar apart into the pieces both splits share, and each travels to its
 * place in the other one. The card draws what is true and this lays the motion over it: `rest` takes all of it away, so
 * however fast it is pressed nothing is left half moved. Under Reduce Motion the change is simply there. */
import { flushSync } from 'svelte';
import { CLEAR_MS } from '#lib/components/home/month/leaves-show.svelte.ts';
import { Player, browserLeavesEnv, type LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import { comeFrom, lift, placeOf, sliceOf, slideFrom, type Place } from '#lib/components/motion/travel.ts';
import { nearest, type PartPiece } from './parts.ts';

/** How far a chosen part stands out of the bar, as `.pc-seg.on` draws it. */
export const UP_PX = 9;
export const REGROUP_MS = 640;
const CLOSE_MS = 160;
/** How far the pieces part as they cross, one up and the next down, so none slides through its neighbour. */
const APART_PX = 12;
const TRAVEL = 'cubic-bezier(0.45, 0, 0.15, 1)';
/** The most of a long part that goes down to its row. */
const COLOUR_PX = 60;

/** A piece where it now rests on the bar, in px from the bar's own left. */
export interface DrawnPiece {
	id: string;
	tone: PartPiece['tone'];
	left: number;
	width: number;
}

/** Everything after a part of the page, out to the page itself: what moves when that part grows or shrinks. */
function after(node: Element | null): HTMLElement[] {
	const all: HTMLElement[] = [];
	for (let on = node; on && on.id !== 'main'; on = on.parentElement)
		for (let next = on.nextElementSibling; next; next = next.nextElementSibling) all.push(next as HTMLElement);
	return all;
}

export class PartLift {
	/** The bar's pieces while it regroups. */
	pieces = $state.raw<readonly DrawnPiece[]>([]);
	readonly #env: LeavesEnv;
	readonly #player: Player;

	constructor(env: LeavesEnv = browserLeavesEnv()) {
		this.#env = env;
		this.#player = new Player(env);
	}

	/** Takes every motion away: what is left is what is true. */
	rest(): void {
		this.#player.stop();
		this.pieces = [];
	}

	/** The part nearest a press on the bar. */
	at(card: HTMLElement, x: number): string | undefined {
		return nearest(
			[...segsOf(card)].map(([id, seg]) => {
				const { left, width } = placeOf(seg);
				return { id, left, right: left + width };
			}),
			x
		);
	}

	/** `change` chooses the part `to`, or none: what was up goes back, and the new one lifts and tells its row. */
	choose(card: HTMLElement, to: string | undefined, change: () => void): void {
		this.rest();
		const was = card.querySelector<HTMLElement>('.pc-seg.on')?.dataset.part;
		change();
		flushSync();
		if (was === to || this.#env.reduced()) return;
		const player = this.#player;
		const segs = segsOf(card);
		if (was !== undefined && segs.has(was)) lift(player, segs.get(was), false, UP_PX);
		const seg = to === undefined ? undefined : segs.get(to);
		if (!seg) return;
		const up = placeOf(seg);
		lift(player, seg, true, UP_PX);
		player.move(
			card.querySelector<HTMLElement>('.pc-say'),
			[{ transform: 'translateY(-8px)' }, { transform: 'none' }],
			260
		);
		const width = Math.min(up.width, COLOUR_PX);
		const colour = { ...up, left: up.left + (up.width - width) / 2, top: up.top + UP_PX, width };
		comeFrom(player, card.querySelector<HTMLElement>('.pc-lrow.on .pc-sw'), colour, { ms: 420, lift: UP_PX });
	}

	/** `change` shows the other split, `side` of `pieces`; with no pieces it is simply shown. */
	regroup(card: HTMLElement, pieces: readonly PartPiece[], side: 0 | 1, change: () => void): void {
		this.rest();
		const moving = pieces.length > 0 && !this.#env.reduced();
		const player = this.#player;
		const were = moving ? spotsOf(card, pieces, side === 0 ? 1 : 0) : undefined;
		const slide = moving ? slideFrom(player, after(card.querySelector('.pc-cols'))) : undefined;
		change();
		flushSync();
		const bar = card.querySelector<HTMLElement>('.pc-bar');
		if (!were || !bar) return;
		const home = placeOf(bar);
		const are = spotsOf(card, pieces, side);
		slide?.();
		this.pieces = pieces.flatMap(({ id, tone }) => {
			const spot = are.get(id);
			return spot ? [{ id, tone, left: spot.left - home.left, width: Math.max(1, spot.width - 1) }] : [];
		});
		flushSync();
		card.querySelectorAll<HTMLElement>('.pc-piece').forEach((node, i) => {
			const [from, to] = [were.get(node.dataset.piece ?? ''), placeOf(node)];
			if (!from || !to.width) return;
			const x = `${String(from.left - to.left)}px`;
			const y = from.top - to.top;
			const long = `scaleX(${String(from.width / to.width)})`;
			const apart = i % 2 ? APART_PX : -APART_PX;
			player.move(
				node,
				[
					{ transform: `translate(${x}, ${String(y)}px) ${long}` },
					{ transform: `translate(${x}, ${String(y + apart)}px) ${long}`, offset: 0.22 },
					{ transform: `translate(0px, ${String(apart)}px) scaleX(1)`, offset: 0.75 },
					{ transform: 'translate(0px, 0px) scaleX(1)' }
				],
				REGROUP_MS,
				{ easing: TRAVEL }
			);
		});
		// each new part then closes over its pieces, in its own colour
		for (const seg of segsOf(card).values())
			player.move(seg, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], CLOSE_MS, {
				delay: REGROUP_MS
			});
		player.later(
			() => {
				this.rest();
			},
			REGROUP_MS + CLOSE_MS + CLEAR_MS
		);
	}
}

const segsOf = (card: HTMLElement): Map<string, HTMLElement> =>
	new Map([...card.querySelectorAll<HTMLElement>('.pc-seg')].map((seg) => [seg.dataset.part ?? '', seg]));

/** Where each piece stands on the bar as it is now drawn. */
function spotsOf(card: HTMLElement, pieces: readonly PartPiece[], side: 0 | 1): Map<string, Place> {
	// a part that is up is measured where it stood
	const home = card.querySelector<HTMLElement>('.pc-bar');
	const top = home ? placeOf(home).top : 0;
	const segs = segsOf(card);
	return new Map(
		pieces.flatMap(({ id, spots }): [string, Place][] => {
			const { part, at, long } = spots[side];
			const seg = segs.get(part);
			return seg ? [[id, sliceOf({ ...placeOf(seg), top }, at, long)]] : [];
		})
	);
}

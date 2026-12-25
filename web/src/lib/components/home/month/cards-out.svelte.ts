/** What is out of its place on Home (MA-484, the pick 2a "Follow the money"), one thing at a time for the whole page: what
 * is owed, sent out to the loans' own bars from its bar on their card or from the headline's; what is ours, lifted out of
 * the headline's bar; or a kind, lifted out of the ring. The page draws what is true with a piece out or in, and
 * `LoansTrip` lays the pieces' way over it, so stopping it at any moment leaves the page true. */
import { RETURN_MS, comeFrom, goTo, placeOf, sliceOf, waitOf, type Place } from '#lib/components/motion/travel.ts';
import type { HomeChoice } from './choice.svelte.ts';
import { slicesOf, type LoanPiece } from './cards.ts';
import { Player, browserLeavesEnv, type LeavesEnv } from './leaves-motion.ts';

/** The two bars whose pieces go to the loans' own: the one on their card, and the owed end of the headline's. */
export type Source = 'loans' | 'owed';
type Out = Source | 'ours' | { kind: string };

export class HomeOut {
	readonly #choice: HomeChoice;
	#what = $state.raw<Out | undefined>();
	/** Whose pieces are over the loans' bars, until the last of them is home. */
	away = $state<Source | undefined>();
	/** Whether anything has been pressed yet, so there is something to say. */
	pressed = $state(false);
	/** The headline's bar, where it is drawn. */
	split = $state.raw<HTMLElement | undefined>();
	#at = 0;
	#hidden = false;

	constructor(choice: HomeChoice) {
		this.#choice = choice;
	}

	get what(): Source | 'ours' | undefined {
		return typeof this.#what === 'string' ? this.#what : undefined;
	}

	/** The kind lifted out of the ring, while it is still the part picked. */
	get kind(): string | undefined {
		const what = this.#what;
		return typeof what === 'object' && this.#choice.part?.id === what.kind ? what.kind : undefined;
	}

	/** Sends this out and puts back what was; the one that is out goes back. */
	press(what: Source | 'ours'): void {
		this.#what = this.#what === what ? undefined : what;
		this.pressed = true;
	}

	/** Picks a kind, or lets it go, as a press on it always has, and lifts it with the pick. */
	choose(kind: string): void {
		this.#choice.choose(kind);
		this.#what = this.#choice.part?.id === kind ? { kind } : undefined;
	}

	/** Puts back whatever is out, a kind with its pick; says whether anything was. */
	back(): boolean {
		if (this.kind !== undefined) this.#choice.whole();
		else if (this.what === undefined) return false;
		this.#what = undefined;
		return true;
	}

	/** Another month, or amounts hidden or shown: a figure sent out was the last one's, so it goes back. */
	moved(at: number, hidden: boolean): void {
		if (at === this.#at && hidden === this.#hidden) return;
		this.#at = at;
		this.#hidden = hidden;
		if (this.what !== undefined) this.#what = undefined;
	}
}

const outs = new WeakMap<HomeChoice, HomeOut>();
/** The page's one: the panel and the cards share a choice, so they share what is out. */
export function outOf(choice: HomeChoice): HomeOut {
	let out = outs.get(choice);
	if (!out) outs.set(choice, (out = new HomeOut(choice)));
	return out;
}

/** What the loans' card has on the page when its pieces go or come back. */
export interface Trip {
	/** The bar on the card; not there when its pieces cannot be drawn. */
	bar: Element | undefined;
	/** The pieces at rest over the loans' own bars, in the loans' order: those with a row on the page. */
	nodes: readonly HTMLElement[];
	pieces: readonly LoanPiece[];
	at: number;
	/** What is owed against what is owned at the month shown. */
	owedShare: number;
}

export class LoansTrip {
	readonly #player: Player;
	#sent = 0;

	constructor(env: LeavesEnv = browserLeavesEnv()) {
		this.#player = new Player(env);
	}

	/** Sends the pieces out from where they stood, or brings them home. */
	turn(out: HomeOut, to: Source | undefined, trip: Trip): void {
		this.#player.stop();
		const calm = this.#player.env.reduced();
		if (to) {
			this.#sent = trip.at;
			out.away = to;
			if (calm) return;
			const from = this.#places(out, to, trip);
			trip.nodes.forEach((node, i) => {
				const place = from[i];
				if (place) comeFrom(this.#player, node, place, { delay: waitOf(i, 40), ms: 640 });
			});
			return;
		}
		if (!out.away) return;
		// at another month, or with amounts hidden, the places they left are not there any more
		if (calm || trip.at !== this.#sent || trip.nodes.length === 0) {
			out.away = undefined;
			return;
		}
		const home = this.#places(out, out.away, trip);
		trip.nodes.forEach((node, i) => {
			const place = home[i];
			if (place) goTo(this.#player, node, place, { delay: waitOf(i) });
		});
		this.#player.later(
			() => {
				this.stop(out);
			},
			RETURN_MS + waitOf(trip.nodes.length - 1)
		);
	}

	/** Everything stands where it rests: the pieces out, or home. */
	stop(out: HomeOut): void {
		this.#player.stop();
		if (out.what !== out.away) out.away = undefined;
	}

	#places(out: HomeOut, from: Source, { bar, pieces, owedShare }: Trip): Place[] {
		const node = from === 'loans' ? bar : out.split;
		if (!node) return [];
		const whole = placeOf(node);
		const end = from === 'loans' ? whole : sliceOf(whole, 1 - owedShare, owedShare);
		return slicesOf(pieces, from === 'owed').map(({ at, part }) => sliceOf(end, at, part));
	}
}

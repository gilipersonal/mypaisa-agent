/** What is moving on the calendar leaves (MA-481), and when: the card's arrival, once, as it is first seen; the leaves
 * that tear and the coins that fly as the month shown passes a day; the leaves that flip back. The card draws what is
 * true at the month shown, and this lays the motion over it: `rest` takes all of it away, so however fast the line is
 * slid the card settles on the truth. Under Reduce Motion nothing here ever starts. */
import type { Decimal } from '#lib/formatting/money.ts';
import type { Payout, Payouts } from '#lib/wealth/home.ts';
import { totalAt } from './cards.ts';
import {
	STEP_MS,
	Player,
	arrivalOf,
	browserLeavesEnv,
	fade,
	fill,
	flap,
	flightOf,
	flipBack,
	fly,
	rise,
	scheduleOf,
	swell,
	tear,
	totalTrack,
	type Flight,
	type LeavesEnv
} from './leaves-motion.ts';
import { flipsOf, isDayPaid, type Leaf, type PayDay } from './leaves.ts';

/** What the card is showing. */
export interface Shown {
	payouts: Payouts;
	/** The payouts by their day (`daysOf`), in the order they are drawn. */
	days: readonly PayDay[];
	at: number;
	/** Amounts are hidden, so no figure rolls. */
	hidden: boolean;
}

/** An amount on its way to the total. */
export interface Coin extends Flight {
	payout: Payout;
}

/** A leaf that flips past; the first lies on the pad already. */
export interface Past {
	leaf: Leaf;
	delay: number;
	lies: boolean;
}

const COUNT_MS = 750;
/** From the card being seen to its arrival, and from the end of a motion to all of it being cleared away. */
export const SEEN_MS = 160;
export const CLEAR_MS = 120;

export class LeavesShow {
	/** The card is not seen yet, so what will arrive is kept back. */
	held = $state(false);
	/** The head's figure and each payout's, while they roll. */
	total = $state.raw<Decimal | undefined>();
	gets = $state.raw<readonly Decimal[] | undefined>();
	coins = $state.raw<readonly Coin[]>([]);
	/** The leaves flipping past, by their day. */
	past = $state.raw<Readonly<Record<string, readonly Past[]>>>({});

	readonly #env: LeavesEnv;
	readonly #player: Player;
	#card: HTMLElement | undefined;
	#shown: Shown | undefined;
	#unwatch = (): void => undefined;

	constructor(env: LeavesEnv = browserLeavesEnv()) {
		this.#env = env;
		this.#player = new Player(env);
	}

	/** The card is on the page: it waits to be seen, after the curtain if that is down. Returns what stops everything. */
	open(card: HTMLElement, shown: Shown): () => void {
		this.#card = card;
		this.#shown = shown;
		if (!this.#env.reduced()) {
			this.held = true;
			const watch = () => {
				this.#unwatch = this.#env.seen(card, () => {
					this.#unwatch = this.#env.later(() => {
						this.#arrive();
					}, SEEN_MS);
				});
			};
			if (this.#env.curtained()) this.#unwatch = this.#env.onLift(watch);
			else watch();
		}
		return () => {
			this.#unwatch();
			this.rest();
			this.held = false;
			this.#card = undefined;
		};
	}

	/** Takes every motion away: what is left is what is true. */
	rest(): void {
		this.#player.stop();
		this.total = undefined;
		this.gets = undefined;
		this.coins = [];
		this.past = {};
	}

	/** The card now shows this, and has been drawn so. Another document, or amounts hidden or shown, simply changes. */
	turn(now: Shown): void {
		const was = this.#shown;
		this.#shown = now;
		if (was?.payouts !== now.payouts || was.hidden !== now.hidden) {
			this.rest();
			return;
		}
		const turned = now.days.flatMap((day, i) => {
			const paid = isDayPaid(day, now.at);
			return paid === isDayPaid(day, was.at) ? [] : [{ day, i, paid }];
		});
		const other = was.at > 0 !== now.at > 0;
		// Nothing came or went: what is on its way is still going to the right place.
		if (turned.length === 0 && !other) return;
		const from = this.total ?? totalAt(now.payouts, was.at).amount;
		this.rest();
		if (this.held || !this.#card || this.#env.reduced()) return;

		const player = this.#player;
		const drawn = this.#parts(this.#card);
		const card = this.#card.getBoundingClientRect();
		const figure = drawn.figure?.getBoundingClientRect();
		const times = scheduleOf(turned.map(({ day, paid }) => (paid ? day.rows.length : 0)));
		const coins: Coin[] = [];
		let land = 0;
		turned.forEach(({ day, i, paid }, order) => {
			if (paid) tear(player, drawn.days[i], times[order]?.tear ?? 0);
			else flipBack(player, drawn.days[i], order * STEP_MS);
			const first = now.days.slice(0, i).reduce((n, d) => n + d.rows.length, 0);
			day.rows.forEach((payout, r) => {
				const time = times[order]?.coins[r];
				const amount = drawn.amounts[first + r];
				fill(player, drawn.fills[first + r], paid, time ? time.land - 60 : 0);
				if (!time || !amount || !figure) return;
				land = time.land;
				coins.push({ payout, ...flightOf(card, amount.getBoundingClientRect(), figure, time.leave) });
			});
		});
		this.coins = coins;
		if (land > 0) swell(player, drawn.figure, land - 20);
		if (other) fade(player, drawn.figure);
		fade(player, drawn.say);

		// From today to a month ahead the figure is another one: what has paid, from nought. Back at today it is there at once.
		const to = totalAt(now.payouts, now.at).amount;
		const start = !other ? from : now.at > 0 ? '0' : to;
		if (!now.hidden && start !== to) {
			player.hold(drawn.figure);
			player.roll([totalTrack(start, to, Number(to) > Number(start) ? land : 0)], (figures) => {
				this.total = figures?.[0];
			});
		}
		this.#clearAfter(Math.max(land + 400, 380 + turned.length * STEP_MS));
	}

	/** Plays a coin's flight, and a leaf's flip past, as each is drawn. */
	fly(node: HTMLElement, coin: Coin): void {
		fly(this.#player, node, coin);
	}
	flap(node: HTMLElement, past: Past): void {
		if (!past.lies) flap(this.#player, node, 230, past.delay);
	}

	/** The arrival: every pad starts at today and flips to its own day, one after another, and the amounts count up. */
	#arrive(): void {
		this.#unwatch = () => undefined;
		this.held = false;
		if (!this.#card || !this.#shown || this.#env.reduced()) return;
		const { payouts, days, at, hidden } = this.#shown;
		const player = this.#player;
		const drawn = this.#parts(this.#card);
		fade(player, drawn.say, 340, 80);
		drawn.segments.forEach((segment, i) => {
			player.move(segment, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 520, { delay: 120 + i * STEP_MS });
		});
		const past: Record<string, Past[]> = {};
		const tracks = [{ from: '0', to: totalAt(payouts, at).amount, delay: 120, ms: COUNT_MS }];
		let end = 0;
		days.forEach((day, i) => {
			const li = drawn.days[i];
			const paid = isDayPaid(day, at);
			const flips = paid ? [] : flipsOf(day);
			const times = arrivalOf(i, flips.length);
			rise(player, li?.querySelector<HTMLElement>('.hm-leaf'), times.start);
			rise(player, li?.querySelector<HTMLElement>('.hm-body'), times.start + 40);
			// a paid day has no leaf to flip to: its tick rises with its pad
			if (!paid) flap(player, li?.querySelector<HTMLElement>('.hm-face'), 460, times.own);
			past[day.on] = flips.map((leaf, j) => ({ leaf, delay: times.past[j] ?? 0, lies: j === 0 }));
			day.rows.forEach((p, r) => {
				tracks.push({ from: '0', to: p.gets.amount, delay: times.start + 80 + r * STEP_MS, ms: COUNT_MS });
			});
			end = Math.max(end, times.own + 460, times.start + 80 + day.rows.length * STEP_MS + COUNT_MS);
		});
		this.past = past;
		if (!hidden) {
			for (const node of [drawn.figure, ...drawn.amounts]) player.hold(node);
			player.roll(tracks, (figures) => {
				this.total = figures?.[0];
				this.gets = figures?.slice(1);
			});
		}
		this.#clearAfter(end);
	}

	#clearAfter(ms: number): void {
		this.#player.later(() => {
			this.rest();
		}, ms + CLEAR_MS);
	}

	#parts(card: HTMLElement) {
		const all = (what: string) => [...card.querySelectorAll<HTMLElement>(what)];
		return {
			days: all('.hm-day'),
			segments: all('.hm-strip i'),
			fills: all('.hm-strip u'),
			amounts: all('.hm-gets'),
			figure: card.querySelector<HTMLElement>('.hm-fig'),
			say: card.querySelector<HTMLElement>('.hm-say')
		};
	}
}

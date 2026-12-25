// MA-481: what moves on the calendar leaves, on a made-up card whose clock a test turns: what is played, that it always
// ends at what is true, and that a stopped card, Reduce Motion or a fast slide leaves nothing running.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Payout, Payouts } from '#lib/wealth/home.ts';
import { browserLeavesEnv, scheduleOf, totalTrack, type LeavesEnv } from './leaves-motion.ts';
import { CLEAR_MS, LeavesShow, SEEN_MS, type Shown } from './leaves-show.svelte.ts';
import { daysOf } from './leaves.ts';

interface Play {
	name: string;
	frames: Keyframe[];
	delay: number;
	ms: number;
	live: boolean;
}

/** A card with its parts by their classes; every animation it is asked for is kept. */
function drawn(days: number, rows: number, strip = true) {
	const plays: Play[] = [];
	const parts = new Map<string, HTMLElement>();
	const node = (name: string, x = 0, y = 0): HTMLElement => {
		const had = parts.get(name);
		if (had) return had;
		const made = {
			style: { minWidth: '' },
			offsetWidth: 80,
			getBoundingClientRect: () => ({ left: 100 + x, top: 200 + y }),
			querySelector: (what: string) => node(`${name} ${what}`),
			querySelectorAll: (what: string) => {
				const many = what === '.hm-day' ? days : what === '.hm-gets' || strip ? rows : 0;
				return Array.from({ length: many }, (_, i) => node(`${what}#${String(i)}`, 300, 100 + i * 50));
			},
			animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => {
				const play = { name, frames, delay: how.delay ?? 0, ms: Number(how.duration), live: true };
				plays.push(play);
				return { cancel: () => (play.live = false) };
			}
		} as unknown as HTMLElement;
		parts.set(name, made);
		return made;
	};
	const card = node('card');
	const live = (what = '') => plays.filter((p) => p.live && p.name.includes(what));
	return { card, node, plays, live };
}

function fakeEnv(opts: { reduced?: boolean; curtained?: boolean } = {}) {
	const frames = new Map<number, (t: number) => void>();
	const timers = new Set<{ go: () => void; ms: number }>();
	let id = 0;
	let see: (() => void) | undefined;
	let lift: (() => void) | undefined;
	const env: LeavesEnv = {
		reduced: () => opts.reduced ?? false,
		curtained: () => opts.curtained ?? false,
		onLift: (go) => {
			lift = go;
			return () => (lift = undefined);
		},
		seen: (_card, go) => {
			see = go;
			return () => (see = undefined);
		},
		frame: (step) => {
			frames.set(++id, step);
			return id;
		},
		cancel: (n) => frames.delete(n),
		later: (go, ms) => {
			const timer = { go, ms };
			timers.add(timer);
			return () => timers.delete(timer);
		},
		spring: () => 'ease'
	};
	return {
		env,
		see: () => see?.(),
		lift: () => lift?.(),
		watching: () => see !== undefined || lift !== undefined,
		waiting: () => frames.size + timers.size,
		tick: (t: number) => {
			const now = [...frames.values()];
			frames.clear();
			for (const step of now) step(t);
		},
		/** Runs every timer that is waiting, and says after how long each was due. */
		ring: () => {
			const now = [...timers];
			timers.clear();
			for (const timer of now) timer.go();
			return now.map((timer) => timer.ms);
		}
	};
}

const gbp = (amount: number) => ({ amount: String(amount), currency: 'GBP' }) as const;
const payout = (id: string, on: string, days: number, atMonth: number, gets: number, soFar: number): Payout => ({
	...{ id, name: id, href: `/assets/${id}`, whose: 'Akash', day: on, wait: 'in a while', place: id },
	...{ on, days, atMonth, gets: gbp(gets), soFar: gbp(soFar) }
});
const PAYOUTS: Payouts = {
	items: [
		payout('a', '2027-02-14', 52, 2, 100, 100),
		payout('b', '2027-02-14', 52, 2, 50, 150),
		payout('c', '2027-06-03', 161, 6, 600, 750)
	],
	total: gbp(750),
	more: 0
};
const DAYS = daysOf(PAYOUTS.items);
const at = (month: number, more: Partial<Shown> = {}): Shown => ({
	...{ payouts: PAYOUTS, days: DAYS, at: month, hidden: false },
	...more
});

/** A card already seen and at rest, at a month. */
function settled(month = 0, opts: { reduced?: boolean; hidden?: boolean; strip?: boolean } = {}) {
	const f = fakeEnv(opts);
	const c = drawn(DAYS.length, PAYOUTS.items.length, opts.strip);
	const show = new LeavesShow(f.env);
	const stop = show.open(c.card, at(month, { hidden: opts.hidden ?? false }));
	f.see();
	f.ring();
	f.ring();
	c.plays.length = 0;
	return { ...f, ...c, show, stop };
}
const nothingLeft = (s: ReturnType<typeof settled>) => {
	expect(s.live()).toEqual([]);
	expect(s.waiting()).toBe(0);
	expect([s.show.total, s.show.gets, s.show.coins.length, Object.keys(s.show.past).length]).toEqual([
		undefined,
		undefined,
		0,
		0
	]);
	expect(s.node('card .hm-fig').style.minWidth).toBe('');
};

describe('MA-481 AC1: the card arrives once, as it is first seen', () => {
	it('MA-481 AC1: it is held until it is seen, then every pad flips from today to its own day and the amounts count up', () => {
		const f = fakeEnv();
		const c = drawn(DAYS.length, PAYOUTS.items.length);
		const show = new LeavesShow(f.env);
		show.open(c.card, at(0));
		expect(show.held).toBe(true);
		expect(c.plays).toEqual([]);
		f.see();
		expect(f.ring()).toEqual([SEEN_MS]);
		expect(show.held).toBe(false);
		expect(DAYS.map((d) => show.past[d.on]?.length)).toEqual([2, 3]);
		expect(show.past['2027-02-14']?.[0]).toMatchObject({ lies: true, leaf: { month: 'Dec', day: '24' } });
		expect([show.total, show.gets]).toEqual(['0', ['0', '0', '0']]);
		expect(c.node('card .hm-fig').style.minWidth).toBe('80px');
		expect(c.live('.hm-face').length).toBeGreaterThan(0);
		// the leaves under the last flip too, but the first, which lies there
		const past = show.past['2027-02-14'] ?? [];
		c.plays.length = 0;
		for (const p of past) show.flap(c.node('past'), p);
		expect(c.live('past')).toHaveLength(2);
		f.tick(0);
		f.tick(500);
		expect(Number(show.total)).toBeGreaterThan(0);
		f.tick(2000);
		expect([show.total, show.gets]).toEqual([undefined, undefined]);
		f.ring();
		expect([c.live().length, f.waiting(), Object.keys(show.past).length]).toEqual([0, 0, 0]);
	});

	it('MA-481 AC1: it waits for the curtain, and a month picked before it is seen plays nothing', () => {
		const f = fakeEnv({ curtained: true });
		const c = drawn(DAYS.length, PAYOUTS.items.length);
		const show = new LeavesShow(f.env);
		show.open(c.card, at(0));
		f.see();
		expect(f.waiting()).toBe(0);
		f.lift();
		show.turn(at(2));
		expect([c.plays.length, show.coins.length, show.held]).toEqual([0, 0, true]);
		f.see();
		f.ring();
		// the day already paid has no leaf to flip to
		expect([show.past['2027-02-14']?.length, show.past['2027-06-03']?.length]).toEqual([0, 3]);
		expect(c.live('.hm-day#0 .hm-face')).toHaveLength(0);
	});
});

describe('MA-481 AC2: the month passes a day', () => {
	it('MA-481 AC2: its leaf tears off, each amount flies to the total, and the total rolls to what has paid', () => {
		const s = settled();
		s.show.turn(at(2));
		expect(s.live('.hm-day#0 .hm-face')).toHaveLength(1);
		expect(s.live('.hm-day#1')).toHaveLength(0);
		expect(s.show.coins.map((c) => [c.payout.id, c.from.x, c.from.y])).toEqual([
			['a', 300, 100],
			['b', 300, 150]
		]);
		const [coin] = s.show.coins;
		if (!coin) throw new Error('no coin');
		s.show.fly(s.node('coin'), coin);
		expect(s.live('coin')).toHaveLength(2);
		expect(s.show.total).toBe('0');
		s.tick(0);
		s.tick(600);
		expect(s.show.total).toBe('0');
		s.tick(800);
		expect(Number(s.show.total)).toBeGreaterThan(0);
		s.tick(3000);
		expect(s.show.total).toBeUndefined();
		s.ring();
		nothingLeft(s);
	});

	it('MA-481 AC2: slid back, the leaf flips down over its tick and the strip empties, with nothing in flight', () => {
		const s = settled(6);
		s.show.turn(at(2));
		expect(s.live('.hm-day#1 .hm-done').map((p) => p.frames[0]?.visibility)).toEqual(['visible']);
		expect(s.live('.hm-strip u#2')[0]?.frames.map((f) => f.transform)).toEqual(['none', 'scaleX(0)']);
		expect(s.show.coins).toEqual([]);
		expect(s.show.total).toBe('750');
		s.show.turn(at(0));
		// back at today the figure is the five together, at once
		expect(s.show.total).toBeUndefined();
		s.ring();
		nothingLeft(s);
	});

	it('MA-481 AC2: a month on with nothing new leaves what is flying alone', () => {
		const s = settled();
		s.show.turn(at(2));
		const flying = s.show.coins;
		s.show.turn(at(3));
		expect(s.show.coins).toBe(flying);
		expect(s.live().length).toBe(s.plays.length);
		// but a first month ahead with nothing paid is another figure, which fades in
		const t = settled();
		t.show.turn(at(1));
		expect(t.live().map((p) => p.name)).toEqual(['card .hm-fig', 'card .hm-say']);
		expect(t.show.total).toBeUndefined();
	});

	it('MA-481 AC2: coins leave one after another, and the total starts as the first lands', () => {
		const times = scheduleOf([2, 1]);
		const leaves = times.flatMap((t) => t.coins.map((c) => c.leave));
		expect(leaves).toEqual([90, 157.5, 315]);
		expect(times.map((t) => t.tear)).toEqual([0, 90]);
		expect(totalTrack('0', '9', 915)).toMatchObject({ delay: 640, ms: 535 });
		expect(totalTrack('9', '0', 0)).toMatchObject({ delay: 0, ms: 300 });
	});
});

describe('MA-481 AC4: nothing is left running', () => {
	it('MA-481 AC4: under Reduce Motion nothing is held, played, rolled or watched', () => {
		const f = fakeEnv({ reduced: true });
		const c = drawn(DAYS.length, PAYOUTS.items.length);
		const show = new LeavesShow(f.env);
		show.open(c.card, at(0));
		expect([show.held, f.watching()]).toEqual([false, false]);
		for (const month of [6, 0, 2]) show.turn(at(month));
		expect([c.plays.length, f.waiting(), show.coins.length, show.total]).toEqual([0, 0, 0, undefined]);
	});

	it('MA-481 AC4: Reduce Motion turned on while the card waits to be seen lands it at once', () => {
		const opts = { reduced: false };
		const f = fakeEnv(opts);
		const c = drawn(DAYS.length, PAYOUTS.items.length);
		const show = new LeavesShow(f.env);
		show.open(c.card, at(0));
		opts.reduced = true;
		f.see();
		f.ring();
		expect([show.held, c.plays.length, f.waiting()]).toEqual([false, 0, 0]);
	});

	it.each([
		['before it is seen', 0],
		['seen, about to arrive', 1],
		['as it arrives', 2],
		['with coins in flight', 3]
	])('MA-481 AC4: a card that goes away %s stops everything', (_when, stage) => {
		const f = fakeEnv();
		const c = drawn(DAYS.length, PAYOUTS.items.length);
		const show = new LeavesShow(f.env);
		const stop = show.open(c.card, at(0));
		if (stage > 0) f.see();
		if (stage > 1) f.ring();
		if (stage > 2) show.turn(at(6));
		stop();
		expect([c.live().length, f.waiting(), show.held, show.coins.length, Object.keys(show.past).length]).toEqual([
			0,
			0,
			false,
			0,
			0
		]);
		show.turn(at(2));
		expect([c.live().length, f.waiting()]).toEqual([0, 0]);
	});

	it('MA-481 AC4: a fast slide back and forth settles on the truth, with one motion at a time', () => {
		const s = settled();
		for (const month of [2, 6, 2, 0, 1, 6, 3, 0, 6]) {
			s.show.turn(at(month));
			s.tick(month * 7);
		}
		expect(s.show.coins.map((c) => c.payout.id)).toEqual(['a', 'b', 'c']);
		expect(s.live('.hm-day#0 .hm-face').filter((p) => p.name.endsWith('.hm-face'))).toHaveLength(1);
		const [due = 0] = s.ring();
		expect(due).toBeGreaterThan(CLEAR_MS);
		nothingLeft(s);
	});

	it('MA-481 AC4: another document or a change of Hide amounts simply changes', () => {
		for (const next of [at(6, { payouts: { ...PAYOUTS } }), at(6, { hidden: true })]) {
			const s = settled();
			s.show.turn(at(2));
			s.show.turn(next);
			nothingLeft(s);
		}
	});
});

describe('MA-481 AC5: amounts hidden, or not the reader’s to know', () => {
	it('MA-481 AC5: with amounts hidden the leaves still tear, and no figure rolls', () => {
		const s = settled(0, { hidden: true });
		s.show.turn(at(2, { hidden: true }));
		expect(s.show.coins).toHaveLength(2);
		expect(s.show.total).toBeUndefined();
		expect(s.live('.hm-face').length).toBeGreaterThan(0);
	});

	it('MA-481 AC5: with no strip there is none to fill', () => {
		const s = settled(0, { strip: false });
		s.show.turn(at(2));
		expect(s.live('.hm-strip')).toEqual([]);
		expect(s.show.coins).toHaveLength(2);
	});
});

class Watch {
	static tell: ((seen: { intersectionRatio: number }[]) => void) | undefined;
	static stopped = 0;
	constructor(tell: typeof Watch.tell) {
		Watch.tell = tell;
	}
	observe(): void {
		return undefined;
	}
	disconnect(): void {
		Watch.stopped += 1;
	}
}

describe('the browser’s environment', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('MA-481 AC4: watches until enough of the card is seen, and stops watching', () => {
		Watch.stopped = 0;
		vi.stubGlobal('IntersectionObserver', Watch);
		const go = vi.fn();
		const stop = browserLeavesEnv().seen({} as Element, go);
		Watch.tell?.([{ intersectionRatio: 0.1 }]);
		Watch.tell?.([]);
		expect(go).not.toHaveBeenCalled();
		Watch.tell?.([{ intersectionRatio: 0.1 }, { intersectionRatio: 0.4 }]);
		expect([go.mock.calls.length, Watch.stopped]).toEqual([1, 1]);
		stop();
		expect(Watch.stopped).toBe(2);
	});

	it('MA-481 AC4: a browser that does not know the spring is given a plain ease', () => {
		vi.stubGlobal('CSS', { supports: () => true });
		expect(browserLeavesEnv().spring()).toMatch(/^linear/);
		vi.stubGlobal('CSS', { supports: () => false });
		expect(browserLeavesEnv().spring()).toMatch(/^cubic-bezier/);
	});
});

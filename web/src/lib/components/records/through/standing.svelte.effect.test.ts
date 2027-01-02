// MA-501 (1b): where an asset's page stands, turned by hand here: a date, a part, a figure tried, and what is said of each.
// The effects run as the browser runs them. The record and every figure are made up.
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import type { PicFact, Picture, TimeStop } from '#lib/wealth/picture.ts';
import type { WhatIf } from '#lib/wealth/trail.ts';
import type { Through } from '../../through/types.ts';
import { Standing, type Ground } from './standing.svelte.ts';

const gbp = (n: number) => ({ amount: String(n), currency: 'GBP' as const });
const stop = (id: string, day: string, fig: number, more: Partial<TimeStop> = {}): TimeStop => ({
	id,
	mark: 'value',
	name: 'Valued',
	label: day,
	day,
	short: day,
	fig: gbp(fig),
	text: [{ text: `On ${day}.` }],
	at: 0,
	...more
});
const put = (fig: number) => [{ key: 'in', label: 'Put in', fig: gbp(fig), tone: 'in' as const }];
const STOPS = [
	stop('value:0', '2024-01-01', 10),
	stop('value:1', '2025-01-01', 20, { pairs: put(8) }),
	stop('value:2', '2026-01-01', 30, { pairs: put(9), lights: ['in'] })
];
const FACTS: PicFact[] = [
	{ id: 'price', label: 'Price', fig: gbp(3), lights: ['units'] },
	{ id: 'units', label: 'Units', text: '10', lights: ['units'] },
	{ id: 'first', label: 'First valued', text: '2024', lights: ['value:0'] },
	{ id: 'whose', label: 'Whose', text: 'Yours' }
];
const [PRICE, UNITS, FIRST, WHOSE] = FACTS as [PicFact, PicFact, PicFact, PicFact];
const PICTURE: Picture = {
	today: '2026-12-23',
	rest: [{ text: 'At rest.' }],
	facts: FACTS,
	says: [{ key: 'units', text: [{ text: '10 at 3 each.' }] }]
};
const WHAT_IF = {
	label: 'If it grew by',
	stops: [
		{ say: { text: '0%' }, outs: [] },
		{ say: { text: '5%' }, outs: [] }
	]
} as unknown as WhatIf;

/** The engine, as far as the page knows it: a turn is under way until the test lets it end. */
class Turning {
	to = 0;
	here = 0;
	hour = 12;
	readonly asked: [place: number, ms: number][] = [];
	drawn = 0;
	readonly #on = new Map<string, ((to: never) => void)[]>();
	constructor(at = 0) {
		this.to = at;
		this.here = at;
	}
	on(what: string, tell: (to: never) => void): () => void {
		this.#on.set(what, [...(this.#on.get(what) ?? []), tell]);
		return () => undefined;
	}
	say(what: string, to?: unknown): void {
		for (const tell of this.#on.get(what) ?? []) tell(to as never);
		flushSync();
	}
	go(to: number, ms = 0): Promise<void> {
		this.asked.push([to, ms]);
		this.to = to;
		if (ms === 0) this.arrive();
		return Promise.resolve();
	}
	track(to: number): void {
		this.to = to;
		this.here = to;
		this.say('move', to);
	}
	redraw(): void {
		this.drawn += 1;
	}
	/** As it comes to a place on the way, and as it gets there. */
	pass(here: number): void {
		this.here = here;
		this.say('move', here);
	}
	arrive(): void {
		this.pass(this.to);
		this.say('stop', this.to);
	}
}

const START: Ground = {
	time: { shows: 'plain', here: 2, today: 2, stops: STOPS },
	picture: PICTURE,
	value: gbp(30),
	hidden: false,
	whatIf: WHAT_IF
};
function stood(over: Partial<Ground> = {}) {
	let ground = $state.raw<Ground>({ ...START, ...over });
	let page: Standing | undefined;
	const leave = $effect.root(() => {
		page = new Standing(() => ground);
	});
	flushSync();
	if (!page) throw new Error('no page');
	const stand = page;
	return {
		stand,
		leave,
		/** The record is read again. */
		read: (next: Partial<Ground>) => {
			ground = { ...ground, ...next };
			flushSync();
		},
		/** Its island is there. */
		island: (at = 2) => {
			const made = new Turning(at);
			const tries: unknown[] = [];
			stand.ready(made as unknown as Through, { try: (to) => void tries.push(to) });
			flushSync();
			return { made, tries };
		},
		words: () => stand.said.text.map((b) => b.text).join('')
	};
}
/** What a screen reader is told as it stands. */
const heard = (stand: Standing) => (stand.aloud ? stand.said.name : undefined);

describe('MA-501: where an asset’s page stands', () => {
	it('MA-501 R1-f302 R1-f202: a correction that adds an earlier date leaves the page on today’s figure', () => {
		const { stand, read, island, words, leave } = stood({
			time: { ...START.time, here: 0, today: 0, stops: [stop('value:0', '2026-01-01', 30)] }
		});
		const { made } = island(0);
		expect([stand.i, stand.resting, words()]).toEqual([0, true, 'On 2026-01-01.']);
		const filled = [stop('start:0', '2016-03-28', 1, { mark: 'opened' }), stop('value:0', '2026-01-01', 30)];
		read({ time: { ...START.time, here: 1, today: 1, stops: filled } });
		// the words at once, and the island that is built anew after them
		expect([stand.i, stand.resting, stand.said.fig, words()]).toEqual([1, true, gbp(30), 'On 2026-01-01.']);
		stand.ready(null);
		const again = island(0).made;
		expect([again.asked, stand.i, made.asked]).toEqual([[[1, 0]], 1, []]);
		leave();
	});

	it('MA-501 R1-f302: one that is put right while another date is in front stays on that date', () => {
		const { stand, read, island, leave } = stood();
		const { made } = island();
		stand.go(1, 0);
		expect(made.asked).toEqual([[1, 0]]);
		const more = [stop('start:0', '2016-03-28', 1, { mark: 'opened' }), ...STOPS];
		read({ time: { ...START.time, here: 3, today: 3, stops: more } });
		expect([stand.i, stand.stop?.day]).toEqual([2, '2025-01-01']);
		leave();
	});

	it('MA-501 R1-f306: an island that comes late goes to the date that was chosen before it', () => {
		const { stand, island, leave } = stood();
		stand.go(0);
		expect([stand.i, stand.said.fig]).toEqual([0, gbp(10)]);
		const { made } = island();
		expect([made.asked, made.to, stand.i]).toEqual([[[0, 0]], 0, 0]);
		// and one under the finger
		stand.ready(null);
		stand.track(1);
		expect([stand.i, island().made.asked]).toEqual([1, [[1, 0]]]);
		leave();
	});

	it('MA-501 R1-f204: while the island arrives the words are the date’s it comes to, and nothing is read out', () => {
		const { stand, island, leave } = stood();
		const { made } = island();
		for (const here of [0.2, 1.1, 1.8]) {
			made.pass(here);
			expect([stand.i, stand.resting, heard(stand)], String(here)).toEqual([2, true, undefined]);
			expect(stand.place).toBe(here);
		}
		made.arrive();
		expect([stand.i, stand.rested, heard(stand)]).toEqual([2, true, undefined]);
		leave();
	});

	it('MA-501: a turn passes every date on its way, and is read out once it has come to rest', () => {
		const { stand, island, leave } = stood();
		const { made } = island();
		stand.go(0);
		expect([made.asked, stand.i]).toEqual([[[0, 560]], 2]);
		made.pass(1.2);
		expect([stand.i, stand.rested, heard(stand)]).toEqual([1, false, undefined]);
		made.arrive();
		expect([stand.i, stand.home?.text, heard(stand)]).toEqual([0, 'Latest', 'Valued · 2024-01-01']);
		stand.back();
		made.arrive();
		expect([stand.i, stand.home]).toEqual([2, undefined]);
		leave();
	});

	it('MA-501 R2-f302: the way back is there from the first moment of a turn away from today’s, and while it lasts', () => {
		const { stand, island, leave } = stood();
		const { made } = island();
		const way = () => stand.home?.text;
		stand.go(0);
		expect([stand.i, way()]).toEqual([2, 'Latest']);
		made.pass(1.8);
		expect([stand.i, way()]).toEqual([2, 'Latest']);
		made.arrive();
		expect([stand.i, way()]).toEqual([0, 'Latest']);
		// pressed, it stays until today's figure is back
		stand.back();
		expect(way()).toBe('Latest');
		made.pass(1.2);
		expect(way()).toBe('Latest');
		made.pass(1.8);
		expect([stand.i, way()]).toEqual([2, undefined]);
		made.arrive();
		// a turn that a finger takes hold of is under way no more, and one to today's goes nowhere
		stand.go(0);
		made.say('grab');
		expect(way()).toBeUndefined();
		stand.go(2);
		expect(way()).toBeUndefined();
		// nor is one whose island has gone, or whose record is read again
		stand.go(0);
		stand.ready(null);
		flushSync();
		expect([stand.i, way()]).toEqual([2, undefined]);
		leave();
	});

	it('MA-501: a finger on the picture turns it, and a tap on a part goes near', () => {
		const { stand, island, words, leave } = stood();
		const { made } = island();
		made.say('grab');
		made.track(1);
		made.arrive();
		expect(heard(stand)).toBe('Valued · 2025-01-01');
		made.say('part', 'in');
		expect([stand.near, stand.said.name, stand.said.fig, words()]).toEqual(['in', 'Put in', gbp(8), 'On 2025-01-01.']);
		made.say('part', 'in');
		expect([stand.near, stand.left]).toEqual([null, 'in']);
		made.say('part', 'nothing');
		expect(stand.near).toBeNull();
		made.hour = 18;
		made.say('frame');
		expect(stand.sun).toBe(18);
		leave();
	});
});

describe('MA-501: near to a part of an asset', () => {
	it('MA-501 R1-f310: of two figures about one part, the one that was pressed is said, lit and let go', () => {
		const { stand, leave } = stood();
		const lit = () => FACTS.filter((f) => stand.isLit(f)).map((f) => f.id);
		const pressed = () => FACTS.filter((f) => stand.isPressed(f)).map((f) => f.id);
		stand.press(PRICE);
		expect([stand.said.name, lit(), pressed()]).toEqual(['Price', ['price'], ['price']]);
		// the other is no second press on the first
		stand.press(UNITS);
		expect([stand.said.name, lit(), pressed()]).toEqual(['Units', ['units'], ['units']]);
		stand.press(UNITS);
		expect([stand.near, lit(), pressed()]).toEqual([null, [], []]);
		leave();
	});

	it('MA-501 R1-f305: a figure of the band is today’s, so the picture turns back to today’s with it', () => {
		const { stand, island, words, leave } = stood();
		const { made } = island();
		stand.go(0, 0);
		stand.press(PRICE);
		expect(made.asked.at(-1)).toEqual([2, 480]);
		made.pass(1);
		made.arrive();
		expect([stand.i, stand.said.name, words()]).toEqual([2, 'Price', '10 at 3 each.']);
		// turned away from today it is no longer what stands there
		stand.track(1);
		flushSync();
		expect([stand.near, stand.said.fig]).toEqual([null, gbp(20)]);
		leave();
	});

	it('MA-501 R1-f305: a part the date in front says nothing of is left, and one it does is that date’s', () => {
		const { stand, island, leave } = stood();
		const { made } = island();
		expect(stand.look('in')).toBe(true);
		made.track(1);
		expect([stand.near, stand.said.fig]).toEqual(['in', gbp(8)]);
		made.track(0);
		expect([stand.near, stand.said.fig]).toEqual([null, gbp(10)]);
		expect(stand.look('in')).toBe(false);
		leave();
	});

	it('MA-501 R1-f203: what the scene lets go of at Escape leaves the way back to its label', () => {
		const { stand, leave } = stood();
		stand.near = 'in';
		expect([stand.home?.text, stand.left]).toEqual(['All of it', undefined]);
		stand.near = null;
		expect([stand.home, stand.left]).toEqual([undefined, 'in']);
		// another date's figures have labels of their own
		stand.go(1);
		expect(stand.left).toBeUndefined();
		leave();
	});

	it('MA-501 R2-f301: a figure that several dates add up to goes near its part, and the page stays on today’s', () => {
		const sofar: PicFact = { id: 'sofar', label: 'So far', fig: gbp(9), lights: ['in', 'value:1', 'value:2'] };
		const { stand, island, leave } = stood({ picture: { ...PICTURE, facts: [...FACTS, sofar] } });
		const { made } = island();
		expect(stand.leads(sofar)).toBe('part');
		stand.press(sofar);
		expect([made.asked, stand.i, stand.said.name, stand.said.fig]).toEqual([[], 2, 'So far', gbp(9)]);
		leave();
	});

	it('MA-501: a press on a figure goes to its date or its part, or is no press at all', () => {
		const { stand, leave } = stood();
		expect(FACTS.map((f) => stand.leads(f))).toEqual(['part', 'part', 'date', undefined]);
		stand.press(WHOSE);
		expect([stand.near, stand.i]).toEqual([null, 2]);
		stand.press(FIRST);
		expect([stand.i, stand.isPressed(FIRST)]).toEqual([0, false]);
		leave();
	});
});

describe('MA-501: a figure that is tried', () => {
	it('MA-501 R1-f312: the slider says each step itself, and the page’s own line says nothing of it', () => {
		const { stand, island, leave } = stood();
		const { made, tries } = island();
		stand.attempt(1);
		expect([stand.tried, stand.said.kind, stand.home?.text, heard(stand)]).toEqual([1, 'try', 'The record', undefined]);
		expect([tries.length, made.drawn]).toEqual([1, 1]);
		stand.back();
		expect([stand.tried, heard(stand)]).toEqual([undefined, 'Valued · 2026-01-01']);
		leave();
	});

	it('MA-501: tried from another date, it is today’s: the picture turns back and it stays tried', () => {
		const { stand, island, leave } = stood();
		const { made } = island();
		stand.go(0, 0);
		stand.attempt(1);
		expect(made.asked.at(-1)).toEqual([2, 420]);
		made.pass(1);
		made.arrive();
		expect([stand.tried, stand.i]).toEqual([1, 2]);
		// turned away, it is let go
		made.say('grab');
		made.track(1);
		expect(stand.tried).toBeUndefined();
		leave();
	});

	it('MA-501: with amounts hidden nothing stays tried, and a part that may not be said is left', () => {
		const apart = STOPS.map((s) => ({ ...s, pairs: (s.pairs ?? []).map((p) => ({ ...p, apart: true as const })) }));
		const { stand, read, leave } = stood({ time: { ...START.time, stops: apart } });
		stand.attempt(1);
		read({ whatIf: undefined, hidden: true });
		expect(stand.tried).toBeUndefined();
		read({ whatIf: WHAT_IF, hidden: false });
		stand.look('in');
		read({ hidden: true });
		expect([stand.near, stand.said.kind]).toEqual([null, 'date']);
		leave();
	});

	it('MA-501 QA2-a2: the picture is looked at anew as amounts are hidden, and as they are seen again', () => {
		const { read, island, leave } = stood();
		const { made, tries } = island();
		expect(made.drawn).toBe(0);
		read({ hidden: true });
		expect([made.drawn, tries.length]).toEqual([1, 1]);
		// read again with other amounts, it stays as it stands
		read({ value: gbp(31) });
		expect(made.drawn).toBe(1);
		read({ hidden: false });
		expect(made.drawn).toBe(2);
		leave();
	});
});

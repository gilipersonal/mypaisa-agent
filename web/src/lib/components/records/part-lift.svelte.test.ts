// MA-484 (2a, Follow the money): the bar of parts as real pieces. Where each piece sits in either split, then what moves
// on a made-up card: that a part lifts and goes back, that the bar regroups through its pieces, and that amounts hidden,
// a viewer's copy, Reduce Motion or a second press mid-flight leave only what is true.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import { CLEAR_MS } from '#lib/components/home/month/leaves-show.svelte.ts';
import { MASK } from '#lib/privacy/mask.ts';
import type { ChartPart, PartCross, PartsChart } from '#lib/wealth/records.ts';
import { PartLift, REGROUP_MS } from './part-lift.svelte.ts';
import PartsCases from './PartsCases.svelte';
import { clears, nearest, piecesOf, sayAt } from './parts.ts';

const part = (id: string, share: number, tone: ChartPart['tone'] = 'c1'): ChartPart => ({
	...{ id, label: `The ${id}`, sub: '', head: id, tone, share, shareText: `${String(Math.round(share * 100))}%` },
	...{ fig: { amount: String(share * 1000), currency: 'GBP' }, lists: [] }
});
const homes = part('homes', 0.5, 'c1');
const funds = part('funds', 0.3, 'c2');
const cash = part('cash', 0.2, 'c3');
const priya = part('priya', 0.6);
const ravi = part('ravi', 0.4, 'c2');
/** Sent in no order at all; Priya has no cash. */
const CROSS: PartCross[] = [
	{ a: 'cash', b: 'ravi', share: 0.2 },
	{ a: 'homes', b: 'ravi', share: 0.1 },
	{ a: 'funds', b: 'priya', share: 0.2 },
	{ a: 'homes', b: 'priya', share: 0.4 },
	{ a: 'funds', b: 'ravi', share: 0.1 }
];
const chart = (cross?: PartCross[]): PartsChart => ({
	title: 'What it is made of',
	of: 'of what we own',
	switches: [
		{ id: 'kind', label: 'Kind', line: 'By kind.', hidden: 'By kind.', parts: [homes, funds, cash] },
		{ id: 'owner', label: 'Owner', line: 'By owner.', hidden: 'By owner.', parts: [priya, ravi] }
	],
	...(cross ? { cross } : {})
});

describe('MA-484: where each piece sits in either split', () => {
	const pieces = piecesOf(chart(CROSS));

	it('none is lost, and they stand in the bar’s own order whatever order they were sent in', () => {
		const ids = ['homes|priya', 'homes|ravi', 'funds|priya', 'funds|ravi', 'cash|ravi'];
		expect(pieces.map((p) => p.id)).toEqual(ids);
		expect(piecesOf(chart([...CROSS].reverse())).map((p) => p.id)).toEqual(ids);
		expect(pieces.map((p) => p.tone)).toEqual(['c1', 'c1', 'c2', 'c2', 'c3']);
	});

	it('the pieces of a part fill it exactly, end to end, in both splits', () => {
		for (const [side, ids] of [
			[0, ['homes', 'funds', 'cash']],
			[1, ['priya', 'ravi']]
		] as const)
			for (const id of ids) {
				const mine = pieces.map((p) => p.spots[side]).filter((s) => s.part === id);
				let end = 0;
				for (const spot of mine) {
					expect(spot.at).toBeCloseTo(end, 10);
					expect(spot.long).toBeGreaterThan(0);
					end = spot.at + spot.long;
				}
				expect(end).toBeCloseTo(1, 10);
			}
	});

	it('a piece sent twice is one piece; one of nothing, or of a part the bar does not draw, is none', () => {
		const twice = piecesOf(
			chart([
				...CROSS.map((c) => ({ ...c, share: c.share / 2 })),
				...CROSS.map((c) => ({ ...c, share: c.share / 2 })),
				{ a: 'cash', b: 'priya', share: 0 },
				{ a: 'card', b: 'priya', share: 0.1 },
				{ a: 'cash', b: 'mani', share: 0.1 }
			])
		);
		expect(twice.map((p) => p.id)).toEqual(pieces.map((p) => p.id));
	});

	it('a viewer’s copy, one split, or a part with no pieces gives none at all', () => {
		expect(piecesOf(chart())).toEqual([]);
		expect(piecesOf(chart([]))).toEqual([]);
		expect(piecesOf({ ...chart(CROSS), switches: chart().switches.slice(0, 1) })).toEqual([]);
		expect(piecesOf(chart(CROSS.filter((c) => c.a !== 'cash')))).toEqual([]);
	});
});

describe('MA-484: the lifted part’s name, and a press on the bar', () => {
	it('is centred under its part and never leaves the bar, at either end or when it is as wide', () => {
		expect(sayAt({ x0: 100, x1: 200 }, 60, 320)).toBe(120);
		expect(sayAt({ x0: 0, x1: 10 }, 200, 320)).toBe(0);
		expect(sayAt({ x0: 310, x1: 320 }, 200, 320)).toBe(120);
		expect(sayAt({ x0: 310, x1: 320 }, 320, 320)).toBe(0);
	});

	it('a press takes the part it is on, or the nearest', () => {
		const bar = [
			{ id: 'a', left: 0, right: 100 },
			{ id: 'b', left: 102, right: 106 }
		];
		expect(nearest(bar, 50)).toBe('a');
		expect(nearest(bar, 101.5)).toBe('b');
		expect(nearest(bar, 400)).toBe('b');
		expect(nearest([], 1)).toBeUndefined();
	});

	it('the chosen part is out of the bar with its outline left and its name, figure and share under it', () => {
		const { body } = render(PartsCases, { props: { parts: chart(CROSS), chosen: 'funds' } });
		expect(body.match(/pc-slot(?=[ "])/g)).toHaveLength(1);
		const said =
			/<div class="pc-say[^>]*>(.*?)<\/div>/s
				.exec(body)?.[1]
				?.split(/<[^>]+>/)
				.join('') ?? '';
		expect(said).toContain('The funds');
		expect(said).toContain('£300');
		expect(said).toContain('30%');
		const none = render(PartsCases, { props: { parts: chart(CROSS) } }).body;
		expect(none).not.toMatch(/pc-say|pc-slot(?=[ "])|pc-piece/);
	});

	it('with amounts hidden its figure is the mask', () => {
		const { body } = render(PartsCases, { props: { parts: chart(CROSS), chosen: 'funds', on: true } });
		expect(body).toContain(MASK);
		expect(body).not.toContain('£300');
	});
});

/* ---------- a made-up card, 100 px in from the left, its bar 1000 px long ---------- */

interface Play {
	name: string;
	frames: Keyframe[];
	delay: number;
	live: boolean;
}

function drawn(lift: { pieces: PartLift['pieces'] }) {
	const plays: Play[] = [];
	let parts: ChartPart[] = [homes, funds, cash];
	let chosen: string | undefined;
	/** How far down the page what follows the card stands. */
	let below = 500;
	const node = (name: string, box: () => [left: number, top: number, width: number, height: number], more = {}) =>
		({
			...{ id: '', style: {}, dataset: {}, parentElement: null, nextElementSibling: null, ...more },
			getBoundingClientRect: () => {
				const [left, top, width, height] = box();
				return { left, top, width, height };
			},
			animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => {
				const play = { name, frames, delay: how.delay ?? 0, live: true };
				plays.push(play);
				return { cancel: () => (play.live = false) };
			}
		}) as unknown as HTMLElement;
	const seg = (p: ChartPart) => {
		const before = parts.slice(0, parts.indexOf(p)).reduce((sum, q) => sum + q.share, 0);
		const up = p.id === chosen ? 9 : 0;
		return node(`seg ${p.id}`, () => [100 + before * 1000, 200 - up, p.share * 1000, 36], { dataset: { part: p.id } });
	};
	const foot = node('foot', () => [100, below, 1000, 20]);
	const card = {
		querySelectorAll: (what: string) =>
			what === '.pc-seg'
				? parts.map(seg)
				: lift.pieces.map((p) =>
						node(`piece ${p.id}`, () => [100 + p.left, 200, p.width, 36], { dataset: { piece: p.id } })
					),
		querySelector: (what: string) => {
			const on = parts.find((p) => p.id === chosen);
			if (what === '.pc-bar') return node('bar', () => [100, 200, 1000, 36]);
			if (what === '.pc-cols') return { nextElementSibling: foot, parentElement: { id: 'main' } };
			if (!on) return null;
			return what === '.pc-seg.on' ? seg(on) : node(what, () => [120, 400, 14, 14]);
		}
	} as unknown as HTMLElement;
	return {
		card,
		plays,
		live: (what = '') => plays.filter((p) => p.live && p.name.includes(what)),
		pick: (id?: string) => () => {
			chosen = id;
		},
		show:
			(...now: ChartPart[]) =>
			() => {
				parts = now;
				chosen = undefined;
				below += 40;
			}
	};
}

function fakeEnv(reduced = false) {
	const timers = new Set<{ go: () => void; ms: number }>();
	const never = () => () => undefined;
	const env: LeavesEnv = {
		...{ reduced: () => reduced, curtained: () => false, onLift: never, seen: never, spring: () => 'ease' },
		...{ frame: () => 0, cancel: () => undefined },
		later: (go, ms) => {
			const timer = { go, ms };
			timers.add(timer);
			return () => timers.delete(timer);
		}
	};
	return { env, timers };
}

function setUp(reduced = false) {
	const { env, timers } = fakeEnv(reduced);
	const lift = new PartLift(env);
	return { lift, timers, ...drawn(lift) };
}
const PIECES = piecesOf(chart(CROSS));
const start = (p: Play | undefined) => String(p?.frames[0]?.transform);

describe('MA-484: a pressed part lifts out of the bar and its colour goes to its row', () => {
	it('lifts 9 px, drops its name, and sends its colour from where it stood; no other part moves', () => {
		const { lift, card, live, pick } = setUp();
		lift.choose(card, 'funds', pick('funds'));
		expect(live('seg').map((p) => [p.name, p.frames.at(-1)?.transform])).toEqual([['seg funds', 'translateY(-9px)']]);
		expect(live('.pc-say')).toHaveLength(1);
		// 60 px of its middle, at 720, from the bar's 200 to the row's 400
		expect(start(live('.pc-sw')[0])).toContain('translate(600px, -200px)');
	});

	it('pressing another swaps: the first goes back as the second lifts', () => {
		const { lift, card, live, pick } = setUp();
		lift.choose(card, 'funds', pick('funds'));
		lift.choose(card, 'cash', pick('cash'));
		expect(live('seg').map((p) => [p.name, p.frames.at(-1)?.transform])).toEqual([
			['seg funds', 'none'],
			['seg cash', 'translateY(-9px)']
		]);
		expect(live('.pc-sw')).toHaveLength(1);
	});

	it('Escape puts it back: it alone moves, and nothing is left up', () => {
		const { lift, card, live, pick } = setUp();
		lift.choose(card, 'funds', pick('funds'));
		expect(clears('Escape', 'funds')).toBe(true);
		lift.choose(card, undefined, pick());
		expect(live().map((p) => [p.name, p.frames.at(-1)?.transform])).toEqual([['seg funds', 'none']]);
	});

	it('a press on the bar takes the nearest part', () => {
		const { lift, card } = setUp();
		expect(lift.at(card, 650)).toBe('funds');
		expect(lift.at(card, 2000)).toBe('cash');
	});

	it('under Reduce Motion it is simply up, and simply back', () => {
		const { lift, card, plays, pick } = setUp(true);
		lift.choose(card, 'funds', pick('funds'));
		expect(card.querySelector<HTMLElement>('.pc-seg.on')?.dataset.part).toBe('funds');
		lift.choose(card, undefined, pick());
		expect(plays).toHaveLength(0);
	});
});

describe('MA-484: the switch regroups the bar through its pieces', () => {
	it('each piece rests in the new split, seen to come from the old one; then the new parts close over them', () => {
		const { lift, card, live, show, timers } = setUp();
		lift.regroup(card, PIECES, 1, show(priya, ravi));
		expect(lift.pieces.map((p) => [p.id, Math.round(p.left)])).toEqual([
			['homes|priya', 0],
			['homes|ravi', 600],
			['funds|priya', 400],
			['funds|ravi', 700],
			['cash|ravi', 800]
		]);
		// Ravi's homes stood at 400 of the bar and now rest at 600
		expect(start(live('piece homes|ravi')[0])).toMatch(/^translate\(-200(\.0+\d*)?px, 0px\)/);
		expect(live('piece')).toHaveLength(5);
		expect(live('seg').map((p) => [p.name, p.delay])).toEqual([
			['seg priya', REGROUP_MS],
			['seg ravi', REGROUP_MS]
		]);
		expect(start(live('foot')[0])).toBe('translateY(-40px)');

		const [clear] = timers;
		expect(clear?.ms).toBe(REGROUP_MS + 160 + CLEAR_MS);
		clear?.go();
		expect(lift.pieces).toEqual([]);
		expect(live()).toEqual([]);
	});

	it('and back, from where they were', () => {
		const { lift, card, live, show } = setUp();
		show(priya, ravi)();
		lift.regroup(card, PIECES, 0, show(homes, funds, cash));
		expect(lift.pieces.map((p) => Math.round(p.left))).toEqual([0, 400, 500, 700, 800]);
		expect(start(live('piece homes|ravi')[0])).toMatch(/^translate\((200|199\.9+\d*)px, 0px\)/);
	});

	it('a second press mid-flight starts again from what is true, with nothing of the first left', () => {
		const { lift, card, plays, live, show, pick, timers } = setUp();
		lift.regroup(card, PIECES, 1, show(priya, ravi));
		const first = [...plays];
		lift.regroup(card, PIECES, 0, show(homes, funds, cash));
		expect(first.every((p) => !p.live)).toBe(true);
		expect(live('piece')).toHaveLength(5);
		expect(timers.size).toBe(1);
		lift.choose(card, 'cash', pick('cash'));
		expect(lift.pieces).toEqual([]);
		expect(live('piece')).toEqual([]);
		expect(timers.size).toBe(0);
	});

	it('with no pieces (amounts hidden, or a viewer’s copy) or under Reduce Motion it just changes', () => {
		for (const [reduced, pieces] of [
			[false, []],
			[true, PIECES]
		] as const) {
			const { lift, card, plays, show, timers } = setUp(reduced);
			lift.regroup(card, pieces, 1, show(priya, ravi));
			expect(card.querySelectorAll('.pc-seg')).toHaveLength(2);
			expect([lift.pieces.length, plays.length, timers.size]).toEqual([0, 0, 0]);
		}
	});
});

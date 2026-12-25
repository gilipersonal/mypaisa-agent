// MA-484, the pick 2a "Follow the money", on Home: what is out of its place, what goes back and when, that a length is
// drawn only where it gives nothing away, and that a stopped, hurried or Reduce Motion trip leaves the page true.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';
import { HomeOut, LoansTrip, outOf, type Trip } from './cards-out.svelte.ts';
import { ROUND, dotOn, outward, piecesOf, slicesOf } from './cards.ts';
import { ALL, HomeChoice } from './choice.svelte.ts';
import HomeCase from './HomeCase.svelte';
import type { LeavesEnv } from './leaves-motion.ts';
import { loansSaid } from './panel.ts';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/', import.meta.url));
function golden(name: string): HomeMonths {
	const { page } = homeSeam(JSON.parse(readFileSync(`${GOLDEN}${name}.json`, 'utf8')) as components['schemas']['Home']);
	if (!page) throw new Error(`${name} has no page`);
	return page;
}
const strip = ({ part: _part, ...loan }: HomeLoan): HomeLoan => loan;
/** The board's page with a made-up part for each loan, and as it is with none. */
const PARTS = [0.5, 0.2, 0.15, 0.1, 0.05];
const bare: HomeMonths = { ...golden('board'), loans: golden('board').loans.map(strip) };
const board: HomeMonths = { ...bare, loans: bare.loans.map((l, i) => ({ ...l, part: PARTS[i] ?? 0 })) };

const fig = { amount: '1', currency: 'GBP' as const };
/** Two made-up loans: one half paid next month and done the month after, one that stays. */
const two: HomeLoan[] = [
	{
		id: 'a',
		name: 'A',
		short: 'A',
		href: '/',
		ends: '',
		atMonth: 2,
		part: 0.75,
		left: [1, 0.5].map((share) => ({ fig, share }))
	},
	{ id: 'b', name: 'B', short: 'B', href: '/', ends: '', part: 0.25, left: [{ fig, share: 1 }] }
];

describe('MA-484: the pieces of what is owed', () => {
	it('MA-484: one for each loan, emptying in its place as its loan does', () => {
		expect(piecesOf(two, 0, false)?.map((p) => [p.part, p.left])).toEqual([
			[0.75, 1],
			[0.25, 1]
		]);
		expect(piecesOf(two, 1, false)?.map((p) => p.left)).toEqual([0.5, 1]);
		expect(piecesOf(two, 2, false)?.map((p) => p.left)).toEqual([0, 1]);
	});

	it('MA-484: none with amounts hidden, for a viewer, or with one loan or none', () => {
		expect(piecesOf(two, 0, true)).toBeUndefined();
		expect(piecesOf(two.map(strip), 0, false)).toBeUndefined();
		expect(piecesOf([...two.slice(0, 1), ...two.slice(1).map(strip)], 0, false)).toBeUndefined();
		expect(piecesOf(two.slice(0, 1), 0, false)).toBeUndefined();
		expect(piecesOf([], 0, false)).toBeUndefined();
	});

	it('MA-484: on the card each keeps its place; in the headline’s owed end they close up', () => {
		const later = piecesOf(two, 1, false) ?? [];
		expect(slicesOf(later, false)).toEqual([
			{ at: 0, part: 0.375 },
			{ at: 0.75, part: 0.25 }
		]);
		expect(slicesOf(later, true)).toEqual([
			{ at: 0, part: 0.6 },
			{ at: 0.6, part: 0.4 }
		]);
		expect(slicesOf([{ id: 'a', part: 1, left: 0 }], true)).toEqual([{ at: 0, part: 0 }]);
	});

	it('MA-484: how many loans are left at a month is a count', () => {
		expect(loansSaid(two, 0)).toBe(', in 2 loans');
		expect(loansSaid(two, 2)).toBe(', in 1 loan');
		expect(loansSaid([], 0)).toBe('');
	});

	it('MA-484: a kind stands out from the middle of its arc, and its colour sets out from there', () => {
		const top = { id: 'a', from: ROUND - 10, long: 20 };
		expect(outward(top).x).toBeCloseTo(1);
		// the drawing is a quarter turn back, so its start is the top of the ring
		const dot = dotOn(top, { left: 0, top: 0, width: 120, height: 120 });
		expect([Math.round(dot.left + 9), Math.round(dot.top + 9)]).toEqual([60, 11]);
	});
});

describe('MA-484: one thing out at a time', () => {
	const made = () => {
		const choice = new HomeChoice(() => board);
		return { choice, out: outOf(choice) };
	};

	it('MA-484: the panel and the cards share one, by their choice', () => {
		const { choice, out } = made();
		expect(outOf(choice)).toBe(out);
		expect(outOf(new HomeChoice(() => board))).not.toBe(out);
	});

	it('MA-484: a press sends one out and puts back what was; another puts it back', () => {
		const { out } = made();
		out.press('loans');
		expect(out.what).toBe('loans');
		out.press('owed');
		expect(out.what).toBe('owed');
		out.press('owed');
		expect(out.what).toBeUndefined();
	});

	it('MA-484: a kind is picked as it was, and lifted with its pick', () => {
		const { choice, out } = made();
		out.press('ours');
		out.choose('kind:property');
		expect([out.what, out.kind, choice.part?.id]).toEqual([undefined, 'kind:property', 'kind:property']);
		out.choose('kind:property');
		expect([out.kind, choice.part?.id]).toEqual([undefined, ALL]);
	});

	it('MA-484: a kind goes back in when another part is picked, or another thing goes out, which leaves its pick', () => {
		const { choice, out } = made();
		out.choose('kind:property');
		choice.whole();
		expect(out.kind).toBeUndefined();
		out.choose('kind:property');
		out.press('loans');
		expect([out.kind, choice.part?.id]).toEqual([undefined, 'kind:property']);
	});

	it('MA-484: Escape puts back what is out, a kind with its pick, and is left alone when nothing is', () => {
		const { choice, out } = made();
		expect(out.back()).toBe(false);
		out.press('ours');
		expect([out.back(), out.what]).toEqual([true, undefined]);
		out.choose('kind:property');
		expect([out.back(), out.kind, choice.part?.id]).toEqual([true, undefined, ALL]);
		expect(out.back()).toBe(false);
	});

	it('MA-484: another month, or Hide amounts, puts it back; a kind stays, as its pick does', () => {
		const { out } = made();
		out.press('owed');
		out.moved(0, false);
		expect(out.what).toBe('owed');
		out.moved(3, false);
		expect(out.what).toBeUndefined();
		out.press('loans');
		out.moved(3, true);
		expect(out.what).toBeUndefined();
		out.choose('kind:property');
		out.moved(0, false);
		expect(out.kind).toBe('kind:property');
	});
});

describe('MA-484: the pieces’ way', () => {
	function laid(reduced = false) {
		const plays: { from: string; to: string; live: boolean }[] = [];
		const timers = new Set<() => void>();
		const env = {
			reduced: () => reduced,
			later: (go: () => void) => {
				timers.add(go);
				return () => timers.delete(go);
			}
		} as unknown as LeavesEnv;
		const at = (left: number, top: number, width: number) =>
			({
				getBoundingClientRect: () => ({ left, top, width, height: 10 }),
				animate: (frames: Keyframe[]) => {
					const play = { from: String(frames[0]?.transform), to: String(frames.at(-1)?.transform), live: true };
					plays.push(play);
					return { cancel: () => (play.live = false) };
				}
			}) as unknown as HTMLElement;
		const out = new HomeOut(new HomeChoice(() => board));
		out.split = at(0, 0, 100);
		const trip = (month = 0): Trip => ({
			bar: at(0, 200, 100),
			nodes: [at(0, 300, 100), at(0, 400, 100)],
			pieces: piecesOf(two, month, false) ?? [],
			at: month,
			owedShare: 0.4
		});
		const land = () => {
			for (const go of [...timers]) go();
		};
		return { out, trip, land, way: new LoansTrip(env), live: () => plays.filter((p) => p.live) };
	}

	it('MA-484: they leave from the card’s bar, and are home, all still, when the last has landed', () => {
		const { out, trip, land, way, live } = laid();
		out.press('loans');
		way.turn(out, 'loans', trip());
		expect(out.away).toBe('loans');
		expect(live().map((p) => p.from)).toEqual([
			'translate(0px, -100px) scale(0.75, 1)',
			'translate(75px, -200px) scale(0.25, 1)'
		]);
		out.press('loans');
		way.turn(out, undefined, trip());
		// their outline waits for them
		expect(out.away).toBe('loans');
		expect(live().map((p) => p.to)).toEqual([
			'translate(0px, -100px) scale(0.75, 1)',
			'translate(75px, -200px) scale(0.25, 1)'
		]);
		land();
		expect([out.away, live().length]).toEqual([undefined, 0]);
	});

	it('MA-484: from the headline they leave its owed end alone', () => {
		const { out, trip, way, live } = laid();
		way.turn(out, 'owed', trip());
		expect(live().map((p) => p.from)).toEqual([
			'translate(60px, -300px) scale(0.3, 1)',
			'translate(90px, -400px) scale(0.1, 1)'
		]);
	});

	it('MA-484: pressed again and again, only the last way is running', () => {
		const { out, trip, land, way, live } = laid();
		for (const what of ['loans', 'loans', 'owed'] as const) {
			out.press(what);
			way.turn(out, out.what === 'ours' ? undefined : out.what, trip());
		}
		land();
		expect([out.away, live().length]).toEqual(['owed', 2]);
		way.stop(out);
		expect([out.away, live().length]).toEqual(['owed', 0]);
	});

	it('MA-484: at another month, or once hidden, they are home at once', () => {
		const { out, trip, way, live } = laid();
		way.turn(out, 'loans', trip());
		way.turn(out, undefined, trip(1));
		expect([out.away, live().length]).toEqual([undefined, 0]);
		way.turn(out, 'loans', trip());
		way.turn(out, undefined, { ...trip(), nodes: [], pieces: [] });
		expect([out.away, live().length]).toEqual([undefined, 0]);
	});

	it('MA-484: under Reduce Motion they are out, and home, with nothing moved', () => {
		const { out, trip, way, live } = laid(true);
		way.turn(out, 'loans', trip());
		expect(out.away).toBe('loans');
		way.turn(out, undefined, trip());
		expect([out.away, live().length]).toEqual([undefined, 0]);
	});
});

describe('MA-484: Home drawn', () => {
	const draw = (page: HomeMonths, asked: Record<string, unknown> = {}) =>
		render(HomeCase, { props: { page, ...asked } }).body;
	const text = (html: string) =>
		html
			.replace(/<[^>]*>/g, ' ')
			.replace(/\s+/g, ' ')
			.replace(/ ,/g, ',');

	it('MA-484: the loans’ card has the bar, a piece for each loan, at today and at another month', () => {
		for (const month of [0, 6]) {
			const html = draw(board, { month });
			expect(html.split('style="--part:').length - 1).toBe(board.loans.length + (board.payouts?.items.length ?? 0));
			expect(html).toContain('hm-owe');
		}
	});

	it('MA-484: no bar and no piece with amounts hidden, without parts, or with one loan', () => {
		const none = [draw(board, { hidden: true }), draw(bare), draw(golden('viewer'))];
		none.push(draw({ ...board, loans: board.loans.slice(0, 1) }));
		for (const html of none) expect(html).not.toMatch(/hm-owe\b|hm-go\b/);
	});

	it('MA-484: the headline’s two words are buttons, and one pressed says its figure at the month shown', () => {
		const n = String(board.loans.length);
		expect(text(draw(board))).toContain('73% ours 27% owed');
		expect(text(draw(board, { sent: 'owed' }))).toContain(`£319,303 owed, in ${n} loans`);
		expect(text(draw(board, { sent: 'ours' }))).toContain('£859,224 ours');
	});

	it('MA-484: with amounts hidden the figure is masked and the piece only lifts', () => {
		const html = draw(board, { sent: 'owed', hidden: true });
		expect(text(html)).not.toContain('£319,303');
		expect(text(html)).toContain(`owed, in ${String(board.loans.length)} loans`);
		expect(html).toContain('hm-raised');
	});

	it('MA-484: a kind picked stands out of the ring, one arc alone', () => {
		expect(draw(board)).not.toContain('hm-raised');
		expect(draw(board, { part: 'kind:property' }).split('hm-raised').length - 1).toBe(1);
	});
});

// MA-504: every Home the backend writes, drawn as the home being paid for: what is said of it, what a hidden amount and a
// viewer's copy leave, what the picture is told, and where its boards stand.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { HomeLoan, HomeMonths, HomePick, OutgoingStep } from '#lib/wealth/home.ts';
import type { DatedRow } from '#lib/wealth/records.ts';
import type { HouseData } from '#lib/world/house/types.ts';
import { daysOf } from '../month/leaves.ts';
import { oursBoard, padOf, rightBoards, sizeFor, tillOf, type Ground, type Right, type Room } from './boards.ts';
import {
	bandsOf,
	clears,
	dayName,
	hasHouse,
	houseOf,
	kindOf,
	kindOfTone,
	KINDS,
	largestLeft,
	outgoingAt,
	owing,
	partOfHouse,
	payoutsIn,
	paysOn,
	readyAfter,
	whoseOn,
	yearsOf
} from './house.ts';
import HomeHouseCase from './HomeHouseCase.svelte';
import HouseWait from './HouseWait.svelte';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/', import.meta.url));
const ROUTES = fileURLToPath(new URL('../../../../routes/', import.meta.url));

/** A document from before the api sent the heights gets plain ones, each loan as high as the next. */
function housed(page: HomeMonths): HomeMonths {
	const tall = 0.8 / Math.max(1, page.loans.length);
	return page.house ? page : { ...page, house: { wide: 0.27, loans: page.loans.map(({ id }) => ({ id, tall })) } };
}
const pages = readdirSync(GOLDEN)
	.filter((f) => f.endsWith('.json'))
	.flatMap((f) => {
		const read = homeSeam(JSON.parse(readFileSync(`${GOLDEN}${f}`, 'utf8')) as components['schemas']['Home']);
		return read.page ? [{ name: f.slice(0, -5), page: housed(read.page), masked: read.masked === true }] : [];
	});
const pageOf = (name: string): HomeMonths => {
	const page = pages.find((p) => p.name === name)?.page;
	if (!page) throw new Error(`no golden ${name}`);
	return page;
};
const v5 = pageOf('v5.akash.household.GBP');
const last = v5.months.length - 1;

type Case = Partial<{ month: number; part: string; hidden: boolean; show: string }>;
const draw = (page: HomeMonths, props: Case = {}): string => render(HomeHouseCase, { props: { page, ...props } }).body;
const wide = (page: HomeMonths, props: Case = {}): string => {
	vi.stubGlobal('window', { innerWidth: 1440 });
	const h = draw(page, props);
	vi.unstubAllGlobals();
	return h;
};
const words = (h: string) =>
	h
		.split(/<[^<>]*>/)
		.join(' ')
		.replace(/\s+/g, ' ');
const BROKEN = /undefined|NaN|\[object|Infinity/;
const AMOUNT = /[£₹$€]\s?\d/;
const unrated = (h: string) => h.replace(/£1 = [₹$€][\d.,]+/g, '');

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('MA-504: every made-up Home, drawn as a house', () => {
	it('MA-504: there are households to draw, a viewer’s among them', () => {
		expect(pages.length).toBeGreaterThan(8);
		expect(pages.some((p) => p.masked)).toBe(true);
	});

	it.each(pages)(
		'MA-504: $name on a phone and on a wide page, today and at the last month, whole',
		({ page, masked }) => {
			for (const h of [
				draw(page, { hidden: masked }),
				wide(page, { hidden: masked }),
				wide(page, { hidden: masked, month: page.months.length - 1 })
			]) {
				const said = words(h);
				expect(said).not.toMatch(BROKEN);
				// it leads with the total, as it did before (MA-477 AC1), and every kind and every sum is named
				expect(said).toContain(page.total.label);
				if (said.includes(page.owedLabel))
					expect(said.indexOf(page.total.label)).toBeLessThan(said.indexOf(page.owedLabel));
				for (const slice of page.picks[0]?.own.kinds ?? []) expect(said).toContain(slice.label);
				for (const s of page.total.stats) expect(said).toContain(s.label);
			}
		}
	);

	it.each(pages)('MA-504: $name with amounts hidden says none, to an eye or a screen reader', ({ page }) => {
		for (const h of [draw(page, { hidden: true }), wide(page, { hidden: true, month: page.months.length - 1 })])
			expect(unrated(h)).not.toMatch(AMOUNT);
	});

	it('MA-504: the total, what is ours and what is owed, and the months are on the picture', () => {
		const h = draw(v5);
		const said = words(h);
		for (const part of ['Total wealth', 'Ours 73%', 'Owed 27%', '9 loans', 'Ready to spend', 'Still to come'])
			expect(said).toContain(part);
		expect(said).toContain('paid off by Oct 2045');
		expect(h).toMatch(/role="img" aria-label="One house for everything owned\. The finished part is ours, 73%; /);
		expect(h).toContain('data-testid="mp.home.hero"');
	});

	it('MA-504: the total is in the currency picked, with another beside it', () => {
		const rupees = words(draw(pageOf('v5.akash.household.INR')));
		expect(rupees).toContain('₹12,98,50,155');
		expect(rupees).toContain('£1.18m');
		expect(words(draw(v5))).toContain('₹12.99 Cr');
	});

	it('MA-504: every link on it leads to a page there is', () => {
		const hrefs = [...wide(v5).matchAll(/ href="([^"]*)"/g)].map((m) => m[1] ?? '');
		expect(hrefs).toContain('/assets/kind/property');
		expect(hrefs).toContain('/debts');
		expect(existsSync(`${ROUTES}assets/kind`) && existsSync(`${ROUTES}debts`)).toBe(true);
	});

	it('MA-504: nothing owed, and nothing with an end, say so in place of the months', () => {
		const none = pageOf('nothing-owed');
		expect(words(draw(none))).toContain(none.noneText);
		expect(draw(none)).not.toContain('role="slider"');
		expect(words(draw(none))).not.toContain('Owed');
		expect(wide(pageOf('nothing-ends'))).not.toContain('role="slider"');
	});

	it('MA-504: with nothing owned the plot waits, and what is owed is still told', () => {
		const bare: HomeMonths = { ...v5, picks: [] };
		for (const h of [draw(bare), wide(bare)]) {
			expect(words(h)).not.toMatch(BROKEN);
			expect(h).toContain('An empty plot');
			expect(words(h)).toContain('Mortgage');
			expect(h).not.toContain('What it is made of');
		}
	});
});

describe('MA-504: the months', () => {
	it('MA-504: they are a slider that says the month in words', () => {
		const h = draw(v5, { month: 3 });
		expect(h).toContain(`aria-valuemax="${String(last)}"`);
		expect(h).toContain('aria-valuenow="3"');
		expect(h).toMatch(/aria-valuetext="Mar 2027: owed £[\d,]+, net worth £[\d,]+"/);
		expect(h).toContain('aria-label="Back to today"');
		expect(draw(v5, { month: 3, hidden: true })).toContain('aria-valuetext="Mar 2027. Amounts are hidden."');
	});

	it('MA-504: on a wide page they tell what has just gone and the years, and on a phone how many are left', () => {
		expect(words(wide(v5, { month: 3 }))).toContain('Monzo Flex paid off, 8 loans left');
		expect(words(wide(v5))).toContain('2030');
		expect(words(draw(v5, { month: 3 }))).toContain('8 loans left');
	});

	it('MA-504: today has no way back, and the last month nowhere to go on to', () => {
		expect(draw(v5)).not.toContain('Back to today');
		const end = draw(v5, { month: last });
		expect(end).not.toContain('data-testid="mp.home.nextEnd"');
		expect(words(end)).toContain('All paid off');
		expect(words(end)).toContain('Ours 100%');
	});

	it('MA-504: hidden, what is owed is one flat band, for a height gives an amount away', () => {
		expect(draw(v5)).not.toContain('class="flat"');
		expect(draw(v5, { hidden: true })).toContain('class="flat"');
	});
});

describe('MA-504: one member’s part, and one country’s', () => {
	it('MA-504: it is their own total and split, with a way back, and no board of a loan that is nobody’s part', () => {
		const h = draw(v5, { part: 'member:mashu' });
		expect(words(h)).toContain('What Mashu owns');
		expect(words(h)).toContain('the whole household');
		expect(h).toMatch(/aria-pressed="true"/);
		expect(h).not.toContain('data-board="mortgage"');
		expect(h).toMatch(/hh-boards[^"]*away/);
		expect(words(draw(v5, { part: 'country:IN' }))).toContain('What we own in India');
	});
	it('MA-504: hidden, whose it is has its percentages and no bar', () => {
		expect(draw(v5)).toContain('hh-bar');
		expect(draw(v5, { hidden: true })).not.toContain('hh-bar');
		expect(words(draw(v5, { hidden: true }))).toContain('59%');
	});
});

describe('MA-504: what opens over the page', () => {
	it('MA-504: every loan with what is left, its payment and its end, and the way to Debts', () => {
		const h = draw(v5, { show: 'loans' });
		expect([...h.matchAll(/data-testid="mp\.home\.loan"/g)]).toHaveLength(v5.loans.length);
		expect(words(h)).toContain('a month');
		expect(words(h)).toContain('Ends Oct 2045');
		expect(words(h)).toContain('Open Debts');
		expect(h).toContain('send each piece to its loan');
		expect(words(draw(v5, { show: 'loans', month: 30 }))).toContain('Paid off');
	});
	it('MA-504: hidden, the bar of pieces is not drawn and no amount is left', () => {
		const h = draw(v5, { show: 'loans', hidden: true });
		expect(h).not.toContain('send each piece');
		expect(h).not.toMatch(AMOUNT);
	});
	it('MA-504: one loan keeps every fact: what is left, its payment, its end and what is repaid', () => {
		const h = words(draw(v5, { show: 'mortgage' }));
		for (const said of ['left to pay today', '£1,456', 'Oct 2045', 'Repaid so far', 'It bought a home.', 'All 9 loans'])
			expect(h).toContain(said);
		expect(words(draw(v5, { show: 'mortgage', month: 40 }))).toContain('left in Apr 2030');
		expect(words(draw(v5, { show: 'bnpl_1', month: 10 }))).toContain('Paid off');
		expect(words(draw(v5, { show: 'home_loan_1' }))).toContain('No payment on record');
	});
	it('MA-504: the largest, each a link to its record, and a picked part’s own', () => {
		expect(words(draw(v5, { show: 'largest' }))).toContain('Open Assets');
		expect(draw(v5, { show: 'largest' })).toContain(`href="${v5.picks[0]?.largest.rows[0]?.href ?? '-'}"`);
		expect(draw(v5, { show: 'largest', hidden: true })).not.toMatch(AMOUNT);
		expect(words(draw(v5, { show: 'largest', part: 'member:mashu' }))).not.toMatch(BROKEN);
	});
});

describe('MA-504: while the figures are read', () => {
	it('MA-504: the waiting sky says nothing, on a phone or a wide page', () => {
		const phone = render(HouseWait).body;
		vi.stubGlobal('window', { innerWidth: 1440 });
		for (const body of [phone, render(HouseWait).body]) {
			expect(body).toContain('aria-hidden="true"');
			expect(words(body).trim()).toBe('');
		}
		expect(phone).toContain('hh-w-low');
	});
});

describe('MA-504: what the picture is told', () => {
	it('MA-504: it is drawn for a page with its heights, and for one that only owes', () => {
		const { house: _house, ...old } = v5;
		expect(hasHouse(v5)).toBe(true);
		expect(hasHouse(old)).toBe(false);
		expect(hasHouse({ ...old, picks: [] })).toBe(true);
		expect(hasHouse(undefined)).toBe(false);
	});
	it('MA-504: a storey for each kind held, each as high as its share, and a cloth for each loan', () => {
		const data = houseOf(v5);
		expect(data.parts.map((p) => p.id)).toEqual(['property', 'pensions', 'investments', 'deposits', 'cash']);
		expect(data.months).toBe(v5.months.length);
		expect(data.wide).toBe(v5.house?.wide);
		expect(data.loans.map((l) => l.id)).toEqual(v5.loans.map((l) => l.id));
		expect(data.loans[0]?.tall).toBe(v5.house?.loans.find((l) => l.id === v5.loans[0]?.id)?.tall);
		expect(data.loans.find((l) => l.id === 'mortgage')).toMatchObject({ end: last });
		expect(data.loans.find((l) => l.id === 'mortgage')?.left[0]).toBe(1);
	});
	it('MA-504: a page with no heights draws every loan alike, and a loan that stays has no end', () => {
		const { house: _house, ...old } = pageOf('nothing-ends');
		const data = houseOf(old);
		expect(data).toMatchObject({ wide: 1 });
		for (const loan of data.loans) {
			expect(loan.tall).toBe(0);
			expect(loan).not.toHaveProperty('end');
		}
		expect(houseOf({ ...v5, picks: [] }).parts).toEqual([]);
	});
	it('MA-504: a member’s part of each storey is the api’s own, and a kind they have none of is left out or nothing', () => {
		const kinds = [
			{ id: 'kind:property', share: 0.5, of: 0.25 },
			{ id: 'kind:cash', share: 0.5 },
			{ id: 'kind:deposits', share: 0 },
			{ id: 'kind:other', share: 1 }
		];
		const pick = (id: string) => ({ id, own: { kinds } }) as unknown as HomePick;
		expect(partOfHouse(pick('member:akash'))).toEqual({ property: 0.25, cash: 1, deposits: 0 });
		expect(partOfHouse(pick('country:GB'))).not.toBeNull();
		expect(partOfHouse(pick('all'))).toBeNull();
		expect(partOfHouse(undefined)).toBeNull();
	});
	it('MA-504: a kind is known by its pick and by its colour', () => {
		expect(kindOf('kind:cash')?.what).toBe('savings_account');
		expect(kindOf('member:cash')).toBeUndefined();
		for (const kind of KINDS) expect(kindOfTone(kind.tone)).toBe(kind);
	});
});

describe('MA-504: what is owed, month by month', () => {
	const loan = (id: string, tall: number, left: number[], end?: number) => ({
		id,
		tall,
		left,
		...(end ? { end } : {})
	});
	const data = (loans: HouseData['loans'], months = 3): HouseData => ({ months, wide: 0.5, parts: [], loans });
	it('MA-504: each loan is a band on the one that outlasts it, and is nothing from its last month', () => {
		const bands = bandsOf(data([loan('long', 0.6, [1, 0.5, 0], 2), loan('short', 0.2, [1, 0], 1)]));
		expect(bands.map((b) => b.id)).toEqual(['long', 'short']);
		expect(bands[0]?.d).toBe('M0 100.00L1 100.00L2 100.00L2 100.00L1 62.50L0 25.00Z');
		expect(bands[1]?.d).toBe('M0 25.00L1 62.50L1 62.50L0 0.00Z');
	});
	it('MA-504: a loan that stays is as high to the end, whatever months it was given', () => {
		expect(bandsOf(data([loan('stays', 0.5, [1])]))[0]?.d).toContain('L2 0.00');
		expect(bandsOf(data([loan('none', 0.5, [])]))).toEqual([]);
	});
	it('MA-504: there is none with one month, or with no heights to draw', () => {
		expect(bandsOf(data([loan('a', 0.5, [1])], 1))).toEqual([]);
		expect(bandsOf(data([loan('a', 0, [1, 1, 1])]))).toEqual([]);
		expect(bandsOf(data([]))).toEqual([]);
	});
	it('MA-504: who is still owed at a month, and whether all of it goes', () => {
		expect(owing(v5.loans, 0)).toHaveLength(9);
		expect(owing(v5.loans, last)).toEqual([]);
		expect(clears(v5)).toBe(true);
		expect(clears(pageOf('nothing-ends'))).toBe(false);
		expect(clears(pageOf('owes-more'))).toBe(false);
	});
	it('MA-504: the largest left have a board, none when there is one loan, and hidden no order is told', () => {
		const tall = { mortgage: 0.5, bnpl_1: 0.01 } as Record<string, number>;
		const page: HomeMonths = {
			...v5,
			house: { wide: 0.3, loans: v5.loans.map(({ id }) => ({ id, tall: tall[id] ?? 0.05 })) }
		};
		expect(largestLeft(page, 0, 1, false).map((l) => l.id)).toEqual(['mortgage']);
		expect(largestLeft(page, 0, 2, false)).toHaveLength(2);
		expect(largestLeft(page, 0, 2, true)).toEqual(v5.loans.slice(0, 2));
		expect(largestLeft(page, 100, 2, false)).toEqual([]);
	});
});

describe('MA-504: what goes out, and what pays in', () => {
	const fig = (amount: string) => ({ amount, currency: 'GBP' as const });
	it('MA-504: each month’s payment is the last step there has been', () => {
		const step = (atMonth: number): OutgoingStep => ({ atMonth, fig: fig(String(atMonth)) });
		const page = { ...v5, outgoing: { steps: [step(0), step(3), step(9)] } };
		expect([0, 2, 3, 8, 40].map((at) => outgoingAt(page, at)?.atMonth)).toEqual([0, 0, 3, 3, 9]);
		const { outgoing: _outgoing, ...old } = v5;
		expect(outgoingAt(old, 0)).toBeUndefined();
	});
	it('MA-504: what a day pays is its one payout, or the page’s own sum of them, never one added up here', () => {
		const items = (v5.payouts?.items ?? []).slice(0, 2);
		const [one, two] = items;
		if (!one || !two || !v5.payouts) throw new Error('two payouts');
		const both = [one, { ...two, on: one.on, whose: one.whose, ready: fig('9') }];
		const days = daysOf(both);
		const [day] = days;
		if (!day) throw new Error('a day');
		expect(days).toHaveLength(1);
		expect(readyAfter(day)).toEqual(fig('9'));
		expect(readyAfter(undefined)).toBeUndefined();
		const { together: _together, ...bare } = v5.payouts;
		expect(paysOn({ ...v5, payouts: bare }, day)).toBeUndefined();
		const sum = { on: one.on, gets: fig('12') };
		expect(paysOn({ ...v5, payouts: { ...bare, together: [sum] } as typeof bare }, day)).toEqual(fig('12'));
		const [alone] = daysOf([one]);
		if (!alone) throw new Error('a day');
		expect(paysOn(v5, alone)).toEqual(one.gets);
		expect(whoseOn(day)).toBe(one.whose);
		expect(dayName(alone)).toMatch(/^\d+ [A-Z][a-z]{2}( \d{4})?$/);
	});
	it('MA-504: every payout is counted, the page’s own and the rest', () => {
		expect(payoutsIn(v5)).toBe((v5.payouts?.items.length ?? 0) + (v5.payouts?.more ?? 0));
		const { payouts: _payouts, ...none } = v5;
		expect(payoutsIn(none)).toBe(0);
	});
	it('MA-504: the rest stand under their years, without the ones the page has', () => {
		const row = (id: string, under?: string) => ({ id, ...(under ? { under } : {}) }) as DatedRow;
		const rows = [row('a', '2026'), row('b'), row('c', '2027'), row('d')];
		expect(yearsOf(rows, new Set(['a', 'c'])).map(([y, of]) => [y, of.map((r) => r.id)])).toEqual([
			['2026', ['b']],
			['2027', ['d']]
		]);
		expect(yearsOf([], new Set())).toEqual([]);
	});
});

describe('MA-504: where the boards stand', () => {
	const box = (l: number, t: number, r: number, b: number) => ({ l, t, r, b });
	const ground: Ground = { room: 400, foot: 400, edge: 8 };
	const size = { w: 100, h: 90 };
	const right = (id: string, t: number, b: number, leads = false): Right => ({
		id,
		w: 98,
		h: 46,
		box: box(150, t, 240, b),
		leads
	});
	it('MA-504: what is ours stands to the left of the finished front, on its rod, and never off the picture', () => {
		const placed = oursBoard(box(130, 100, 200, 400), size, ground, 18, 22);
		expect(placed).toMatchObject({ x: 12, y: 190, rod: { from: 110, to: 133, y: 212 } });
		expect(oursBoard(box(60, 100, 200, 400), size, ground, 18, 22).x).toBe(8);
		expect(oursBoard(box(130, 380, 200, 400), size, ground, 18, 22).y).toBe(314);
	});
	it('MA-504: what is owed hangs at the top of the cloth and a loan in the middle of its own', () => {
		const placed = rightBoards([right('owed', 100, 400, true), right('mortgage', 200, 400)], ground);
		expect(placed.get('owed')).toMatchObject({ x: 294, y: 102, rod: { from: 235, to: 297, y: 114 } });
		expect(placed.get('mortgage')?.y).toBe(277);
	});
	it('MA-504: none lies on another or under the ground, and what is owed stays the highest', () => {
		const placed = rightBoards([right('owed', 360, 400, true), right('a', 360, 380), right('b', 380, 400)], {
			...ground,
			foot: 400
		});
		const ys = ['owed', 'a', 'b'].map((id) => placed.get(id)?.y ?? NaN);
		expect(ys).toEqual([252, 306, 360]);
		expect(rightBoards([], ground).size).toBe(0);
	});
	it('MA-504: the smaller loan’s steps aside before what is owed is pushed far from its place', () => {
		const all = [right('owed', 360, 400, true), right('a', 360, 380), right('b', 380, 400)];
		expect([...rightBoards(all, ground, { push: 26 }).keys()]).toEqual(['owed', 'a']);
	});
	it('MA-504: on a phone what is owed never lies on the total: it goes under it, alone, or beside it', () => {
		const all = [right('owed', 40, 400, true), right('a', 60, 200)];
		const under = rightBoards(all, ground, { under: box(16, 20, 330, 80) });
		expect([...under.keys()]).toEqual(['owed']);
		expect(under.get('owed')?.y).toBe(82);
		const beside = rightBoards([right('owed', 10, 400, true)], ground, { under: box(16, 20, 200, 80) });
		expect(beside.get('owed')?.y).toBe(22);
		expect(rightBoards(all, ground, { under: box(16, 0, 330, 10) }).size).toBe(2);
	});
	it('MA-504: where there is more room than they need they stay by the house', () => {
		const placed = rightBoards([right('owed', 100, 400, true)], { ...ground, room: 900 }, { reach: 60 });
		expect(placed.get('owed')).toMatchObject({ x: 300, rod: { to: 303 } });
	});
	it('MA-504: the arrow has said more or less, so the board says only till when', () => {
		expect(tillOf('more by Oct 2045')).toBe('by Oct 2045');
		expect(tillOf('less owed than today')).toBe('on today');
		expect(tillOf(undefined)).toBe('');
	});
});

describe('MA-504: how the page is laid out', () => {
	const room: Room = { w: 390, h: 760, top: 230, cards: 390, time: 0, under: 0 };
	it('MA-504: a phone first, then by the stage’s own width', () => {
		expect([sizeFor(true, 1400), sizeFor(false, 700), sizeFor(false, 760), sizeFor(false, 1000)]).toEqual([
			'low',
			'slim',
			'mid',
			'full'
		]);
	});
	it('MA-504: on a phone the house keeps clear of the total, the sheet and a board at each side', () => {
		expect(padOf('low', room, 150)).toEqual({ top: 242, right: 100, bottom: 164, left: 100 });
		expect(padOf('low', { ...room, w: 320 }, 150).left).toBe(94);
		expect(padOf('low', { ...room, under: 40 }, 150).bottom).toBe(204);
	});
	it('MA-504: a sheet pulled all the way up covers the house, which never shrinks to nothing', () => {
		expect(padOf('low', room, 730).bottom).toBe(760 - 230 - 130 + 14);
		expect(padOf('low', { ...room, h: 300 }, 200).bottom).toBe(14);
	});
	it('MA-504: on a wide page it stands beside the cards, over the months, under the total only where that is over it', () => {
		const big: Room = { w: 1116, h: 780, top: 100, cards: 476, time: 135, under: 0 };
		expect(padOf('full', big, 0)).toEqual({ top: 20, right: 754, bottom: 159, left: 136 });
		expect(padOf('mid', { ...big, cards: 430 }, 0)).toMatchObject({ top: 112, left: 130 });
	});
});

describe('MA-504: names too long for the pill', () => {
	it('MA-504: they are counted there, and all of them are still heard', () => {
		const names = ['Lake View home loan', 'Park Road home loan'];
		const loans = v5.loans.map((loan, i): HomeLoan => {
			const short = names[i];
			return short === undefined ? loan : { ...loan, id: short, short, atMonth: 2 };
		});
		const { house: _house, ...bare } = v5;
		const h = draw(housed({ ...bare, loans }));
		expect(words(h)).toContain('2 loans go');
		expect(h).toContain('when Lake View home loan and Park Road home loan are paid off');
	});
});

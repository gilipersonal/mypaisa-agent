// MA-504: every Home the backend writes, drawn as the home being paid for: what is said of it, what a hidden amount and a
// viewer's copy leave, what the picture is told, and where its boards stand.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { HomeLoan, HomeMonths, HomePick, OutgoingStep, OwnedRow, Payout, Payouts } from '#lib/wealth/home.ts';
import type { HouseData } from '#lib/world/house/types.ts';
import { standSize } from '#lib/components/sheets/drag.ts';
import { endsOf, shortNames } from '../isles/sky.ts';
import { daysOf } from '../month/leaves.ts';
import {
	oursBoard,
	owedAt,
	padOf,
	rightBoards,
	signAt,
	sizeFor,
	tillOf,
	type Ground,
	type Right,
	type Room
} from './boards.ts';
import {
	bandsOf,
	clears,
	dayName,
	frontsOf,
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
	pictureOf,
	readyAfter,
	whoseOn,
	yearsOf
} from './house.ts';
import HomeHouseCase from './HomeHouseCase.svelte';
import HouseWait from './HouseWait.svelte';
import { SheetPlace } from './place.ts';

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
const wide = (page: HomeMonths, props: Case = {}, innerWidth = 1440): string => {
	vi.stubGlobal('window', { innerWidth });
	const h = draw(page, props);
	vi.unstubAllGlobals();
	return h;
};
const words = (h: string) =>
	h
		.split(/<[^<>]*>/)
		.join(' ')
		.replace(/\s+/g, ' ');
const CSS = readFileSync(new URL('../../../styles/home-house.css', import.meta.url), 'utf8');
/** What a selector's first rule says, in the whole sheet or from a media query's line on. */
function ruleOf(selector: string, from = ''): string {
	const start = CSS.indexOf(from);
	const at = CSS.indexOf(`\t${selector} {\n`, start);
	const found = from ? at : CSS.indexOf(`\n${selector} {\n`);
	expect(start < 0 || found < 0, `${from} ${selector}`).toBe(false);
	return CSS.slice(found, CSS.indexOf('}', found));
}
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
	it('MA-504 K4: with amounts hidden a loan’s sheet does not say how much is repaid, as its own page does not', () => {
		const told = v5.loans.filter(({ id }) => words(draw(v5, { show: id })).includes('Repaid so far'));
		expect(told.length).toBeGreaterThan(1);
		for (const { id, endLabel } of told) {
			const h = words(draw(v5, { show: id, hidden: true }));
			expect(h, id).not.toMatch(/repaid|what was borrowed/i);
			// what is no amount is still there
			expect(h, id).toContain(endLabel ?? 'Paid off');
		}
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
		expect(largestLeft(page, 100, 2, false)).toEqual([]);
	});
	it('MA-504 R1-a1: hidden, the boards, the sheet of loans and the names of an end come in no order of size', () => {
		const end = 40;
		const sent = v5.loans.map((loan) => ({ ...loan, atMonth: end }));
		const of = (loans: HomeLoan[]): HomeMonths => ({ ...v5, loans });
		const [one, other] = [of(sent), of(sent.toReversed())];
		for (const at of [0, 12])
			expect(largestLeft(one, at, 2, true).map((l) => l.id)).toEqual(largestLeft(other, at, 2, true).map((l) => l.id));
		expect(endsOf(one.loans)[0]?.loans.map((l) => l.id)).toEqual(endsOf(other.loans)[0]?.loans.map((l) => l.id));
		const listed = (page: HomeMonths): string[] =>
			[...draw(page, { show: 'loans', hidden: true }).matchAll(/class="hm-n hm-open" href="([^"]*)"/g)].map(
				(m) => m[1] ?? ''
			);
		expect(listed(one)).toHaveLength(sent.length);
		expect(listed(one)).toEqual(listed(other));
		// shown, the sheet keeps the api's own order, the largest first
		expect(words(draw(v5, { show: 'loans' })).indexOf(v5.loans[0]?.name ?? '-')).toBeLessThan(
			words(draw(v5, { show: 'loans' })).indexOf(v5.loans[1]?.name ?? '-')
		);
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
	it('MA-504 R1-f601 R1-f101: nothing more to pay is said when no loan is left, and else that no payment is on record', () => {
		const NO_MORE = 'nothing more to pay';
		const NONE = 'no monthly payment is on record for what is left';
		/** As the api sends it from now on: a step at nothing says so only once nothing is owed either. */
		const owedStill = (page: HomeMonths): HomeMonths => ({
			...page,
			outgoing: { steps: page.outgoing?.steps.map(({ none: _none, ...step }) => step) ?? [] }
		});
		const end = pageOf('board').months.length - 1;
		for (const [page, month] of [
			[pageOf('nothing-ends'), 0],
			[owedStill(pageOf('nothing-ends')), 0],
			[pageOf('board'), end],
			[owedStill(pageOf('board')), end],
			[pageOf('viewer'), end]
		] as const) {
			const said = words(wide(page, { month }));
			expect(said).toContain(NONE);
			expect(said).not.toContain(NO_MORE);
		}
		expect(words(wide(v5, { month: last }))).toContain(NO_MORE);
		for (const h of [wide(v5), wide(v5, { month: 40 }), wide(pageOf('board'))]) {
			expect(words(h)).not.toContain(NONE);
			expect(words(h)).not.toContain(NO_MORE);
		}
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
	it('MA-504: the rest stand under their years, in the order the api lists them', () => {
		const rest = [paying('a', '2027-06-01'), paying('b', '2027-06-01'), paying('c', '2028-01-02')];
		expect(yearsOf(rest).map(([year, days]) => [year, days.map((day) => day.rows.map((p) => p.id))])).toEqual([
			['2027', [['a', 'b']]],
			['2028', [['c']]]
		]);
		expect(yearsOf([])).toEqual([]);
	});
});

/** A made-up payout: what a deposit at a made-up bank pays on a day, beside a today of 2 Dec 2026. */
function paying(id: string, on: string, over: Partial<Payout> = {}): Payout {
	const days = Math.round((Date.parse(on) - Date.parse('2026-12-02')) / 86_400_000);
	const [year = '', month = '1', day = '1'] = on.split('-');
	const named = `${String(Number(day))} ${new Date(Date.parse(on)).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })} ${year}`;
	return {
		id,
		name: `Lotus Bank ${id}`,
		href: `/assets/${id}`,
		gets: { amount: '1000', currency: 'GBP' },
		whose: 'Mani',
		day: days < 0 ? `Was due ${named}` : named,
		soFar: { amount: '1000', currency: 'GBP' },
		ready: { amount: '5000', currency: 'GBP' },
		on,
		days,
		wait: days < 0 ? 'was due' : `in ${String(days)} days`,
		place: `Lotus Bank ${id}`,
		atMonth: Math.max(1, (Number(year) - 2026) * 12 + Number(month) - 12),
		...over
	};
}
const withPayouts = (over: Partial<Payouts>): HomeMonths => ({
	...v5,
	payouts: { items: [], total: { amount: '0', currency: 'GBP' }, rest: [], more: over.rest?.length ?? 0, ...over }
});
/** Each leaf of the ready card, by what is drawn on it: what only a screen reader hears is left out. */
function leavesOf(h: string): { front: string; seen: string; heard: string }[] {
	return h
		.split('class="hh-pay')
		.slice(1)
		.map((rest) => {
			const button = rest.slice(rest.indexOf('>') + 1, rest.indexOf('</button>'));
			const front = /class="hh-front">(.*?)<\/span>/s.exec(button)?.[1] ?? '';
			const seen = button.split(/<span class="sr-only">.*?<\/span>/s).join('');
			// split keeps the tag's own name between the pieces: every second one
			const heard = button
				.split(/<(\w+)[^>]*aria-hidden="true"[^>]*>.*?<\/\1>/s)
				.filter((_, i) => i % 2 === 0)
				.join('');
			return { front: words(front).trim(), seen: words(seen).trim(), heard: words(heard).trim() };
		});
}

describe('MA-504: the leaves of the days that pay out next', () => {
	it('MA-504 R1-f602: a leaf has its year when that is not this one, and a day gone by says it was due', () => {
		expect(leavesOf(draw(pageOf('v5.akash.akash.GBP'))).map(({ front }) => front)).toEqual([
			'Mar 10 2029',
			'Mar 31 2031',
			'Dec 7 2033'
		]);
		expect(leavesOf(draw(v5)).map(({ front }) => front)).toEqual(['Dec 10', 'Dec 14', 'May 25 2027']);
		const [gone, next] = leavesOf(draw(withPayouts({ items: [paying('a', '2026-11-20'), paying('b', '2026-12-20')] })));
		expect(gone?.seen).toContain('was due');
		expect(gone?.heard.match(/was due/gi)).toHaveLength(1);
		expect(next?.seen).not.toContain('was due');
	});
	it('MA-504 R1-f606: what is only worth that today, or a sum assured, says so, and so does the figure that counts it', () => {
		const page = pageOf('v5.akash.akash.GBP');
		const [first, ppf] = leavesOf(draw(page));
		expect(ppf?.seen).toContain('worth today');
		expect(ppf?.heard).toContain('worth today');
		expect(first?.seen).not.toContain('worth today');
		const COUNTS = 'after 31 Mar 2031 , with SBI PPF at today’s value';
		expect(words(draw(page, { month: 60 }))).toContain(COUNTS);
		expect(words(draw(page, { month: 30 }))).not.toContain('with SBI PPF');
		expect(leavesOf(draw(pageOf('v5.akash.mashu.GBP')))[1]?.seen).toContain('sum assured');
		const two = ['a', 'b'].map((id) => paying(id, '2026-12-20', { note: 'worth today' }));
		expect(words(draw(withPayouts({ items: two }), { month: 1 }))).toContain('with 2 payouts at today’s value');
	});
	it('MA-504 R2-f603: the figure names a sum assured it counts, and what is at today’s value beside it', () => {
		const mashu = pageOf('v5.akash.mashu.GBP');
		expect(words(draw(mashu, { month: 60 }))).toContain('after 28 Mar 2031 , with LIC Jeevan Anand at its sum assured');
		expect(words(draw(mashu, { month: 1 }))).not.toContain('at its sum assured');
		const noted = (...notes: string[]): string => {
			const items = notes.map((note, i) => paying(`n${String(i)}`, '2026-12-20', { note }));
			return words(draw(withPayouts({ items }), { month: 1 }));
		};
		expect(noted('sum assured', 'sum assured')).toContain('with 2 payouts at their sum assured');
		expect(noted('sum assured', 'worth today')).toContain(
			'with Lotus Bank n1 at today’s value and Lotus Bank n0 at its sum assured'
		);
	});
	it('MA-504 R1-f608: a screen reader is told the figure once it has landed, never the digits on their way', () => {
		const h = draw(v5);
		const at = h.indexOf('data-stat="ready"');
		const lead = h.slice(at, h.indexOf('</p>', at));
		expect(lead).toMatch(/^[^>]*aria-live="polite"/);
		expect(lead).toMatch(/<b aria-hidden="true">[^<]*(?:<!--[^>]*-->)*£197,766/);
		expect(lead).toMatch(/<span class="sr-only">(?:<!--[^>]*-->)*£197,766/);
	});
	it('MA-504 QA-h2: a day pays all that pays on it, however many that is, and the sheet never splits it', () => {
		const items = [
			paying('first', '2026-12-10'),
			paying('second', '2026-12-14'),
			...['a', 'b', 'c', 'd', 'e', 'f'].map((id) => paying(id, '2027-05-25'))
		];
		const together = [{ on: '2027-05-25', gets: { amount: '6000', currency: 'GBP' as const }, story: {} }];
		const page = withPayouts({ items, together, rest: [paying('later', '2027-06-01')] });
		const leaves = leavesOf(draw(page));
		expect(leaves).toHaveLength(3);
		expect(leaves[2]?.seen).toContain('£6,000');
		expect(words(draw(page))).toContain('All 9');
		const sheet = words(draw(page, { show: 'payouts' }));
		const [next, year] = [sheet.indexOf('Next'), sheet.indexOf(' 2027 Lotus Bank later')];
		expect(year).toBeGreaterThan(next);
		for (const { place } of items) {
			expect(sheet.indexOf(place)).toBeGreaterThan(next);
			expect(sheet.indexOf(place)).toBeLessThan(year);
		}
	});
});

describe('MA-504: every payout, in the sheet over the page', () => {
	const joint = paying('sixth', '2027-06-01', { gets: { amount: '5000', currency: 'GBP' }, whose: 'Akash and Mashu' });
	const page = withPayouts({
		items: [paying('first', '2026-12-10', { digits: '…2041', term: '1 yr deposit' })],
		rest: [joint, paying('seventh', '2028-01-02', { note: 'sum assured' })]
	});
	const rows = (h: string): string[] => h.split('data-testid="mp.home.payout"').slice(1).map(words);
	it('MA-504 R1-f604: the later ones are the page’s own, at the view’s share, each like the first ones', () => {
		const all = rows(draw(page, { show: 'payouts' }));
		expect(all).toHaveLength(3);
		expect(all[1]).toContain('£5,000');
		expect(all[1]).toContain('1 Jun 2027');
		expect(all[1]).toContain('Akash and Mashu');
		expect(all[2]).toContain('sum assured');
		for (const row of draw(page, { show: 'payouts' }).split('data-testid="mp.home.payout"').slice(0, 3))
			expect(row).toMatch(/aria-expanded="false"[^<]*$/);
		expect(words(draw(page, { show: 'payouts' }))).not.toMatch(BROKEN);
	});
	it('MA-504 QA-h7: a viewer sees every one of them with its amount hidden, and is told when some are not listed', () => {
		const h = draw(page, { show: 'payouts', hidden: true });
		expect(rows(h)).toHaveLength(3);
		expect(h).not.toMatch(AMOUNT);
		const { rest: _rest, ...kept } = page.payouts ?? {
			items: [],
			total: { amount: '0', currency: 'GBP' as const },
			more: 0
		};
		const older = words(draw({ ...page, payouts: kept }, { show: 'payouts' }));
		expect(older).toContain('2 later payouts are not listed here');
		expect(words(h)).not.toContain('not listed here');
	});
	it('MA-504 R1-f604: a reader who may not open some of the later ones is told how many more there are, and whose', () => {
		const told = (more: number, over: Partial<Payouts> = {}): string =>
			words(draw(withPayouts({ items: page.payouts?.items ?? [], rest: [joint], more, ...over }), { show: 'payouts' }));
		expect(told(4)).toContain('There are 3 more. They belong to members who do not share their detail.');
		expect(told(2)).toContain('There is 1 more. It belongs to a member who does not share their detail.');
		expect(told(2, { rest: [] })).toContain('There are 2 more.');
		for (const said of [told(1), told(0, { rest: [] })]) expect(said).not.toMatch(/There (is|are) \d/);
		// what the api writes for one of the members, and for the viewer
		for (const { name, page: own } of pages) {
			const { rest, more = 0 } = own.payouts ?? {};
			const said = words(draw(own, { show: 'payouts' }));
			expect(/There (is|are) \d+ more\./.test(said), name).toBe(rest !== undefined && more > rest.length);
		}
	});
	it('MA-504 R1-f610: a payout has the last digits of its account, and how soon it is', () => {
		const [first, second] = rows(draw(page, { show: 'payouts' }));
		expect(first).toContain('Lotus Bank first …2041');
		expect(first).toContain('10 Dec 2026 · in 8 days · 1 yr deposit · Mani');
		expect(second).not.toContain('…');
		const gone = rows(draw(withPayouts({ items: [paying('late', '2026-11-20')] }), { show: 'payouts' }))[0];
		expect(gone?.match(/was due/gi)).toHaveLength(1);
	});
});

describe('MA-504: the storeys and the crates say what Home said of them', () => {
	const floors = (h: string): string[] =>
		h
			.split('data-testid="mp.home.kind"')
			.slice(1)
			.map((row) => row.slice(0, row.indexOf('</a>')));
	const floor = (h: string, name: string): string => words(floors(h).find((row) => words(row).includes(name)) ?? '');
	it('MA-504 R1-f603: each kind has how many records it holds and what it gained or lost, while the whole is shown', () => {
		for (const h of [draw(v5), wide(v5)]) {
			expect(floors(h)).toHaveLength(5);
			expect(floor(h, 'Property')).toMatch(/5 homes.*up £125,842/);
			expect(floor(h, 'Investments')).toMatch(/30 funds and shares.*up 58\.2%/);
			expect(floor(h, 'Deposits')).toMatch(/30 deposits.*up £2,280/);
			expect(floor(h, 'Cash')).toContain('17 accounts and pots');
			expect(floor(h, 'Cash')).not.toMatch(/\bup\b/);
			// a link holds no button
			for (const row of floors(h)) expect(row).not.toContain('<button');
		}
		// in lakhs and crores there is no room for the amount, and the per cent says it
		expect(floor(draw(pageOf('v5.akash.household.INR')), 'Property')).toContain('up 32.4%');
		const hidden = floor(draw(v5, { hidden: true }), 'Property');
		expect(hidden).toContain('up 32.4%');
		expect(hidden).not.toMatch(AMOUNT);
	});
	it('MA-504 R1-f603: a part picked has neither, for both are the whole’s', () => {
		const h = draw(v5, { part: 'member:mashu' });
		expect(floor(h, 'Property')).not.toMatch(/homes|\bup\b/);
		const { isles: _isles, ...old } = v5;
		expect(floor(draw(old), 'Property')).not.toMatch(/homes|\bup\b/);
	});
	it('MA-504 R2-f602: a kind that both rose and fell says both, by per cent, and one that did one says that alone', () => {
		for (const h of [draw(v5), wide(v5), draw(v5, { hidden: true }), wide(v5, {}, 320)]) {
			expect(floor(h, 'Investments')).toMatch(/up 58\.2%.*down 5\.0%/);
			expect(floor(h, 'Investments')).not.toMatch(/(up|down) £/);
			expect(floor(h, 'Property')).not.toContain('down');
		}
		const fell: HomeMonths = {
			...v5,
			...(v5.isles && {
				isles: {
					...v5.isles,
					kinds: v5.isles.kinds.map((k) => ({ ...k, changes: k.changes.filter(({ way }) => way === 'down') }))
				}
			})
		};
		expect(floor(draw(fell), 'Investments')).toContain('down £4,593');
		// every change of every golden is on its storey, and where the longest words do not fit, how many are still said
		for (const { name, page, masked } of pages) {
			if (masked) continue;
			const h = draw(page);
			for (const { label, changes, things } of page.isles?.kinds ?? []) {
				const said = floor(h, label);
				expect(said.match(/\b(up|down) /g) ?? [], `${name} ${label}`).toHaveLength(changes.length);
				if (changes.length > 1) expect(said).toContain(`${String(things.length)} records`);
			}
		}
	});
	it('MA-504 R2-f601: a viewer is told no count and no change, for those they are sent are of the records shared with them', () => {
		const page = pageOf('viewer-one-shares');
		// the document has them, of one member's records, beside storeys that are everyone's
		expect(page.isles?.kinds.map(({ count }) => count)).toContain('9 funds and shares');
		expect(page.isles?.kinds.flatMap(({ changes }) => changes).length).toBeGreaterThan(1);
		for (const h of [draw(page, { hidden: true }), wide(page, { hidden: true }), draw(page)]) {
			expect(floors(h)).toHaveLength(5);
			expect(floor(h, 'Investments')).toContain('15%');
			for (const { label, count } of page.isles?.kinds ?? []) {
				expect(floor(h, label)).not.toContain(count);
				expect(floor(h, label)).not.toMatch(/\b(up|down)\b|records/);
			}
		}
	});
	const crates = (h: string): string[] =>
		h
			.split('class="hh-crate')
			.slice(1)
			.map((c) => words(c.slice(c.indexOf('>') + 1, c.indexOf('</a>'))));
	it('MA-504 R1-f605: a crate says whose part it is, and where it is held when two are called the same', () => {
		for (const h of [draw(pageOf('v5.akash.akash.GBP')), wide(pageOf('v5.akash.akash.GBP'))]) {
			const [home, one, other] = crates(h);
			expect(home).toMatch(/Home, Reading .*Your half/);
			for (const pension of [one, other]) expect(pension).toMatch(/Workplace pension · Aviva .*Akash/);
		}
		expect(crates(wide(v5))[2]).not.toContain('Aviva');
		// a phone has the room to say all of it
		expect(crates(draw(pageOf('v5.akash.akash.GBP')))[1]).toContain('opens at 57');
	});
	it('MA-504 R1-f605: all the largest are a press away, however few they are', () => {
		const few: HomeMonths = {
			...v5,
			picks: v5.picks.map((pick) => ({ ...pick, largest: { ...pick.largest, rows: pick.largest.rows.slice(0, 2) } }))
		};
		expect(words(draw(few))).toContain('All 2');
	});
	it('MA-504 QA-h9: the smallest phone gives the names more of the shelf, and a word too long for its room breaks', () => {
		const lessee: HomeMonths = {
			...v5,
			picks: v5.picks.map((pick) => ({
				...pick,
				largest: {
					...pick.largest,
					rows: pick.largest.rows.map((row, i) => (i === 1 ? { ...row, name: 'Leaseholdings' } : row))
				}
			}))
		};
		const largest = (width: number): number => Number(/hh-box"[^>]*height: ?(\d+)px/.exec(wide(v5, {}, width))?.[1]);
		expect(largest(320)).toBeLessThan(largest(390));
		const names = wide(lessee, {}, 320)
			.split('class="hh-crate')
			.slice(1)
			.map((crate) => /class="hh-nm( long)?[^>]*>([^<]*)/.exec(crate)?.slice(1));
		expect(names).toHaveLength(3);
		expect(names[1]).toEqual([' long', 'Leaseholdings']);
		expect(names[0]?.[0], names[0]?.[1]).toBeUndefined();
	});
	it('MA-504 QA-h8: three fronts stand side by side on the narrowest shelf, and keep their sizes beside each other', () => {
		const near = (all: number[]) => all.map((n) => Math.round(n));
		expect(near(frontsOf([1, 0.49, 0.46], 108, false))).toEqual([108, 53, 50]);
		const close = frontsOf([1, 0.96, 0.9], 108, false);
		expect(close.reduce((sum, side) => sum + side, 0)).toBeLessThanOrEqual(220);
		expect((close[1] ?? 0) / (close[0] ?? 1)).toBeCloseTo(0.96);
		expect(frontsOf([1, 0.01], 108, false)[1]).toBe(22);
		// hidden, or a viewer's, every one is as large as the next
		expect(new Set(frontsOf([1, 0.5, 0.2], 108, true)).size).toBe(1);
		expect(new Set(frontsOf([undefined, undefined], 108, false)).size).toBe(1);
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
		expect(oursBoard(box(60, 100, 200, 400), size, ground, 18, 22)?.x).toBe(8);
		expect(oursBoard(box(130, 380, 200, 400), size, ground, 18, 22)?.y).toBe(314);
	});
	it('MA-504 QA-h5: what is ours never lies on the total: it goes under it, or beside it over the ground', () => {
		const total = box(16, 120, 280, 180);
		expect(oursBoard(box(330, 100, 380, 300), size, ground, 8, 18, total)).toMatchObject({ x: 222, y: 182 });
		const near = { ...ground, foot: 210 };
		expect(oursBoard(box(330, 100, 380, 200), size, near, 8, 18, total)?.x).toBe(288);
		// clear of it already, it stays at its place
		expect(oursBoard(box(400, 100, 450, 300), size, ground, 8, 18, total)).toMatchObject({ x: 292, y: 160 });
		expect(oursBoard(box(130, 300, 200, 400), size, ground, 8, 18, total)).toMatchObject({ x: 22, y: 314 });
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
	it('QA2-h3: a sheet pulled up to its full height leaves no board over the page’s title', () => {
		const total = box(16, 180, 280, 232);
		const pulled = (foot: number) => oursBoard(box(130, 250, 200, 400), size, { ...ground, foot }, 8, 18, total);
		expect(pulled(26)).toBeUndefined();
		expect(pulled(total.t + size.h - 5)).toBeUndefined();
		// as far up as the total there is still room beside it
		expect(pulled(total.t + size.h - 4)).toMatchObject({ x: 288, y: 180 });
	});
	it('QA2-h2: with too little owed for a cloth to be seen, what is owed stands at the foot of the house', () => {
		const house = box(130, 100, 240, 400);
		const cloth = box(200, 380, 240, 400);
		expect(owedAt(house, { seen: true, box: cloth })).toBe(cloth);
		const none = { seen: false, box: box(0, 0, 0, 0) };
		for (const gone of [none, undefined]) {
			const owed: Right = { ...right('owed', 0, 0, true), box: owedAt(house, gone) };
			const at = rightBoards([owed], { ...ground, foot: 400 }).get('owed');
			expect(at).toMatchObject({ x: 294, y: 360, rod: { from: 235 } });
		}
		const source = readFileSync(new URL('Boards.svelte', import.meta.url), 'utf8');
		expect(source).toContain("box: owedAt(whole, at('owed'))");
	});
	it('QA2-h2: “Owed under 1%” goes on a second line of its board, and “Owed 27%” keeps to one', () => {
		const owed = (page: HomeMonths) => /class="hh-lb[^"]*"(?=>Owed)/.exec(draw(page))?.[0];
		expect(owed(v5)).not.toContain('long');
		const months = v5.months.map((month) => ({ ...month, owedPct: 'under 1%' }));
		expect(owed({ ...v5, months })).toContain('long');
	});
	it('QA2-h4: the sign of a loan paid off rests in the middle of the house, and on no board', () => {
		const house = box(110, 330, 280, 600);
		const sign = (w: number) => (most: number) => ({ w: Math.min(w, most), h: w > most ? 50 : 30 });
		const owed = box(284, 466, 382, 570);
		expect(signAt(house, 592, 390, { owed }, sign(160))).toEqual({ x: 115, y: 560 });
		// one as wide as the tester's: it keeps to the left of what is owed, on two lines
		expect(signAt(house, 592, 390, { owed }, sign(300))).toEqual({ x: 10, y: 540 });
		// what is ours stands over it, or beside it
		const ours = box(8, 402, 106, 506);
		expect(signAt(house, 592, 390, { owed, ours }, sign(300))?.x).toBe(10);
		expect(signAt(house, 530, 390, { owed, ours }, sign(300))).toEqual({ x: 114, y: 478 });
		// with nothing owed any more it has the whole width, and between two near boards there is no room for it
		expect(signAt(house, 592, 390, {}, sign(300))).toEqual({ x: 45, y: 560 });
		const near = { ours: box(278, 117, 376, 172), owed: box(462, 111, 560, 166) };
		expect(signAt(box(384, 90, 444, 178), 168, 568, near, sign(160))).toBeUndefined();
	});
	it('QA2-h4: it falls behind the boards, and on a phone names too long for it are how many they are', () => {
		expect(ruleOf('.hh-paid')).toContain('z-index: -1;');
		expect(ruleOf('.hh-rod')).toContain('z-index: -2;');
		const loans = [
			{ ...v5.loans[0], short: 'Car finance' },
			{ ...v5.loans[1], short: 'HDFC loan' }
		] as HomeLoan[];
		expect([shortNames(loans, true), shortNames(loans, false)]).toEqual(['2 loans', 'Car finance and HDFC loan']);
		expect(shortNames([{ ...loans[0], short: 'A very long name for one loan' } as HomeLoan], true)).toMatch(/^A very/);
		const source = readFileSync(new URL('Boards.svelte', import.meta.url), 'utf8');
		expect(source).toContain('signAt(');
		expect(source).toContain('shortNames(sign.end.loans, low)} paid off');
	});
	it('MA-504: the arrow has said more or less, so the board says only till when', () => {
		expect(tillOf('more by Oct 2045')).toBe('by Oct 2045');
		expect(tillOf('less owed than today')).toBe('on today');
		expect(tillOf(undefined)).toBe('');
	});
});

describe('MA-504: the phone’s sheet, when Home is gone back to', () => {
	it('MA-504 QA-h10: it stands as it was last left, once, and where it was low there is nothing to put back', () => {
		const place = new SheetPlace();
		expect(place.back()).toBeUndefined();
		place.leave({ height: 'half', top: 0 });
		place.leave({ height: 'full', top: 420 });
		expect(place.back()).toEqual({ height: 'full', top: 420 });
		expect(place.back()).toBeUndefined();
		place.leave({ height: 'low', top: 0 });
		expect(place.back()).toBeUndefined();
	});
});

describe('MA-504: how the page is laid out', () => {
	it('MA-504 R2-d2: what it is laid out by is measured by sizes.ts, never while the browser tells of a change', () => {
		for (const file of ['HomeHouse.svelte', 'HouseWait.svelte']) {
			const source = readFileSync(new URL(file, import.meta.url), 'utf8');
			expect(source, file).toContain('measured([');
			expect(source, file).not.toMatch(/new ResizeObserver|bind:(client|offset|content|borderBox)/);
		}
	});
	const room: Room = { w: 390, h: 760, head: 146, top: 230, said: 374, cards: 390, time: 0, under: 0 };
	describe('a phone on its side', () => {
		const SHORT = '@media (max-height: 445px) and (min-width: 560px), (max-height: 487px) and (max-width: 559px)';
		const SHORTEST = '@media (max-height: 357px)';
		const px = (name: string, rule: string): number => Number(new RegExp(`\\b${name}: (\\d+)px`).exec(rule)?.[1]);
		/** How far down the sheet the tab bar's top is, which is 77 px high, when the sheet is low. */
		const seen = (room: number, head: number): number =>
			standSize({ room, gap: 36, foot: 77, head, heights: ['low', 'half', 'full'], half: 0.5 }).low - 77;
		it('QA2-h1: on the smallest phone on its side the line of months is over the tab bar, as large as a finger', () => {
			const line = px('height', ruleOf('.sht.hh-sheet .hh-track', SHORTEST));
			const foot = px('padding-top', ruleOf('.sht-stand .sht.hh-sheet > .sht-in', SHORTEST)) + line;
			expect(line).toBeGreaterThanOrEqual(44);
			expect(foot + 4).toBeLessThanOrEqual(seen(320, foot + 10));
			expect(ruleOf('.hh-sheet .hh-years', SHORTEST)).toContain('display: none;');
		});
		it('QA2-h1: in any short window the month stands beside its line, whose dates are over the tab bar too', () => {
			expect(ruleOf('.hh-sheet .hh-strip', SHORT)).toContain('display: flex;');
			const foot =
				px('padding-top', ruleOf('.sht-stand .sht.hh-sheet > .sht-in', SHORT)) +
				px('height', ruleOf('.sht.hh-sheet .hh-track', SHORT)) +
				21;
			expect(foot).toBeLessThanOrEqual(seen(358, foot + 10));
			// too narrow for all three, the next loan's button goes
			const narrow = '@media (max-height: 487px) and (max-width: 559px) {';
			expect(ruleOf('.sht.hh-sheet .hh-next', narrow)).toContain('display: none;');
		});
		it('QA2-h1: the grabber’s place ends over the month, so the next loan’s button is pressed wherever it is', () => {
			for (const at of [SHORT, SHORTEST]) {
				const grip = px('height', ruleOf('.hh-sheet > .sht-grip', at));
				expect(grip).toBeLessThanOrEqual(at === SHORT ? 23 : 13);
			}
		});
		it('QA2-h5: “Ask about Home” is whole there: the pills beside it give up their arrows first', () => {
			const side = '@media (max-height: 500px) and (min-width: 560px)';
			expect(ruleOf('.hh-page .vbar:not(.vrow) > .vpill > .chv', side)).toContain('display: none;');
			expect(ruleOf('.hh-page .vbar:not(.vrow) > .vpill.ccy > .vcoin + span', side)).toContain('display: none;');
		});
	});
	it('QA2-h8: a storey with two lines has the room for them, which the largest’s fronts give up, and no name does', () => {
		expect(ruleOf('.hh-floor:has(> .hh-no)')).toContain('min-height: 42px;');
		const front = (h: string) => /class="hh-box"[^>]* style="([^"]*)"/.exec(h)?.[1];
		for (const at of [820, 900]) expect(front(wide(v5, {}, at)), String(at)).toBe('height: 80px; min-width: 96px;');
		expect(front(wide(v5, {}, 1440))).toBe('height: 100px;');
		expect(front(wide(v5, { hidden: true }, 820))).toBe('height: 80px;');
		expect(front(draw(v5))).toBe('height: 92px;');
	});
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
	it('MA-504 QA-h5: on a phone on its side the house stands beside the total, not under it', () => {
		const side: Room = { ...room, w: 667, h: 375, head: 60, top: 142, said: 290, cards: 667 };
		expect(padOf('low', side, 170)).toEqual({ top: 66, right: 100, bottom: 184, left: 398 });
		// the total reaches too far across, and the house keeps its place under it
		expect(padOf('low', { ...side, said: 420 }, 170)).toMatchObject({ top: 154, left: 100 });
	});
	it('MA-504: a sheet pulled all the way up covers the house, which never shrinks to nothing', () => {
		expect(padOf('low', room, 730).bottom).toBe(760 - 230 - 130 + 14);
		expect(padOf('low', { ...room, h: 300 }, 200).bottom).toBe(14);
	});
	it('MA-504: on a wide page it stands beside the cards, over the months, under the total only where that is over it', () => {
		const big: Room = { w: 1116, h: 780, head: 12, top: 100, said: 1100, cards: 476, time: 135, under: 0 };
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

describe('the pictures in what opens over the page', () => {
	/** Every picture of a sheet, in order: its own drawing and no more. */
	const pics = (h: string): string[] => [...h.matchAll(/<svg class="pic .*?<\/svg>/gs)].map(([svg]) => svg);
	const picOf = (page: HomeMonths, props: Case): string => {
		const [first = ''] = pics(draw(page, props));
		expect(first).toMatch(/<(path|rect|ellipse|circle)/);
		return first;
	};
	const withLoan = (over: Partial<HomeLoan>, repaid?: number): HomeMonths => ({
		...v5,
		loans: v5.loans.map((loan) => (loan.id === 'bnpl_1' ? { ...loan, ...over } : loan)),
		...(v5.isles && {
			isles: {
				...v5.isles,
				stones: (v5.isles.stones ?? []).map((stone) => {
					const { repaid: _repaid, ...rest } = stone;
					return stone.id === 'bnpl_1' ? { ...rest, ...(repaid !== undefined && { repaid }) } : stone;
				})
			}
		})
	});
	const firstLargest = (over: Partial<OwnedRow>): HomeMonths => ({
		...v5,
		picks: v5.picks.map((pick) => ({
			...pick,
			largest: { ...pick.largest, rows: pick.largest.rows.map((row, i) => (i === 0 ? { ...row, ...over } : row)) }
		}))
	});

	it('MA-503 R1-f405: a word this app has no picture of yet is the plain picture of its kind, never an empty box', () => {
		const word = 'moon_base' as never;
		expect(picOf(withLoan({ what: word }), { show: 'bnpl_1' })).toBe(
			picOf(withLoan({ what: 'other_loan' }), { show: 'bnpl_1' })
		);
		const paid = (what?: Payout['what']) =>
			picOf(withPayouts({ items: [paying('a', '2026-12-10', what && { what })] }), { show: 'payouts' });
		expect(paid(word)).toBe(paid('fixed_deposit'));
		expect(picOf(firstLargest({ what: word }), { show: 'largest' })).toBe(
			picOf(firstLargest({ what: 'house' }), { show: 'largest' })
		);
	});

	it('MA-504 R1-a5: a loan’s lines and a bag’s tags fill as it is repaid, and claim nothing where nobody may know', () => {
		for (const what of ['personal_loan', 'bnpl'] as const) {
			const at = (repaid?: number, hidden = false) => picOf(withLoan({ what }, repaid), { show: 'bnpl_1', hidden });
			expect(new Set([at(), at(0.4), at(1)]).size, what).toBe(3);
			expect(at(0.4, true), what).toBe(at(undefined, true));
		}
		// how much of a home's loan is repaid is not how far its walls are up
		const home = (repaid?: number) => picOf(withLoan({ what: 'home_loan_building' }, repaid), { show: 'bnpl_1' });
		expect(home(0.9)).toBe(home());
	});

	it('MA-503 R1-f404: a home being built has its walls as far up as its loan is drawn, on the shelf and in the sheet', () => {
		const built = (drawn?: number): HomeMonths =>
			firstLargest({ what: 'building', ...(drawn !== undefined && { drawn }) });
		const shelf = (page: HomeMonths, hidden = false): string => {
			const h = draw(page, { hidden });
			return pics(h.slice(h.indexOf('class="hh-crate')))[0] ?? '';
		};
		const sheet = (page: HomeMonths, hidden = false): string => picOf(page, { show: 'largest', hidden });
		for (const seen of [shelf, sheet]) {
			expect(new Set([seen(built(0.1)), seen(built(0.6)), seen(built(1))]).size).toBe(3);
			expect(seen(built())).toBe(seen(built(0)));
			expect(seen(built(0.6), true)).toBe(seen(built(), true));
		}
		// what the api wrote is what is handed on, and only of a home being built
		const rows = pageOf('v5.akash.mashu.GBP').picks[0]?.largest.rows ?? [];
		expect(rows.flatMap((row) => pictureOf(row, false).look.full ?? [])).toEqual(
			rows.flatMap((row) => row.drawn ?? [])
		);
		expect(rows.some((row) => row.what === 'building' && row.drawn !== undefined)).toBe(true);
	});
});

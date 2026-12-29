/** MA-446: the stub's card at the top of Assets and Debts, composed as the backend's `wealth/parts.py`, `assets.py` and
 * `debts.py` compose it. The goldens hold the stub and the api equal on household-v5; these hold the helpers and the
 * cases household-v5 does not reach (a card that is owed, a payment that changes next year, a loan with no payment, an
 * uneven joint loan, a viewer, a kind of one record). Every person and figure is made up. */
import { describe, expect, it } from 'vitest';
import type { ChartPart, PartsChart } from '#lib/wealth/records.ts';
import { buildAssets } from './assets.ts';
import { buildDebts } from './debts.ts';
import { exact, exactOf } from './exact.ts';
import { StubHousehold } from './household.ts';
import { figuresWith } from './oracle.ts';
import {
	altOf,
	at,
	figureLines,
	figureLinesExact,
	hasTab,
	ofWords,
	partSwitch,
	shareTextOf,
	splitExact,
	toneAt,
	viewLink
} from './parts.ts';
import { HOUSEHOLD } from './sums.ts';

const switchOf = (chart: PartsChart | undefined, id: string) => chart?.switches.find((s) => s.id === id);
const partOf = (chart: PartsChart | undefined, id: string, part: string): ChartPart | undefined =>
	switchOf(chart, id)?.parts.find((p) => p.id === part);
const facts = (p: ChartPart | undefined) =>
	Object.fromEntries((p?.lists ?? []).map((l) => [l.title, l.lines.map((x) => x.label)]));

describe('MA-446: the parts’ helpers, as `wealth/parts.py`', () => {
	it('the currency beside the page’s is rupees, or pounds on a page in rupees', () => {
		expect(altOf('GBP')).toBe('INR');
		expect(altOf('USD')).toBe('INR');
		expect(altOf('INR')).toBe('GBP');
	});

	it('the parts and their rounded figures pair one to one, and a figure that is not there is a fault, never a nought', () => {
		expect(at(['a', 'b'], 1)).toBe('b');
		expect(() => at(['a'], 1)).toThrow(RangeError);
	});

	it('a part with no colour of its own takes the tokens in order, round again past five', () => {
		expect([0, 1, 4, 5, 6].map(toneAt)).toEqual(['c1', 'c2', 'c5', 'c1', 'c2']);
	});

	it('what a share is of comes from the page’s words for the whole', () => {
		expect(ofWords('What we own')).toBe('of what we own');
		expect(ofWords('What Mashu owes')).toBe('of what Mashu owes');
	});

	it('a switch says the whole and the split, and the same with no figure while amounts are hidden', () => {
		const s = partSwitch('kind', 'Kind', { total: 1234567n, head: 'GBP', words: 'What we own' }, 'kind', []);
		expect([s.line, s.hidden]).toEqual(['£1,234,567, by kind.', 'What we own, by kind.']);
	});

	it('the parts add up to the whole in both currencies, and a share is of the pounds given, or of the parts’', () => {
		const parts = [
			{ head: exact(10n, 3n), alt: exactOf(1.5), gbp: exactOf(1) },
			{ head: exact(20n, 3n), alt: exactOf(2.5), gbp: exactOf(3) }
		];
		const own = splitExact(parts, { head: 10n, alt: 4n }, 'GBP');
		expect(own.map((p) => [p.head, p.alt])).toEqual([
			[3n, 2n],
			[7n, 2n]
		]);
		expect(own.map((p) => Number(p.share.n) / Number(p.share.d))).toEqual([0.25, 0.75]);
		const ofAll = splitExact(parts, { head: 10n, alt: 4n }, 'GBP', exactOf(8));
		expect(ofAll.map((p) => Number(p.share.n) / Number(p.share.d))).toEqual([0.125, 0.375]);
	});

	it('MA-488: a part at nothing is never given what a converted whole is over its parts’ sum', () => {
		// the whole is €1.80 over the parts' own €1.20, so there are more units to give out than parts that have any
		const none = { head: exactOf(0), alt: exactOf(0), gbp: exactOf(0) };
		const half = { head: exactOf(0.6), alt: exactOf(55), gbp: exactOf(0.5) };
		const split = splitExact([none, half, half], { head: 3n, alt: 110n }, 'EUR');
		expect(split.map((p) => p.head)).toEqual([0n, 2n, 1n]);
		expect(split.map((p) => p.alt)).toEqual([0n, 55n, 55n]);
	});

	it('a panel’s lines add up to their part, and a line at nothing is left out', () => {
		expect(figureLines([2.5, 0.2, 7.3], 10, ['A', 'B', 'C'], 'GBP')).toEqual([
			{ label: 'A', fig: { amount: '3', currency: 'GBP' } },
			{ label: 'C', fig: { amount: '7', currency: 'GBP' } }
		]);
		expect(figureLinesExact([exactOf(0), exactOf(4.6)], 5n, ['A', 'B'], 'INR')).toEqual([
			{ label: 'B', fig: { amount: '5', currency: 'INR' } }
		]);
	});

	it('a share is one decimal, and never 0.0% for something that is there', () => {
		expect([shareTextOf(0.6986), shareTextOf(0.0004), shareTextOf(0), shareTextOf(1)]).toEqual([
			'69.9%',
			'under 0.1%',
			'0.0%',
			'100.0%'
		]);
	});

	it('an admin has a tab for every member who is not a viewer; a member for themself; nobody for a viewer', () => {
		const set = figuresWith((v5) => {
			v5.members.push({ id: 'vee', name: 'Vee', role: 'viewer', admin: false, access: 'standard' });
		});
		const admin = new StubHousehold({ figures: set });
		expect(['akash', 'mashu', 'mani', 'vee', 'nobody'].map((m) => hasTab(admin, m))).toEqual([
			true,
			true,
			true,
			false,
			false
		]);
		const member = new StubHousehold({ figures: set, me: 'mashu' });
		expect(['akash', 'mashu', 'mani'].map((m) => hasTab(member, m))).toEqual([false, true, false]);
		const viewer = new StubHousehold({ figures: set, me: 'vee' });
		expect(['akash', 'mashu', 'vee'].map((m) => hasTab(viewer, m))).toEqual([false, false, false]);
		expect(viewLink(admin, 'mashu', 'Mashu')).toEqual({ to: { view: 'mashu' }, open: 'See Mashu’s view' });
		expect(viewLink(member, 'akash', 'Akash')).toEqual({});
	});
});

describe('MA-446: the Debts card in the cases household-v5 does not reach', () => {
	it('a card that is owed is its own part, in the quiet ink, with its statement, revolving, and Open the card', () => {
		const h = new StubHousehold({
			figures: figuresWith((v5) => {
				const card = v5.debts.find((d) => d.id === 'card');
				if (card) card.balance = 900;
			})
		});
		const chart = buildDebts(h, HOUSEHOLD, 'GBP').summary.chart;
		const card = partOf(chart, 'loan', 'card');
		expect(card?.tone).toBe('owed');
		expect(card?.sub).toBe('revolving · Tue 1 Dec statement not in yet');
		expect(card?.head).toBe('UK · cards');
		expect(card?.open).toBe('Open the card');
		expect(facts(card).Statement).toEqual(['minimum £25, due Fri 20 Nov']);
		expect(chart?.foot).toContain('buy now pay later, cards)');
	});

	it('a payment that changes next year says the month and year; a loan with no payment and no end says so', () => {
		const h = new StubHousehold({
			figures: figuresWith((v5) => {
				const car = v5.debts.find((d) => d.id === 'car_loan_1');
				if (car?.payment_change) car.payment_change.from = '2027-03';
				const monzo = v5.debts.find((d) => d.id === 'personal_loan_2');
				if (monzo) delete monzo.planned_payoff;
			})
		});
		const chart = buildDebts(h, HOUSEHOLD, 'GBP').summary.chart;
		expect(partOf(chart, 'loan', 'car_loan_1')?.sub).toMatch(/^£\d+ a month from Mar 2027$/);
		expect(partOf(chart, 'loan', 'personal_loan_2')?.sub).toBe('no payment on record');
	});

	it('an uneven joint loan says each owner’s share, and in a member’s view the member’s own share of it', () => {
		const h = new StubHousehold({
			figures: figuresWith((v5) => {
				const mortgage = v5.debts.find((d) => d.id === 'mortgage');
				if (mortgage)
					mortgage.owners = [
						['akash', 60],
						['mashu', 40]
					];
			})
		});
		const household = partOf(buildDebts(h, HOUSEHOLD, 'GBP').summary.chart, 'loan', 'mortgage');
		expect(facts(household).Whose?.[0]).toMatch(/^Joint: Akash 60% and Mashu 40%$/);
		expect(Object.keys(facts(household))).toEqual(['Whose', 'Payment', 'Each share']);
		const theirs = buildDebts(h, 'mashu', 'GBP').summary.chart;
		expect(switchOf(theirs, 'member')).toBeUndefined();
		expect(facts(partOf(theirs, 'loan', 'mortgage')).Whose).toEqual(['Mashu’s 40%']);
	});

	it('a view that owes nothing has no card', () => {
		expect(buildDebts(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP').summary.chart).toBeUndefined();
	});
});

describe('MA-446: the Assets card in the cases household-v5 does not reach', () => {
	it('a kind of one record names one of it', () => {
		const h = new StubHousehold({
			figures: figuresWith((v5) => {
				const cash = v5.assets.filter((a) => ['savings_account', 'current_account', 'cash'].includes(a.kind));
				const keep = cash[0]?.id;
				v5.assets = v5.assets.filter((a) => !cash.some((c) => c.id === a.id) || a.id === keep);
			})
		});
		const kind = partOf(buildAssets(h, HOUSEHOLD, 'GBP').summary.chart, 'kind', 'cash');
		expect(kind?.sub).toBe('1 account or pot');
		expect(kind?.head).toBe('1 account or pot · of what we own');
	});

	it('a member’s view has no Owner switch and no Whose in a kind’s panel; a member reaches only their own view', () => {
		const chart = buildAssets(new StubHousehold({ me: 'mashu' }), 'mashu', 'INR').summary.chart;
		expect(chart?.of).toBe('of what I own');
		expect(switchOf(chart, 'owner')).toBeUndefined();
		const kind = switchOf(chart, 'kind')?.parts[0];
		expect(Object.keys(facts(kind))).toEqual(['Where', 'Largest first']);
		expect(kind?.alt?.currency).toBe('GBP');
		const owners = switchOf(buildAssets(new StubHousehold({ me: 'mashu' }), HOUSEHOLD, 'GBP').summary.chart, 'owner');
		expect(owners?.parts.map((p) => p.to ?? null)).toEqual([null, { view: 'mashu' }, null]);
	});
});

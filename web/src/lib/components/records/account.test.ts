// MA-459 (board Web v4 · Investment account, the pick 1a): an investment account's sections and every investment
// together, drawn from the shapes the api sends. The accounts and figures are the board's, made up; the titles' AC
// numbers are the tests' in docs/backend/investments-design.md, sections 4 and 10.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { assetQuery, assetsQuery, investmentsQuery } from '#lib/api/queries.ts';
import { ApiError } from '#lib/api/client.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { MASK } from '#lib/privacy/mask.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { CurveSection } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import {
	NO_FILTERS,
	type AccountRow,
	type AssetsPage,
	type InsideSection,
	type InvestmentsPage,
	type LedgerRow,
	type LedgerSection,
	type RecordEdit,
	type RecordSheet,
	type ReturnsSection,
	type XirrChip,
	type XirrWorking
} from '#lib/wealth/records.ts';
import type { AccountCase } from './account-cases.ts';
import AccountCases from './AccountCases.svelte';
import { fieldsOf, firstAccounts, firstOf, notKnown, pencilNames, tabOf, unitsText, wordsOf } from './accounts.ts';

/** Removes every match until none is left, so nothing a removal joins back together survives (CodeQL). */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const clean = (html: string) => stripAll(html, /<!--[^>]*-->/g);
const words = (html: string) =>
	stripAll(clean(html), /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();
const html = (c: AccountCase, on = false) => clean(render(AccountCases, { props: { c, on } }).body);
const text = (c: AccountCase, on = false) => words(html(c, on));
const count = (s: string, part: string) => s.split(part).length - 1;

/** Anything a member could read or hear as an amount; a day's exchange rate is nobody's money and stays (mask.ts). */
const AMOUNT = /[£₹$€]\s?\d/;
const leaks = (h: string) => AMOUNT.test(stripAll(h, /£1 = [₹$€][\d.,]+/g));

const gbp = (amount: string, pre?: string): Fig => ({ amount, currency: 'GBP', ...(pre ? { pre } : {}) });
const inr = (amount: string, pre?: string): Fig => ({ amount, currency: 'INR', ...(pre ? { pre } : {}) });

const edit = (seq: number, what: 'amount' | 'day', current: string): RecordEdit => ({
	recordId: 'isa',
	field: `event.${String(seq)}.${what}`,
	kind: what === 'day' ? 'date' : 'amount',
	label: what === 'day' ? 'Date' : 'Amount',
	current,
	note: 'Save writes a correction with its audit row.',
	...(what === 'amount' ? { currency: 'GBP' as const, lead: '£' } : {})
});
const single = (seq: number, title: string, day: string, iso: string, fig: Fig): LedgerRow => ({
	id: `p${String(seq)}`,
	title: [{ text: title }],
	note: [{ text: day }],
	fig,
	edits: { amount: edit(seq, 'amount', fig.amount), day: edit(seq, 'day', iso) }
});
const run = (id: string, times: number, note: string, total: string): LedgerRow => ({
	id,
	title: [{ fig: gbp('500') }, { text: ` a month, ${String(times)} times` }],
	note: [{ text: note }],
	fig: gbp(total, '+')
});
const TAKEN = single(26, 'Withdrawn', 'Tue 17 Jun 2025', '2025-06-17', gbp('1500', '−'));
const OPENING = single(2, 'Opening payment', 'Mon 3 Jul 2023', '2023-07-03', gbp('3500', '+'));
const balance = (seq: number, day: string, iso: string, value: string, gain: string, up = true): LedgerRow => ({
	id: `b${String(seq)}`,
	title: [{ text: day }],
	note: [{ fig: gbp('22500') }, { text: ' in by then' }],
	fig: gbp(value),
	gain: { word: up ? 'Gain' : 'Loss', fig: gbp(gain, up ? '▲ ' : '▼ '), up },
	edits: { amount: edit(seq, 'amount', value), day: edit(seq, 'day', iso) }
});
const LEDGER: LedgerSection = {
	kind: 'ledger',
	title: 'Payments and balances',
	aside: 'newest first',
	payments: {
		label: 'Payments · 43',
		runs: [
			run('r1', 18, 'Tue 1 Jul 2025 to Tue 1 Dec 2026', '9000'),
			TAKEN,
			run('r2', 23, 'Tue 1 Aug 2023 to Mon 2 Jun 2025', '11500'),
			OPENING
		],
		history: {
			open: 'Show all 43 payments',
			title: 'Every payment',
			sub: [{ text: '43 payments: ' }, { fig: gbp('24000') }, { text: ' in' }],
			years: [
				{
					label: '2023',
					said: [{ fig: gbp('8000') }, { text: ' in' }],
					rows: [
						{ id: 'event.2', day: 'Mon 3 Jul', on: 'Mon 3 Jul 2023', what: 'Opening payment', fig: gbp('3500', '+') }
					]
				}
			],
			foot: []
		}
	},
	balances: {
		label: 'Balances · 8',
		first: 3,
		more: 'Show all 8 balances',
		rows: [
			balance(60, 'Mon 21 Dec 2026', '2026-12-21', '27060', '4560'),
			balance(59, 'Sat 5 Dec 2026', '2026-12-05', '26480', '3980'),
			balance(58, 'Thu 5 Nov 2026', '2026-11-05', '26010', '4010'),
			balance(57, 'Mon 5 Oct 2026', '2026-10-05', '25480', '3980'),
			balance(56, 'Sun 5 Jul 2026', '2026-07-05', '23050', '3050'),
			balance(55, 'Sun 5 Apr 2026', '2026-04-05', '20310', '1810'),
			balance(54, 'Mon 5 Jan 2026', '2026-01-05', '19240', '2240'),
			balance(53, 'Sat 5 Apr 2025', '2025-04-05', '13760', '240', false)
		]
	}
};

const WORKING: XirrWorking = {
	title: 'XIRR 7.0% a year, part of it assumed',
	intro: 'All 6 accounts count, in two parts. Each part weighs as much as its balance today, in pounds.',
	rows: [],
	solve: [],
	parts: [
		{
			label: 'Solved: 7.18%',
			fig: gbp('48500'),
			shareText: '82.0%',
			note: '4 accounts with dated payments, solved together over 92 flows'
		},
		{
			label: 'Assumed: 6.00%',
			fig: gbp('10640'),
			shareText: '18.0%',
			note: '2 accounts with no dated payments, at the household’s default'
		}
	],
	sum: [
		{ text: '(' },
		{ fig: gbp('48500') },
		{ text: ' × 7.18% + ' },
		{ fig: gbp('10640') },
		{ text: ' × 6.00%) ÷ ' },
		{ fig: gbp('59140') },
		{ text: ' = 6.97%' }
	],
	note: 'The assumed part is not a measured return.'
};
const chip = (textOf: string, tone: XirrChip['tone']): XirrChip => ({
	method: tone === 'pause' ? 'default' : 'xirr',
	text: textOf,
	tone,
	working: WORKING
});
const PUT_IN = { ...edit(0, 'amount', '9000'), field: 'invested', label: 'Put in' };
const RETURNS: ReturnsSection = {
	kind: 'returns',
	cells: [
		{ id: 'put_in', label: 'Put in', fig: gbp('9000'), note: [{ text: 'the total, no dates' }], edit: PUT_IN },
		{ id: 'taken_out', label: 'Withdrawn', text: 'Nothing', note: [{ text: 'none given' }] },
		{ id: 'gain', label: 'Loss', fig: gbp('360', '▼ '), up: false, pct: '−4.0%', note: [{ text: 'of what went in' }] },
		{
			id: 'xirr',
			label: 'XIRR',
			text: '6.0%',
			chip: chip('Default', 'pause'),
			note: [{ text: 'assumed, not earned: this account is below what went in' }]
		},
		{ id: 'first', label: 'First payment', text: 'Mon 3 Jul 2023', note: [{ fig: gbp('3500') }] },
		{ id: 'last', label: 'Last payment', text: 'Tue 1 Dec 2026', note: [{ fig: gbp('500') }] }
	],
	foot: [[{ text: 'The total given, ' }, { fig: gbp('9000') }, { text: ', is what counts here.' }]]
};
const INSIDE: InsideSection = {
	kind: 'inside',
	title: 'Inside this account',
	aside: '3 parts, adding up to the balance',
	rows: [
		{ name: 'Global Index Fund', fig: gbp('16500'), share: 0.61, shareText: '61%' },
		{ name: 'Lotus Pharma', units: '1240' },
		{ name: 'Cash in the account', fig: gbp('1260'), units: '37', share: 0.05, shareText: '5%' }
	],
	foot: [{ text: 'As the statement of ' }, { fig: gbp('27060') }]
};

const row = (id: string, over: Partial<AccountRow> = {}): AccountRow => ({
	id,
	href: `/assets/${id}`,
	name: 'Stocks and Shares ISA',
	sub: 'Harbour Invest · UK',
	putIn: gbp('24000'),
	gain: { word: 'Gain', fig: gbp('4560', '▲ '), pct: '19.0%', up: true },
	xirr: { method: 'xirr', text: 'XIRR 9.4%', tone: 'neutral' },
	fig: gbp('27060'),
	when: 'today',
	...over
});
const DEMAT = row('demat_mani', {
	name: 'Demat account',
	sub: 'Tulsi Securities · India',
	xirr: { method: 'default', text: '6% · Default', tone: 'pause' },
	fig: inr('220000'),
	alt: gbp('2000'),
	when: 'on Wed 30 Sep 2026'
});
delete DEMAT.putIn;
delete DEMAT.gain;
const PAGE: InvestmentsPage = {
	empty: false,
	admin: true,
	over: '3 accounts · Akash, Mashu and Mani · UK and India',
	title: 'Investments',
	total: gbp('37700'),
	alt: inr('4147000'),
	altNote: '£1 = ₹110 today',
	currency: 'GBP',
	ask: 'Ask about Investments',
	update: 'Update Investments',
	sections: [{ kind: 'single', title: 'One balance on record', text: 'A curve needs at least two balances.' }, RETURNS],
	aside: 'each in its own currency',
	groups: [
		{ label: 'Akash', total: gbp('27060'), rows: [row('isa')] },
		{
			label: 'Mashu',
			total: gbp('8640'),
			rows: [
				row('isa_m', {
					sub: 'Elm Invest · UK',
					gain: { word: 'Loss', fig: gbp('360', '▼ '), pct: '−4.0%', up: false },
					when: 'on Fri 18 Dec 2026'
				})
			]
		},
		{ label: 'Mani', total: gbp('2000'), rows: [DEMAT] }
	]
};

const CURVE: CurveSection = {
	kind: 'curve',
	title: 'Balance against money in',
	putLabel: 'Money in, net',
	start: 'all',
	points: [
		{ day: '2026-12-05', label: 'Sat 5 Dec 2026', balance: gbp('26480'), moneyIn: gbp('22500'), y: 0.97, inY: 0.83 },
		{ day: '2026-12-21', label: 'Mon 21 Dec 2026', balance: gbp('27060'), moneyIn: gbp('22500'), y: 1, inY: 0.83 }
	],
	steps: [{ day: '2023-07-03', y: 0.83 }],
	marks: [],
	ranges: [{ id: 'all', label: 'All', from: '2026-12-05', to: '2026-12-21', low: 0, high: 1.08, xs: [], ys: [] }],
	legend: [{ key: 'balance', text: 'Balance' }],
	foot: 'Drawn from the 2 balances on record, a dot at each.',
	aria: 'The balance against the money put in'
};
const SHEET: RecordSheet = {
	id: 'isa',
	kind: 'asset',
	back: { href: '/assets/investments', label: 'All investments' },
	over: 'Akash · UK · Harbour Invest',
	title: 'Stocks and Shares ISA',
	sub: 'Akash · UK',
	value: gbp('27060'),
	valueNote: 'on Mon 21 Dec 2026',
	chips: [],
	sections: [CURVE, RETURNS, LEDGER, INSIDE],
	admin: true,
	ask: 'Ask about Stocks and Shares ISA',
	update: 'Update Stocks and Shares ISA'
};

/** The same account with every balance drawn, as the list over the page draws them. */
const whole = (s: LedgerSection): LedgerSection => {
	const { more: _more, ...balances } = s.balances;
	return { ...s, balances: { ...balances, first: balances.rows.length } };
};

describe('MA-459: payments and balances by date', () => {
	it('MA-459 AC12: 43 payments open as four rows, and a button opens all of them over the page', () => {
		const h = html({ kind: 'ledger', section: LEDGER });
		expect(count(h, '<li')).toBe(4);
		expect(words(h)).toContain('£500 a month, 18 times Tue 1 Jul 2025 to Tue 1 Dec 2026 +£9,000');
		expect(words(h)).toContain('Show all 43 payments');
		expect(h.split('<button').find((b) => b.includes(TestIDs.historyOpen))).toContain('aria-haspopup="dialog"');
		expect(h).not.toContain('/activity');
		expect(h).toMatch(/aria-pressed="true"[^>]*data-tab="payments"/);
	});

	it('MA-465 AC1: a tab shows on the page the rows the api counts, and no more', () => {
		expect(firstOf(LEDGER, 'payments')).toHaveLength(4);
		expect(firstOf(LEDGER, 'balances')).toHaveLength(3);
	});

	it('MA-459 AC4, MA-465 AC1: the balances tab shows three of eight, each with what was in by then and its gain or loss', () => {
		const c = { kind: 'ledger', section: LEDGER, tab: 'balances' } as const;
		expect(count(html(c), '<li')).toBe(3);
		expect(text(c)).toContain('Mon 21 Dec 2026 £22,500 in by then £27,060 Gain ▲ £4,560');
		const button = html(c)
			.split('<button')
			.find((b) => b.includes(TestIDs.ledgerMore));
		expect(button).toContain('aria-haspopup="dialog"');
		expect(button).toContain('Show all 8 balances');
		expect(count(html({ ...c, section: whole(LEDGER) }), '<li')).toBe(8);
		expect(html({ ...c, section: whole(LEDGER) })).toMatch(/mp-dq[^>]*><span class="sr-only">Loss<\/span> ▼ £240/);
	});

	it('MA-459 AC4: an account with no payments has no tabs, only its balances', () => {
		const { payments: _none, ...rest } = LEDGER;
		expect(tabOf(rest, 'payments')).toBe('balances');
		expect(firstOf(rest, 'payments')).toEqual([]);
		const h = html({ kind: 'ledger', section: rest });
		expect(h).not.toContain(TestIDs.ledgerTab);
		expect(count(h, '<li')).toBe(3);
	});

	it('MA-459 AC27: a single row has two pencils, its amount and its date, named without the amount; a run has none', () => {
		const h = html({ kind: 'ledger', section: LEDGER });
		expect(count(h, `data-testid="${TestIDs.correctFigure}"`)).toBe(4);
		expect(h).toContain('aria-label="Correct the amount of the payment of Tue 17 Jun 2025"');
		expect(h).toContain('aria-label="Correct the date of the payment of Tue 17 Jun 2025"');
		expect(h).toContain('id="s-e-event.26.day"');
		const first = LEDGER.balances.rows[0] ?? OPENING;
		expect(pencilNames(first, 'balances')).toEqual({
			amount: 'Correct the amount of the balance of Mon 21 Dec 2026',
			day: 'Correct the date of the balance of Mon 21 Dec 2026'
		});
		expect(fieldsOf(run('r', 3, 'x', '1500'))).toEqual([]);
		expect(wordsOf([{ fig: gbp('500') }, { text: ' a month' }])).toBe('a month');
	});

	it('MA-459 AC27: a reader who is not an admin sees no pencil', () => {
		const bare = (r: LedgerRow): LedgerRow => {
			const { edits: _edits, ...rest } = r;
			return rest;
		};
		const section = { ...LEDGER, balances: { ...LEDGER.balances, rows: LEDGER.balances.rows.map(bare) } };
		expect(html({ kind: 'ledger', section, tab: 'balances' })).not.toContain(TestIDs.correctFigure);
	});

	it('MA-459 AC27: the date and the amount each open the one editor in the row’s place', () => {
		const amount = html({ kind: 'ledger', section: LEDGER, editing: 'event.26.amount' });
		expect(count(amount, `data-testid="${TestIDs.correctEditor}"`)).toBe(1);
		expect(count(amount, '<li')).toBe(4);
		expect(amount).not.toContain('Correct the amount of the payment of Tue 17 Jun 2025');
		expect(html({ kind: 'ledger', section: LEDGER, editing: 'event.2.day' })).toContain('3 Jul 2023');
		const hidden = html({ kind: 'ledger', section: LEDGER, editing: 'event.26.amount' }, true);
		expect(hidden).toContain(TestIDs.correctShow);
		expect(hidden).not.toContain('1500');
	});

	it('MA-459 AC27: a saved row keeps its line under it, or under the list once it has joined a run', () => {
		const kept = html({ kind: 'ledger', section: LEDGER, kept: 'event.26.amount' });
		expect(count(kept, 'data-keeps')).toBe(2);
		expect(kept).toContain('data-keeps="event.26.amount event.26.day"');
		const gone = html({ kind: 'ledger', section: LEDGER, kept: 'event.50.amount' });
		expect(gone).toContain('data-keeps="event.50.amount"');
		expect(html({ kind: 'ledger', section: LEDGER, kept: 'invested' })).not.toContain('data-keeps="invested"');
	});
});

describe('MA-459: returns, what went in, and what is inside', () => {
	it('MA-459 AC8: a loss reads ▼ in the quiet colour with its share, and an assumed 6% says it was not earned', () => {
		const h = html({ kind: 'returns', section: RETURNS });
		expect(h).toMatch(/mp-dq[^>]*>▼ £360/);
		expect(words(h)).toContain('−4.0% of what went in');
		expect(words(h)).toContain('assumed, not earned: this account is below what went in');
		expect(h).toContain('aria-label="How this XIRR of 6.0% is worked out"');
		// how it came stands under the figure while it is assumed, and once
		expect(h).toMatch(/<span class="mp-chip chip-s mp-pause iv-how">Default<\/span>/);
		expect(count(words(h), 'Default')).toBe(1);
		expect(h).toContain('id="s-e-invested"');
		expect(words(h)).toContain('First payment Mon 3 Jul 2023 £3,500');
	});

	it('MA-459 AC9: a line under the figures says what they leave out, and an open figure its editor', () => {
		expect(text({ kind: 'returns', section: RETURNS })).toContain('The total given, £9,000, is what counts here.');
		const h = html({ kind: 'returns', section: RETURNS, editing: 'invested' });
		expect(h).toContain(TestIDs.correctEditor);
		expect(words(h)).toContain('being corrected');
	});

	it('MA-459 AC8: what is not on record reads so, in quiet ink, never as a zero', () => {
		const section: ReturnsSection = {
			kind: 'returns',
			cells: [
				{ id: 'put_in', label: 'Put in', text: 'Not on record', note: [{ text: 'no payment sent yet' }] },
				{ id: 'taken_out', label: 'Withdrawn', text: 'Not on record', note: [] },
				{ id: 'gain', label: 'Gain or loss', text: 'Not known', note: [] }
			]
		};
		const h = html({ kind: 'returns', section });
		expect(count(h, 'iv-na')).toBe(3);
		expect(words(h)).not.toMatch(/£0|₹0/);
		expect([notKnown('Not known'), notKnown('Nothing'), notKnown(undefined)]).toEqual([true, false, false]);
	});

	it('MA-459 AC8: with a total and no dates, two bars on one scale and, for an admin, the way to send the dates', () => {
		const section = {
			kind: 'went_in' as const,
			title: 'What went in, and today',
			aside: 'no dates yet',
			rows: [
				{ label: 'Put in', fig: gbp('9000'), share: 1 },
				{ label: 'Balance', fig: gbp('8640'), share: 0.96 }
			],
			text: 'For the curve and a real XIRR, send the list of payments.'
		};
		const h = html({ kind: 'went_in', section: { ...section, ask: 'Send the payments of the ISA' } });
		expect(h).toMatch(/width: ?100%/);
		expect(h).toMatch(/width: ?96%/);
		expect(words(h)).toContain('Send them in the chat');
		expect(html({ kind: 'went_in', section })).not.toContain('<button');
	});

	it('MA-459 AC13: what is inside shows each part’s amount or its units and its share, three on the page past five', () => {
		const t = text({ kind: 'inside', section: INSIDE });
		expect(t).toContain('Global Index Fund £16,500 61%');
		expect(t).toContain('Lotus Pharma 1240 units');
		const rows = Array.from({ length: 30 }, (_, i) => ({ name: `Part ${String(i + 1)}`, units: '1' }));
		const many = { ...INSIDE, rows };
		expect(count(html({ kind: 'inside', section: many }), '<li')).toBe(3);
		expect(text({ kind: 'inside', section: many })).toContain('Show all 30 parts');
		expect(count(html({ kind: 'inside', section: { ...INSIDE, rows: rows.slice(0, 5) } }), '<li')).toBe(5);
		const none = text({
			kind: 'inside',
			section: { kind: 'inside', title: 'Inside', rows: [], empty: 'Not on record.' }
		});
		expect(none).toBe('Inside Not on record.');
	});

	it('MA-459 AC10: a return over several accounts shows its two parts and the sum that joins them, and no solve', () => {
		const h = html({ kind: 'working', working: WORKING });
		expect(words(h)).toContain('Solved: 7.18% £48,500 · 82.0%');
		expect(words(h)).toContain('(£48,500 × 7.18% + £10,640 × 6.00%) ÷ £59,140 = 6.97%');
		expect(h).not.toContain('<pre');
	});
});

describe('MA-459: every investment together', () => {
	it('MA-459 AC11: the total, then each account under whose it is, in its own currency, a link to its own page', () => {
		const h = html({ kind: 'page', page: PAGE });
		const t = words(h);
		expect(t).toContain('£37,700 ₹41,47,000 · £1 = ₹110 today');
		for (const g of PAGE.groups) expect(t).toContain(g.label);
		expect(count(h, `data-testid="${TestIDs.investmentsAccount}"`)).toBe(3);
		expect(h).toContain('href="/assets/isa_m"');
		expect(t).toContain('Loss, XIRR ▼ £360 −4.0%');
		expect(t).toContain('Put in Not on record Gain, XIRR Not known 6% · Default ₹2,20,000 £2,000 on Wed 30 Sep 2026');
		expect(count(h, '>today<')).toBe(1);
	});

	it('MA-459 AC11, MA-465 AC1: past five accounts three show, every owner among them', () => {
		const group = (label: string, n: number) => ({
			label,
			total: gbp('1'),
			rows: Array.from({ length: n }, (_, i) => row(`${label}${String(i)}`))
		});
		const groups = [group('A', 20), group('B', 1), group('C', 3)];
		expect(firstAccounts(groups).map((r) => r.length)).toEqual([1, 1, 1]);
		expect(firstAccounts([group('A', 20), group('B', 1)])[0]?.map((r) => r.id)).toEqual(['A0', 'A1']);
		expect(firstAccounts([group('A', 4), group('B', 1)]).map((r) => r.length)).toEqual([4, 1]);
		// Four owners: one account each, so none of them is left out.
		expect(firstAccounts(['A', 'B', 'C', 'D'].map((x) => group(x, 3))).map((r) => r.length)).toEqual([1, 1, 1, 1]);
		expect(firstAccounts([])).toEqual([]);
		const page = { ...PAGE, groups };
		expect(count(html({ kind: 'page', page }), TestIDs.investmentsAccount)).toBe(3);
		expect(text({ kind: 'page', page })).toContain('Show all 24 accounts');
	});

	it('MA-459 AC11: with none on record it says how to begin, and only an admin is sent to the chat', () => {
		const page = { ...PAGE, empty: true, emptyText: 'No investment account yet.', groups: [], sections: [], over: '' };
		expect(text({ kind: 'page', page })).toBe('All assets Investments No investment account yet. Open the chat');
		expect(text({ kind: 'page', page: { ...page, admin: false } })).not.toContain('Open the chat');
	});

	it('MA-459 AC11: nothing here adds an account, buys or sells', () => {
		const all = [html({ kind: 'page', page: PAGE }), html({ kind: 'ledger', section: whole(LEDGER) })].join('');
		expect(words(all)).not.toMatch(/\b(add|buy|sell|trade|top up)\b/i);
	});
});

describe('MA-459 AC16: Hide amounts', () => {
	const cases: AccountCase[] = [
		{ kind: 'ledger', section: whole(LEDGER) },
		{ kind: 'ledger', section: LEDGER },
		{ kind: 'ledger', section: whole(LEDGER), tab: 'balances' },
		{ kind: 'returns', section: RETURNS },
		{ kind: 'inside', section: INSIDE },
		{ kind: 'working', working: WORKING },
		{ kind: 'page', page: PAGE }
	];
	it.each(cases)('MA-459 AC16: no digit follows a currency sign in what is read or heard ($kind)', (c) => {
		expect(leaks(html(c, false))).toBe(true);
		const h = html(c, true);
		expect(leaks(h)).toBe(false);
		expect(h).toContain(MASK);
	});

	it('MA-459 AC16: units hide with the amounts; shares, days and percentages stay', () => {
		const h = html({ kind: 'inside', section: INSIDE }, true);
		expect(h).not.toMatch(/1240|>37</);
		expect(words(h)).toContain('61%');
		expect(unitsText('120', false)).toBe('120');
		expect(text({ kind: 'returns', section: RETURNS }, true)).toContain('−4.0% of what went in');
	});
});

/** The Assets page with an Investments group that carries the way to every investment. */
async function assets(overview: boolean): Promise<AssetsPage> {
	const page = await new StubWealthSource(new StubHousehold()).assets('household', 'GBP', NO_FILTERS);
	const groups = page.groups.map((g) =>
		g.id === 'investments' && overview
			? {
					...g,
					overview: {
						label: 'All investments',
						note: 'the curve and every account',
						href: '/assets/investments' as const
					}
				}
			: g
	);
	return { ...page, groups };
}

describe('MA-459: the page beside the list', () => {
	const source = (page: AssetsPage, answer: () => Promise<InvestmentsPage>): WealthSource =>
		new Proxy(new StubWealthSource(new StubHousehold()), {
			get(target, name, receiver) {
				if (name === 'assets') return () => Promise.resolve(page);
				if (name === 'asset') return () => Promise.resolve(SHEET);
				if (name === 'investments') return answer;
				return Reflect.get(target, name, receiver) as unknown;
			}
		});
	const drawn = async (
		props: { id?: string; investments?: boolean; few?: boolean },
		answer?: () => Promise<InvestmentsPage>
	) => {
		const page = await assets(true);
		const few = { ...page, few: { title: 'Few', text: 'All of them' } };
		const from = source(props.few ? few : page, answer ?? (() => Promise.resolve(PAGE)));
		const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
		await client.query(assetsQuery(from, 'household', 'GBP', NO_FILTERS));
		if (props.id) await client.query(assetQuery(from, props.id, 'GBP'));
		if (props.investments && answer !== WAIT)
			await client.query(investmentsQuery(from, 'household', 'GBP')).catch(() => undefined);
		const { few: _few, ...rest } = props;
		return clean(render(PageAskCase, { props: { page: 'assets', source: from, client, ...rest } }).body);
	};
	const WAIT = () => new Promise<InvestmentsPage>(() => undefined);

	it('MA-459 AC11: it sits beside the list, marked there, with its own Ask', async () => {
		const h = await drawn({ investments: true, few: true });
		expect(h).toContain(`data-testid="${TestIDs.investmentsView}"`);
		expect(h).toMatch(new RegExp(`aria-current="page"[^>]*data-testid="${TestIDs.investmentsAll}"`));
		expect(words(h)).toContain('All investments the curve and every account');
		expect(words(h)).toContain('Ask about Investments');
	});

	it('MA-459 AC11: without an investment account the list has no such row', async () => {
		const page = await assets(false);
		const client = new QueryClient();
		client.setQueryData(['wealth', 'assets', 'household', 'GBP', 'all', 'all', 'any'], page);
		const h = render(PageAskCase, { props: { page: 'assets', source: source(page, WAIT), client } }).body;
		expect(h).not.toContain(TestIDs.investmentsAll);
	});

	it('MA-459 AC16: while it is read its name stands and its figures are shapes; unread, it says so and tries again', async () => {
		const reading = await drawn({ investments: true }, WAIT);
		expect(words(reading)).toContain('Reading the investments…');
		expect(reading).toContain('aria-busy="true"');
		const failed = await drawn({ investments: true }, () => Promise.reject(new Error('down')));
		expect(words(failed)).toContain('The investments could not be read');
		expect(words(failed)).toContain('Try again');
	});

	it('MA-459 AC15: a viewer’s refusal is said in the page’s place', async () => {
		const no = new ApiError(403, 'not_for_viewers', 'Assets are not shown to a viewer yet.');
		const h = await drawn({ investments: true }, () => Promise.reject(no));
		expect(words(h)).toContain('Assets are not shown to a viewer yet.');
		expect(h).not.toContain(TestIDs.investmentsAll);
	});

	it('MA-459 AC16: an account’s sheet leads with its curve, and its way back is every investment', async () => {
		const h = await drawn({ id: 'isa' });
		expect(h).toMatch(/class="backl" href="\/assets\/investments"/);
		const at = [TestIDs.curveScrub, 'aria-label="Returns"', TestIDs.ledgerTab, 'Inside this account'].map((x) =>
			h.indexOf(x)
		);
		expect(at.every((x) => x > 0)).toBe(true);
		expect([...at].sort((a, b) => a - b)).toEqual(at);
	});
});

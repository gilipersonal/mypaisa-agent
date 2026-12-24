// MA-459 (board Web v4 · Investment account, the pick 1a): an investment account's sections, and the account opened
// from Assets like any other record (MA-476), drawn from the shapes the api sends. The accounts and figures are the board's, made up; the titles' AC
// numbers are the tests' in docs/backend/investments-design.md, sections 4 and 10.
import { isRedirect } from '@sveltejs/kit';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { assetQuery, assetsQuery } from '#lib/api/queries.ts';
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
	type InsideSection,
	type LedgerRow,
	type LedgerSection,
	type RecordEdit,
	type RecordSheet,
	type ReturnsSection,
	type XirrChip,
	type XirrWorking
} from '#lib/wealth/records.ts';
import { load } from '../../../routes/assets/investments/+page.ts';
import type { AccountCase } from './account-cases.ts';
import AccountCases from './AccountCases.svelte';
import { fieldsOf, firstOf, notKnown, pencilNames, tabOf, unitsText, wordsOf } from './accounts.ts';
import { assetsView } from './filters.svelte.ts';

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
	title: 'XIRR 6% a year is the household’s default',
	lead: [{ text: 'Put in ' }, { fig: gbp('9000') }, { text: ', on no day on record, so no rate can be solved.' }],
	rows: [],
	solve: [],
	note: 'It is not a measured return.'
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
});

describe('MA-459: what an account never offers', () => {
	it('MA-459 AC11: nothing here adds an account, buys or sells', () => {
		expect(text({ kind: 'ledger', section: whole(LEDGER) })).not.toMatch(/\b(add|buy|sell|trade|top up)\b/i);
	});
});

describe('MA-459 AC16: Hide amounts', () => {
	const cases: AccountCase[] = [
		{ kind: 'ledger', section: whole(LEDGER) },
		{ kind: 'ledger', section: LEDGER },
		{ kind: 'ledger', section: whole(LEDGER), tab: 'balances' },
		{ kind: 'returns', section: RETURNS },
		{ kind: 'inside', section: INSIDE },
		{ kind: 'working', working: WORKING }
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

describe('MA-476: an investment opens from Assets as any other record does', () => {
	const source: WealthSource = new Proxy(new StubWealthSource(new StubHousehold()), {
		get(target, name, receiver) {
			if (name === 'asset') return () => Promise.resolve(SHEET);
			if (name === 'assets') return target.assets.bind(target);
			return Reflect.get(target, name, receiver) as unknown;
		}
	});
	const drawn = async (id?: string) => {
		const client = new QueryClient();
		await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
		if (id) await client.query(assetQuery(source, id, 'GBP'));
		return clean(render(PageAskCase, { props: { page: 'assets', source, client, ...(id ? { id } : {}) } }).body);
	};

	it('MA-476 AC1: with the Investments open, its rows are its investments, and none opens them all together', async () => {
		assetsView.open = 'investments';
		const h = await drawn();
		assetsView.open = undefined;
		expect(h).toContain('id="kb-investments"');
		expect(words(h)).not.toContain('All investments');
		expect(h).not.toContain('/assets/investments');
	});

	it('MA-459 AC16, MA-476 AC2: an account’s sheet leads with its curve, and its way back is All assets', async () => {
		const h = await drawn('isa');
		expect(h).toMatch(/class="backl" href="\/assets"/);
		expect(words(h)).toContain('All assets');
		const at = [TestIDs.curveScrub, 'aria-label="Returns"', TestIDs.ledgerTab, 'Inside this account'].map((x) =>
			h.indexOf(x)
		);
		expect(at.every((x) => x > 0)).toBe(true);
		expect([...at].sort((a, b) => a - b)).toEqual(at);
	});

	it('MA-476 AC3: the address it had opens Assets with the Investments open', () => {
		let sent: unknown;
		try {
			load();
		} catch (e) {
			sent = e;
		}
		expect(isRedirect(sent) && sent.location).toBe('/assets/kind/investments');
	});
});

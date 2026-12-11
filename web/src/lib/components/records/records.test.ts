import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { MASK } from '#lib/privacy/mask.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { ListRow, XirrChip, XirrMethods, XirrWorking } from '#lib/wealth/records.ts';
import { areaPath, labelSide, linePath } from './chart.ts';
import { assetsView, debtsView } from './filters.svelte.ts';
import { pieces, spoken } from './mask.ts';
import { listWords } from './words.ts';
import XirrCases from './XirrCases.svelte';
import type { XirrCase } from './xirr-cases.ts';

describe('amounts hidden on Assets and Debts', () => {
	it('MA-217 AC4: each amount in a sentence is a block, while a rate, a unit price, a share and a date stay', () => {
		const text =
			'UK and India, in pounds at £1 = ₹110.18 (ECB, Tue 1 Dec). Paid in £4,089 and −₹10,000; ₹6 lakh, £400k.';
		expect(
			pieces(text, true)
				.filter((p) => p.hide)
				.map((p) => p.text)
		).toEqual(['£4,089', '−₹10,000', '₹6 lakh', '£400k']);
		expect(spoken('6,437.512 units × ₹87.30, the NAV', true, ['6,437.512'])).toBe('hidden units × ₹87.30, the NAV');
		expect(pieces('XIRR 10.7% · 22.2% on what went in', true)).toEqual([
			{ text: 'XIRR 10.7% · 22.2% on what went in', hide: false }
		]);
	});

	it('MA-217 AC4: a figure that gives an amount away is hidden wherever it appears, once, and an empty one hides nothing', () => {
		expect(pieces('24.0506 shares; 24.0506 again', true, ['24.0506', ''])).toEqual([
			{ text: '24.0506', hide: true },
			{ text: ' shares; ', hide: false },
			{ text: '24.0506', hide: true },
			{ text: ' again', hide: false }
		]);
		// An amount inside a hidden figure is hidden once, with it.
		expect(pieces('SIP ₹10,000 on the 10th', true, ['SIP ₹10,000'])).toEqual([
			{ text: 'SIP ₹10,000', hide: true },
			{ text: ' on the 10th', hide: false }
		]);
		expect(pieces('£5', true)).toEqual([{ text: '£5', hide: true }]);
	});

	it('MA-217 AC4: nothing is hidden while amounts are shown', () => {
		expect(pieces('£415,000', false)).toEqual([{ text: '£415,000', hide: false }]);
	});
});

describe('the record charts', () => {
	it('MA-217 AC2: a line and its area on the 100 by 100 box, and steps that hold each value', () => {
		expect(
			linePath([
				[0, 0],
				[1, 1]
			])
		).toBe('M0.00 100.00 L100.00 0.00');
		expect(
			linePath(
				[
					[0, 0],
					[0.5, 0.5]
				],
				true
			)
		).toBe('M0.00 100.00 L50.00 100.00 L50.00 50.00');
		expect(
			areaPath([
				[0, 0.5],
				[1, 1]
			])
		).toBe('M0.00 50.00 L100.00 0.00 L100.00 100.00 L0.00 100.00 Z');
		expect([linePath([]), areaPath([])]).toEqual(['', '']);
		expect([labelSide(0.95), labelSide(0.05), labelSide(0.5)]).toEqual(['al', 'ar', '']);
	});
});

describe('the Assets filters, kept for the visit', () => {
	it('MA-381 AC2: one kind open at a time, a kind page’s Country set and cleared, kept for the visit', () => {
		assetsView.set({ country: 'IN' });
		expect([assetsView.filters.country, assetsView.filtered]).toEqual(['IN', true]);
		assetsView.clear();
		expect(assetsView.filtered).toBe(false);
		assetsView.toggle('investments');
		assetsView.order = 'soonest';
		expect([assetsView.open, assetsView.order]).toEqual(['investments', 'soonest']);
		// Opening another kind closes the one open, and its order starts again at Largest first.
		assetsView.toggle('deposits');
		expect([assetsView.open, assetsView.order]).toEqual(['deposits', 'largest']);
		assetsView.toggle('deposits');
		expect(assetsView.open).toBeUndefined();
		debtsView.toggle('loans');
		expect([debtsView.open, assetsView.open]).toEqual(['loans', undefined]);
		debtsView.toggle('loans');
		expect([listWords([]), listWords(['A']), listWords(['A', 'B', 'C'])]).toEqual(['', 'A', 'A, B and C']);
	});
});

/* ---------- MA-217, round 2's 2c: how each XIRR came ---------- */

/** Removes every match, again and again until none is left. */
function stripAll(text: string, pattern: RegExp): string {
	let out = text;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const draw = (c: XirrCase, on = false, asked: string[] = []) =>
	stripAll(render(XirrCases, { props: { on, c, asked } }).body, /<!--[^>]*-->/g);
/** What a member reads: the words without the markup, and without what only a screen reader hears. */
const seen = (markup: string) =>
	stripAll(stripAll(markup, /<span class="sr-only">[^<]*<\/span>/g), /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();
const gbp = (amount: string, pre?: string): Fig => ({ amount, currency: 'GBP', ...(pre ? { pre } : {}) });

/** The board's pension over its valuations (t4, 25). */
const valuations: XirrWorking = {
	title: 'XIRR 18.8% a year, from valuations',
	intro:
		'Each dated valuation, the first as money in and the newest as money out. The engine finds the yearly rate that makes them meet.',
	heads: ['Date and valuation', 'Amount', 'Years'],
	rows: [
		{ label: 'Mon 6 Jan 2025 · an earlier statement', fig: gbp('48440', '−'), years: '0.00' },
		{ label: 'Wed 2 Sep 2026 · the newest statement', fig: gbp('64396', '+'), years: '1.65', strong: true },
		{ label: 'No date · a figure from an old sheet', fig: gbp('38752'), years: 'left out' }
	],
	solve: [
		'solve  Σ flow ÷ (1 + r)^years = 0',
		'newton 8% → 17.515% → 18.771% → 18.789%',
		'check  at r = 18.789% the 2 valuations net to £0',
		'shown  18.8% a year'
	],
	note: 'Whatever was paid in between the two valuations counts as growth here, so this is the pension’s growth with its contributions in it. Years count 365.25 days; Claude only puts it into words.'
};
/** The board's fund at the default (t4, 24), an admin's. */
const byDefault: XirrWorking = {
	title: 'XIRR 6% a year, the default',
	intro:
		'No dated pay-ins or pay-outs are on record, so this uses the household’s default growth of 6% a year. Add a pay-in with its date and the real XIRR replaces it.',
	rows: [],
	solve: ['rule   dated flows → XIRR over them', 'found  no dated flow on record', 'shown  6% a year, the default'],
	offer: {
		label: 'Give MyPaisa the past pay-ins',
		note: 'Opens the chat: a statement, the pay-ins with their dates, or an estimate. Each comes back as a card to confirm.',
		ask: 'Give the past pay-ins for Mutual funds · Akash'
	}
};
const LOCK = 'Only an admin adds pay-ins or valuations; ask one in the chat.';
const chip: XirrChip = { method: 'default', text: 'XIRR 6% · Default', tone: 'pause', working: byDefault };

describe('MA-217 AC4: the working, every word the document’s', () => {
	it('MA-217 AC4: a pension over its valuations: the table, the solve, the footnote, and no offer', () => {
		const m = draw({ kind: 'working', working: valuations });
		expect(m).toContain(`data-testid="${TestIDs.xirrWorking}"`);
		const t = seen(m);
		expect(t).toContain('XIRR 18.8% a year, from valuations Each dated valuation');
		expect(t).toContain('Date and valuation Amount Years');
		expect(t).toContain('Mon 6 Jan 2025 · an earlier statement −£48,440 0.00');
		expect(t).toContain('Wed 2 Sep 2026 · the newest statement +£64,396 1.65');
		expect(t).toContain('No date · a figure from an old sheet £38,752 left out');
		expect(t).toContain('newton 8% → 17.515% → 18.771% → 18.789%');
		expect(t).toContain('Years count 365.25 days; Claude only puts it into words.');
		expect(m).toContain('aria-label="The engine’s solve"');
		expect(m).not.toContain(TestIDs.xirrOffer);
	});

	it('MA-217 AC4: amounts hidden mask every amount in the working; the rates, the years and the rule stay', () => {
		const t = seen(draw({ kind: 'working', working: valuations }, true));
		expect(t).not.toMatch(/48,440|64,396|38,752/);
		expect(t).toContain(`−£${MASK} 0.00`);
		expect(t).toContain(`+£${MASK} 1.65`);
		expect(t).toContain('newton 8% → 17.515% → 18.771% → 18.789%');
		expect(t).toContain('shown 18.8% a year');
		expect(seen(draw({ kind: 'working', working: byDefault }, true))).toContain('shown 6% a year, the default');
	});

	it('MA-217 AC4: the default with an admin’s offer, which asks the chat and opens no form', () => {
		const m = draw({ kind: 'working', working: byDefault });
		expect(m).not.toMatch(/<form\b|role="table"/);
		expect(m).toContain('aria-label="How the figure was chosen"');
		expect(m).toMatch(new RegExp(`<button[^>]*title="Opens the chat"[^>]*data-testid="${TestIDs.xirrOffer}"`));
		const t = seen(m);
		// Each line of the rule is its own line of the block, spaced as the board spaces it.
		expect([...m.matchAll(/<span>([^<]*)<\/span>/g)].map((x) => x[1])).toEqual(byDefault.solve);
		expect(t).toContain('Give MyPaisa the past pay-ins Opens the chat: a statement');
		expect(t).not.toContain(LOCK);
	});

	it('MA-217 AC4: a member who is not an admin gets the lock line and no offer', () => {
		const { offer: _offer, ...rest } = byDefault;
		const m = draw({ kind: 'working', working: { ...rest, lock: LOCK } });
		expect(seen(m)).toContain(LOCK);
		expect(m).not.toContain(TestIDs.xirrOffer);
	});
});

describe('MA-217 AC4: the chip on the record is the button; in the list it is a mark', () => {
	it('MA-217 AC4: the chip is a button that opens a dialog, closed, named with how it is worked out', () => {
		const m = draw({ kind: 'chip', chip });
		const button = /<button[^>]*>/.exec(m)?.[0] ?? '';
		expect(button).toContain(`data-testid="${TestIDs.xirrChip}"`);
		expect(button).toContain('aria-haspopup="dialog"');
		expect(button).toContain('aria-expanded="false"');
		expect(button).toContain('aria-label="XIRR 6% · Default. How it is worked out"');
		expect(button).toMatch(/class="mp-chip mchip mp-pause"/);
		expect(seen(m)).toBe('XIRR 6% · Default');
		// Closed, the working is not drawn.
		expect(m).not.toContain(TestIDs.xirrWorking);
		const measured = draw({
			kind: 'chip',
			chip: { ...chip, method: 'xirr', text: 'XIRR 10.7% · From pay-ins', tone: 'neutral' }
		});
		expect(measured).toMatch(/class="mp-chip mchip mp-neutral"/);
	});

	it('MA-217 AC4: a row wears the mark beside its chip, a span inside the one link, with no control in it (S18)', () => {
		const row: ListRow = {
			id: 'workplace_pension_1',
			href: '/assets/workplace_pension_1',
			lead: 'WO',
			name: 'Workplace pension · Aviva',
			note: 'Akash · unlocks at 57',
			fig: gbp('64396'),
			chip: { tone: 'hold', text: 'Locked' },
			xirr: { method: 'valuation_xirr', text: 'XIRR 18.8% · From valuations', tone: 'neutral' }
		};
		const m = draw({ kind: 'row', row });
		expect(m).toMatch(new RegExp(`<span class="mp-chip chip-s mchip mp-neutral" data-testid="${TestIDs.xirrMark}">`));
		expect(m).not.toMatch(/<button|role="button"|tabindex/);
		expect((m.match(/<a /g) ?? []).length).toBe(1);
		expect(seen(m)).toContain('Locked XIRR 18.8% · From valuations');
		const { xirr: _x, chip: _c, ...plain } = row;
		expect(draw({ kind: 'row', row: plain })).not.toMatch(/class="tags"|mchip/);
		const paused = draw({
			kind: 'row',
			row: { ...plain, xirr: { method: 'default', text: 'XIRR 6% · Default', tone: 'pause' } }
		});
		expect(paused).toMatch(/mchip mp-pause/);
	});

	it('MA-217 AC4: the summary’s card counts the methods, the default in amber, with the foot', () => {
		const methods: XirrMethods = {
			title: 'How each XIRR is worked out',
			aside: '36 records take one',
			rows: [
				{
					method: 'xirr',
					label: 'From pay-ins',
					count: '1 record',
					note: 'Parag Parikh Flexi Cap: XIRR over 47 dated flows'
				},
				{
					method: 'valuation_xirr',
					label: 'From valuations',
					count: '1 record',
					note: 'Akash’s Workplace pension · Aviva: XIRR over 2 dated valuations'
				},
				{
					method: 'default',
					label: 'Default',
					count: '34 records',
					note: '6% a year: 29 investments, the PPF and the SIPP with no dated pay-ins, and 3 pensions with one valuation'
				}
			],
			foot: 'Property grows at its valuations or the household’s 6% CAGR, a deposit by its terms, and cash not at all: 51 records take no XIRR.'
		};
		const m = draw({ kind: 'methods', methods });
		expect(m).toContain(`data-testid="${TestIDs.xirrMethods}"`);
		expect((m.match(/mchip mp-neutral/g) ?? []).length).toBe(2);
		expect((m.match(/mchip mp-pause/g) ?? []).length).toBe(1);
		const t = seen(m);
		expect(t).toContain('How each XIRR is worked out 36 records take one');
		expect(t).toContain('From pay-ins 1 record Parag Parikh Flexi Cap: XIRR over 47 dated flows');
		expect(t).toContain('Default 34 records 6% a year: 29 investments');
		expect(t).toContain('51 records take no XIRR.');
		const { foot: _f, ...bare } = methods;
		expect(seen(draw({ kind: 'methods', methods: bare }))).not.toContain('take no XIRR');
	});
});

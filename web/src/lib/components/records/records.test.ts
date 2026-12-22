import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { MASK } from '#lib/privacy/mask.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { ListRow, WorkingExample, XirrChip, XirrMethods, XirrWorking } from '#lib/wealth/records.ts';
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

describe('the kind opened, kept for the visit', () => {
	it('MA-381 AC2: one kind open at a time, at each door', () => {
		assetsView.toggle('investments');
		expect(assetsView.open).toBe('investments');
		assetsView.toggle('deposits');
		expect(assetsView.open).toBe('deposits');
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
/** The board's record at the default (MA-462, Web v4 · XIRR working), an admin's. */
const byDefault: XirrWorking = {
	title: 'XIRR: 6% is assumed, not worked out',
	lead: [{ text: 'Nothing on record says ' }, { text: 'when', strong: true }, { text: ' the money went in.' }],
	steps: [
		{ title: 'What went in', text: [{ fig: gbp('9000'), strong: true }, { text: ', given as one total.' }] },
		{
			title: 'How long each pound was in',
			text: [{ text: 'Not on record. This is what is missing.' }],
			missing: true
		}
	],
	rows: [],
	solve: [],
	offer: {
		label: 'Give MyPaisa the past payments',
		note: 'Opens the chat: a statement, screenshots, or the payments with their dates. Each comes back as a card to confirm.',
		ask: 'Give the past payments for Mutual funds · Akash'
	}
};
/** The board's return from payments, cut to three of them, one an estimate and one withdrawn. */
const fromPayments: XirrWorking = {
	title: 'XIRR: how 9.4% a year is worked out',
	lead: [
		{ text: 'Into an account paying ' },
		{ text: '9.4% a year', strong: true },
		{ fig: gbp('27060'), strong: true }
	],
	steps: [
		{
			title: 'What went in and came out',
			text: [{ fig: gbp('24000'), strong: true }, { text: ' in, over 42 payments.' }],
			estimate: [{ fig: gbp('500') }, { text: ' on Thu 4 Jun 2026 is an estimate.' }]
		},
		{
			title: 'The one rate that fits',
			text: [{ text: 'Every payment is grown from its own day.' }],
			tries: [
				{
					rate: '5%',
					fig: gbp('24851'),
					bar: '82.4%',
					note: { fig: { ...gbp('2209'), post: ' short' } },
					hidden: 'too low'
				},
				{ rate: '9.4%', fig: gbp('27060'), bar: '89.8%', note: { text: 'matches' }, hidden: 'matches', fits: true },
				{
					rate: '15%',
					fig: gbp('30150'),
					bar: '100.0%',
					note: { fig: { ...gbp('3090'), post: ' over' } },
					hidden: 'too high'
				}
			]
		}
	],
	payments: {
		label: 'Check it: all 3 payments',
		heads: ['Date', 'Paid', 'Time in', 'Worth today'],
		rows: [
			{ day: 'Mon 3 Jul 2023', way: 'in', span: '3 yr 6 mo', paid: gbp('3500'), worth: gbp('4777.27') },
			{
				day: 'Tue 17 Jun 2025',
				way: 'out',
				what: 'withdrawn',
				span: '1 yr 6 mo',
				paid: gbp('1500', '−'),
				worth: gbp('1717.76', '−')
			},
			{ day: 'Thu 4 Jun 2026', way: 'in', estimate: true, span: '7 mo', paid: gbp('500'), worth: gbp('525.10') }
		],
		total: { label: 'Together', paid: gbp('2500'), worth: gbp('3584.61') }
	},
	rows: [],
	solve: [],
	note: 'Worked out by MyPaisa’s engine, not by the AI. A year is 365.25 days.'
};
/** The board's formula and the first two of its examples (MA-467, Web v5 · XIRR formula 1a). */
const examples = [
	{
		name: 'First',
		way: 'in',
		label: 'Payment',
		paid: gbp('3500'),
		on: 'Mon 3 Jul 2023',
		years: '3.47',
		counted: '1,267 days ÷ 365.25',
		sign: '+',
		rate: '0.0936',
		growth: '1.364',
		worth: gbp('4774'),
		kept: '73.3%',
		change: gbp('1274'),
		up: true
	},
	{
		name: 'Withdrawn',
		way: 'out',
		label: 'Withdrawn',
		paid: gbp('1500'),
		on: 'Tue 17 Jun 2025',
		years: '1.511',
		counted: '552 days ÷ 365.25',
		sign: '+',
		rate: '0.0936',
		growth: '1.1448',
		worth: gbp('1717'),
		kept: '87.4%',
		change: gbp('217'),
		up: true,
		note: 'Money withdrawn grows the same way, then comes off the total.'
	}
] as const satisfies readonly WorkingExample[];
const worked: XirrWorking = {
	...fromPayments,
	steps: [
		{
			title: 'The formula',
			text: [{ text: 'Each payment grows by the rate for every year it was in.' }],
			formula: { worth: 'Worth today' }
		},
		{ title: 'Worked out on one payment', text: [], examples: [...examples] }
	]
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
	});

	it('MA-217 AC4: the default with an admin’s offer, which asks the chat and opens no form', () => {
		const m = draw({ kind: 'working', working: byDefault });
		expect(m).not.toMatch(/<form\b|role="table"/);
		expect(m).toMatch(new RegExp(`<button[^>]*title="Opens the chat"[^>]*data-testid="${TestIDs.xirrOffer}"`));
		const t = seen(m);
		expect(t).toContain('Nothing on record says when the money went in.');
		expect(t).toContain('What went in £9,000, given as one total.');
		// the one part that is not on record is the one marked
		expect(m.match(/<li class="[^"]*\bno\b[^"]*">/g)).toHaveLength(1);
		expect(t).toContain('Give MyPaisa the past payments Opens the chat: a statement');
		expect(t).not.toContain(LOCK);
	});

	it('MA-217 AC4: a member who is not an admin gets the lock line and no offer', () => {
		const { offer: _offer, ...rest } = byDefault;
		const m = draw({ kind: 'working', working: { ...rest, lock: LOCK } });
		expect(seen(m)).toContain(LOCK);
		expect(m).not.toContain(TestIDs.xirrOffer);
	});
});

describe('MA-462: a return from payments, in steps and then payment by payment', () => {
	it('MA-462 AC2: what it means, the steps, the rates tried and every payment, to the penny, down to the balance', () => {
		const m = draw({ kind: 'working', working: fromPayments });
		const t = seen(m);
		expect(t).toContain('What went in and came out £24,000 in, over 42 payments.');
		expect(t).toMatch(/5% ?£24,851 ?£2,209 short ?9\.4% ?£27,060 ?matches ?15% ?£30,150 ?£3,090 over/);
		expect(m).toMatch(/width: ?82\.4%/);
		expect(m).toMatch(/<b><span class="nowrap">£24,000<\/span><\/b>/);
		expect(t).toMatch(/Check it: all 3 payments Date ?Paid ?Time in ?Worth today ?Mon 3 Jul 2023/);
		expect(t).toMatch(/£3,500\.00 ?3 yr 6 mo ?£4,777\.27/);
		expect(t).toMatch(/withdrawn in for 1 yr 6 mo ?−£1,500\.00 ?1 yr 6 mo ?−£1,717\.76/);
		expect(t).toMatch(/Together ?£2,500\.00 ?£3,584\.61/);
		expect(m).toContain(`data-testid="${TestIDs.xirrPayments}"`);
		// closed until asked for
		expect(m).not.toMatch(/<details[^>]*\bopen\b/);
	});

	it('MA-467 AC2, AC3: the formula, then one payment put through it, the reader’s choice of which', () => {
		const m = draw({ kind: 'working', working: worked });
		const t = seen(m);
		expect(t).toMatch(/Worth today ?= ?payment ?× ?\(1 \+ ?rate\) ?years in/);
		expect(m).toMatch(/role="group" aria-label="Which payment"/);
		expect(m.match(/aria-pressed="true"/g)).toHaveLength(1);
		expect(t).toMatch(/First ?Withdrawn/);
		expect(t).toMatch(/Payment ?£3,500(\.00)? ?on Mon 3 Jul 2023/);
		expect(t).toMatch(/Years in ?3\.47 ?1,267 days ÷ 365\.25/);
		expect(t).toMatch(/Growth ?× 1\.364 ?\(1 \+ ?0\.0936\) ?3\.47/);
		expect(t).toMatch(/Worth today ?£4,774(\.00)? ?£3,500(\.00)? × 1\.364/);
		// every part of the example wears the payment's colour, through the class that paints it
		expect(m.match(/class="way way-in/g)).toHaveLength(4);
		expect(m).not.toMatch(/class="way-/);
		expect(t).toMatch(/▲ ?£1,274(\.00)? of growth/);
		expect(m).toMatch(/<i class="way way-in[^"]*" style="width: ?73\.3%/);
	});

	it('MA-467 AC5: amounts hidden take the pounds and the bar, and leave the rate, the days and the years', () => {
		const m = draw({ kind: 'working', working: worked }, true);
		const t = seen(m);
		expect(t).not.toMatch(/£\s?\d/);
		expect(m).not.toContain('ex-bar');
		expect(t).toContain('1,267 days ÷ 365.25');
		expect(t).toContain('0.0936');
		expect(t).toContain('× 1.364');
	});

	it('MA-467 AC6: one payment has nothing to choose between, and at a loss the rate is red and taken off', () => {
		const [first] = examples;
		const lost = { ...first, sign: '−' as const, rate: '0.0498', change: gbp('57'), up: false };
		const m = draw({
			kind: 'working',
			working: {
				...worked,
				steps: [
					{ title: 'The formula', text: [], formula: { worth: 'Worth then', down: true } },
					{ title: 'Worked out on one payment', text: [], examples: [lost] }
				]
			}
		});
		expect(m).not.toContain('aria-label="Which payment"');
		expect(m).toMatch(/<b class="mp-dq[^"]*">rate<\/b>/);
		expect(m).toMatch(/1 −\s*<b class="mp-dq[^"]*">0\.0498<\/b>/);
		expect(seen(m)).toMatch(/▼ ?£57(\.00)? lost/);
		expect(seen(m)).toMatch(/Worth then ?£4,774/);
	});

	it('MA-462 AC4: an estimated payment is named in the first step and marked on its own line, no other', () => {
		const m = draw({ kind: 'working', working: fromPayments });
		expect(seen(m)).toContain('Estimate£500 on Thu 4 Jun 2026 is an estimate.');
		expect(m.match(/xest/g)).toHaveLength(1);
		expect(seen(m)).toContain('Thu 4 Jun 2026 Estimate in for 7 mo');
	});

	it('MA-462 AC7: amounts hidden leave the rates, the days and the times, and say which way a rate misses', () => {
		const t = seen(draw({ kind: 'working', working: fromPayments }, true));
		expect(t).not.toMatch(/£\s?\d/);
		expect(t).not.toMatch(/short|over £/);
		expect(t).toContain('too low');
		expect(t).toContain('too high');
		expect(t).toContain('9.4% a year');
		expect(t).toContain('Mon 3 Jul 2023');
		expect(t).toContain('3 yr 6 mo');
	});

	it('MA-462 AC1: beside its figure the button is an info icon that says which XIRR it explains', () => {
		const measured: XirrChip = { method: 'xirr', text: 'From pay-ins', tone: 'neutral', working: fromPayments };
		const button = (beside: string) => /<button[^>]*>/.exec(draw({ kind: 'chip', chip: measured, beside }))?.[0] ?? '';
		expect(button('9.4%')).toContain('aria-label="How this XIRR of 9.4% is worked out"');
		expect(button('9.4%')).toMatch(/class="xi"/);
		expect(button('9.4%')).toContain('aria-expanded="false"');
		expect(button('9.4%')).toContain(`data-testid="${TestIDs.xirrChip}"`);
		expect(button('Not worked out')).toContain('aria-label="Why this XIRR is not worked out"');
		expect(seen(draw({ kind: 'chip', chip: measured, beside: '9.4%' }))).toBe('');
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

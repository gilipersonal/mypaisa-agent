/** MA-450: an MIS deposit's sheet (board Web v4 · An MIS deposit), from household-v5's three MIS (made up, Mani's
 * alone, paying in paise) and from copies of the figure set with one thing changed: a joint MIS of the board's own round
 * figures, a record with no monthly payout, a day before or after a payout, a deposit past maturity. Every figure is
 * worked out from the record: the payout days, the counts on the household's day, and each total a count times the
 * payout, exactly, with its paise. The AC numbers follow the story's brief: 1 the head, 2 The payout, 3 Payouts, 4 At
 * maturity, 5 Owners, 6 Events, 7 the figures worked out from the record. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PayoutStrip from '#lib/components/records/PayoutStrip.svelte';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildAssetSheet, payoutDays, timeTo } from './asset-sheet.ts';
import { StubHousehold } from './household.ts';
import { figuresWith, nonAdmins } from './oracle.ts';

type Raw = Parameters<Parameters<typeof figuresWith>[0]>[0];
type RawAsset = Raw['assets'][number];

const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K) => {
	const found = s.sections.find((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind);
	if (!found) throw new Error(`no ${kind} section`);
	return found;
};
const owners = (s: RecordSheet) => {
	const found = s.sections.find((x) => x.kind === 'stats' && x.title === 'Owners');
	if (found?.kind !== 'stats') throw new Error('no Owners');
	return found;
};

/** household-v5 with `mis_1` changed (a key set to undefined is removed), and the household's day moved. */
function withMis(change: Partial<Record<keyof RawAsset, unknown>>, today?: string): StubHousehold {
	const set = figuresWith((raw) => {
		raw.assets = raw.assets.map((a) => {
			if (a.id !== 'mis_1') return a;
			const kept = Object.entries({ ...a, ...change }).filter(([, v]) => v !== undefined);
			return { ...(Object.fromEntries(kept) as Partial<RawAsset>), id: a.id } as RawAsset;
		});
		if (today) raw.clock.today = today;
	});
	return new StubHousehold({ figures: set });
}

/** The board's own MIS, round and made up: ₹3,00,000 at 7.4% from Wed 2 Apr 2025, Akash and Mani half each. */
const BOARD = {
	owners: [['akash', 50] as const, ['mani', 50] as const],
	principal: 300000,
	value: 300000,
	rate: 0.074
};
const board = (payout: number | undefined = 1850) => withMis({ ...BOARD, monthly_payout: payout });

describe('MA-450: an MIS pays out monthly on its opening day', () => {
	it('MA-450 AC3: sixty payouts, from a month after opening to the day it matures', () => {
		const days = payoutDays('2025-04-02', '2030-04-02');
		expect(days).toHaveLength(60);
		expect([days[0], days[19], days[20], days.at(-1)]).toEqual([
			'2025-05-02',
			'2026-12-02',
			'2027-01-02',
			'2030-04-02'
		]);
	});

	it('MA-450 AC3: a payout day past a month’s end is held to its last day, 28 Feb, 29 Feb in a leap year, 30 Apr', () => {
		const days = payoutDays('2027-01-31', '2028-07-31');
		expect(days.slice(0, 4)).toEqual(['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
		expect(days).toContain('2028-02-29');
		expect(days.at(-1)).toBe('2028-07-31');
		expect(days).toHaveLength(18);
		expect(payoutDays('2024-01-30', '2024-04-30')).toEqual(['2024-02-29', '2024-03-30', '2024-04-30']);
	});

	it('MA-450 AC3: none before a month has passed, and none past maturity', () => {
		expect(payoutDays('2026-12-02', '2026-12-30')).toEqual([]);
		expect(payoutDays('2026-01-31', '2026-02-27')).toEqual([]);
	});
});

describe('MA-450: household-v5’s MIS, in paise', () => {
	const h = new StubHousehold({ me: 'akash' });

	it('MA-450 AC1: the principal is the value, with Monthly income and Matures chips and no Locked chip', () => {
		const s = buildAssetSheet(h, 'mis_1', 'GBP');
		expect([s.value.amount, s.alt?.amount, s.valueNote]).toEqual(['825000', '7488', 'the principal']);
		expect(s.chips.map((c) => [c.icon, c.text])).toEqual([
			['banknote', 'Monthly income'],
			['calendar', 'Matures April 2030']
		]);
		expect(s.sub).toBe('Monthly income · matures April 2030');
		expect(s.line).toBe(
			'Put in on Wed 2 Apr 2025 for five years. The principal stays at ₹8,25,000: the interest is paid out each month, never added to it.'
		);
		expect(s.sections.map((x) => x.kind)).toEqual([
			'payout',
			'payouts',
			'maturity',
			'stats',
			'events',
			'details',
			'files'
		]);
		expect(s.sections.some((x) => x.kind === 'single')).toBe(false); // the MIS's Files is MA-148's, its last section
	});

	it('MA-450 AC2: the payout keeps its paise, beside the rate a year, joined in one sentence', () => {
		const p = section(buildAssetSheet(h, 'mis_1', 'GBP'), 'payout');
		expect(p.aside).toBe('on the 2nd of each month');
		expect(p.stats.map((x) => [x.label, x.fig?.amount ?? x.text, x.note])).toEqual([
			['Paid out', '5018.75', 'a month'],
			['Rate', '7.3%', 'a year']
		]);
		expect(p.text).toBe(
			'7.3% a year on ₹8,25,000 is ₹60,225 a year, paid monthly: ₹5,018.75 on the 2nd of each month.'
		);
		expect(p.foot).toBe('£46 a month at today’s rate, £1 = ₹110.18');
		// In its own money there is nothing to convert.
		expect(section(buildAssetSheet(h, 'mis_1', 'INR'), 'payout').foot).toBeUndefined();
		expect(section(buildAssetSheet(h, 'mis_2', 'GBP'), 'payout').stats[1]?.text).toBe('6.75%');
	});

	it('MA-450 AC3: 20 of 60 paid on the household’s day, each total a count times the payout', () => {
		const p = section(buildAssetSheet(h, 'mis_1', 'GBP'), 'payouts');
		expect([p.paid, p.soFar, p.toCome, p.ahead]).toEqual([
			'20 of 60 paid',
			{ amount: '100375', currency: 'INR', post: ' so far' },
			'40 to come',
			{ amount: '200750', currency: 'INR', post: ' more' }
		]);
		expect([p.steps, p.done, p.aside]).toEqual([60, 20, '60 in all, one a month for five years']);
		expect(p.years).toEqual([
			{ label: '2025', span: 8 },
			{ label: '2026', span: 12 },
			{ label: '2027', span: 12 },
			{ label: '2028', span: 12 },
			{ label: '2029', span: 12 },
			{ label: '2030', span: 4 }
		]);
		expect(p.aria).toBe('20 of 60 monthly payouts paid, from May 2025; 40 to come, to April 2030');
		expect(p.stats.map((x) => [x.label, x.text, x.note])).toEqual([
			['Opened', 'Wed 2 Apr 2025', 'the payouts fall on the 2nd'],
			['Last payout', 'Wed 2 Dec 2026', '₹5,018.75, the 20th'],
			['Next payout', 'Sat 2 Jan 2027', '₹5,018.75, the 21st of 60']
		]);
	});

	it('MA-450 AC4: the principal comes back at maturity, with every payout counted in all', () => {
		const m = section(buildAssetSheet(h, 'mis_3', 'GBP'), 'maturity');
		expect(m).toEqual({
			kind: 'maturity',
			title: 'At maturity',
			aside: 'in 3 years and 4 months',
			head: '₹5,56,000 comes back on Tue 2 Apr 2030',
			text: 'with the last of the 60 payouts. Over the five years the deposit pays ₹1,87,650 in all: 60 payouts of ₹3,127.50.'
		});
	});

	it('MA-450 AC5: a record of one owner says so, and that the whole payout is theirs', () => {
		const o = owners(buildAssetSheet(h, 'mis_1', 'GBP'));
		expect([o.aside, o.cols]).toEqual(['one owner', 2]);
		expect(o.stats.map((x) => [x.label, x.fig?.amount ?? x.text, x.fig?.post, x.note])).toEqual([
			['Whose', 'Mani’s', undefined, 'all of it'],
			['Mani’s payout', '5018.75', ' a month', 'all of it']
		]);
	});

	it('MA-450 AC6: Events names the last three payouts, the first and the opening, and how many there are', () => {
		const e = section(buildAssetSheet(h, 'mis_1', 'GBP'), 'events');
		expect(e.rows.map((r) => [r.id, r.icon, r.title, r.note, r.fig?.pre, r.fig?.amount])).toEqual([
			['2026-12-02', 'banknote', 'Payout · Wed 2 Dec 2026', 'paid out', '+', '5018.75'],
			['2026-11-02', 'banknote', 'Payout · Mon 2 Nov 2026', 'paid out', '+', '5018.75'],
			['2026-10-02', 'banknote', 'Payout · Fri 2 Oct 2026', 'paid out', '+', '5018.75'],
			['first', 'calendar-check', 'First payout · Fri 2 May 2025', '20 so far, ₹5,018.75 each', '+', '5018.75'],
			['opened', 'flag', 'Opened · Wed 2 Apr 2025', 'for 5 years at 7.3%', undefined, '825000']
		]);
		expect([e.aside, e.history?.open, e.foot]).toEqual([
			'21 events',
			'Show all 20 payouts',
			'Next payout: Sat 2 Jan 2027.'
		]);
	});

	it('MA-450 AC7: an admin corrects the principal, the rate and the opening day in place; a member sees no pencil', () => {
		const s = buildAssetSheet(h, 'mis_1', 'GBP');
		expect(s.valueEdit).toMatchObject({ field: 'principal', kind: 'amount', current: '825000', lead: '₹' });
		expect(section(s, 'payout').stats[1]?.edit).toMatchObject({ field: 'rate', kind: 'rate', current: '7.3' });
		expect(section(s, 'payouts').stats[0]?.edit).toMatchObject({
			field: 'opened',
			kind: 'date',
			current: '2025-04-02'
		});
		const member = buildAssetSheet(new StubHousehold({ me: nonAdmins()[0]?.id ?? '' }), 'mis_1', 'GBP');
		expect(member.valueEdit).toBeUndefined();
		const stats = member.sections.flatMap((x) => ('stats' in x ? x.stats : []));
		expect(stats.filter((x) => x.edit)).toEqual([]);
		expect(member.lock).toBeDefined();
	});
});

describe('MA-450: the board’s own MIS, held half each', () => {
	it('MA-450 AC2 AC3 AC4: the board’s figures, worked out from the record', () => {
		const s = buildAssetSheet(board(), 'mis_1', 'GBP');
		const p = section(s, 'payout');
		expect(p.text).toBe('7.4% a year on ₹3,00,000 is ₹22,200 a year, paid monthly: ₹1,850 on the 2nd of each month.');
		expect(p.foot).toBe('£17 a month at today’s rate, £1 = ₹110.18');
		const q = section(s, 'payouts');
		expect([q.paid, q.soFar.amount, q.toCome, q.ahead.amount]).toEqual([
			'20 of 60 paid',
			'37000',
			'40 to come',
			'74000'
		]);
		expect(section(s, 'maturity').text).toBe(
			'with the last of the 60 payouts. Over the five years the deposit pays ₹1,11,000 in all: 60 payouts of ₹1,850.'
		);
		expect(s.over).toBe('Monthly income scheme · India · Akash and Mani, half each');
	});

	it('MA-450 AC5: each half of the principal and of the payout', () => {
		const o = owners(buildAssetSheet(board(), 'mis_1', 'GBP'));
		expect([o.aside, o.cols]).toEqual(['half each', 3]);
		expect(o.stats.map((x) => [x.label, x.fig?.amount ?? x.text, x.note])).toEqual([
			['Whose', 'Akash and Mani', 'a joint deposit'],
			['Each half', '150000', 'of the principal: Akash’s and Mani’s'],
			['Each half of the payout', '925', 'counted in each one’s own view']
		]);
	});

	it('MA-450 AC5: unequal owners each see their own payout by their share, paise kept', () => {
		const h = withMis({ owners: [['akash', 60] as const, ['mani', 40] as const] });
		const o = owners(buildAssetSheet(h, 'mis_1', 'GBP'));
		expect(o.aside).toBe('shared');
		expect(o.stats.map((x) => [x.label, x.fig?.amount ?? x.text])).toEqual([
			['Whose', 'Akash and Mani'],
			['Akash’s payout', '3011.25'],
			['Mani’s payout', '2007.50']
		]);
	});
});

describe('MA-450: every figure is worked out from the record', () => {
	it('MA-450 AC7: with no monthly payout on record, the principal at its rate over twelve, each total exact', () => {
		// ₹1,00,000 at 7.4% is ₹7,400 a year, ₹616.666… a month: ₹616.67 shown, and 20 payouts ₹12,333.33, never
		// 20 × ₹616.67 (₹12,333.40).
		const s = buildAssetSheet(
			withMis({ principal: 100000, value: 100000, rate: 0.074, monthly_payout: undefined }),
			'mis_1',
			'INR'
		);
		expect(section(s, 'payout').stats[0]?.fig?.amount).toBe('616.67');
		const p = section(s, 'payouts');
		expect([p.soFar.amount, p.ahead.amount]).toEqual(['12333.33', '24666.67']);
		expect(section(s, 'maturity').text).toBe(
			'with the last of the 60 payouts. Over the five years the deposit pays ₹37,000 in all: 60 payouts of ₹616.67.'
		);
	});

	it('MA-450 AC3: a payout counts as paid on its own day, the household’s, not the day before', () => {
		const before = section(buildAssetSheet(withMis({}, '2026-12-01'), 'mis_1', 'INR'), 'payouts');
		const on = section(buildAssetSheet(withMis({}, '2026-12-02'), 'mis_1', 'INR'), 'payouts');
		expect([before.paid, before.done, before.soFar.amount]).toEqual(['19 of 60 paid', 19, '95356.25']);
		expect([on.paid, on.done, on.soFar.amount]).toEqual(['20 of 60 paid', 20, '100375']);
		expect(before.stats[1]?.text).toBe('Mon 2 Nov 2026');
		expect(before.stats[2]?.note).toBe('₹5,018.75, the 20th of 60');
	});

	it('MA-450 AC3 AC6: before the first payout, nothing is paid and Events holds only the opening', () => {
		const s = buildAssetSheet(withMis({}, '2025-04-20'), 'mis_1', 'INR');
		const p = section(s, 'payouts');
		expect([p.paid, p.soFar.amount, p.stats[1]?.text, p.stats[1]?.note]).toEqual([
			'0 of 60 paid',
			'0',
			'None yet',
			'the first on Fri 2 May 2025'
		]);
		const e = section(s, 'events');
		expect(e.rows.map((r) => r.id)).toEqual(['opened']);
		expect([e.aside, e.history, e.foot]).toEqual(['1 event', undefined, 'Next payout: Fri 2 May 2025.']);
	});

	it('MA-450 AC6: with three paid, the first is among them and is not listed twice', () => {
		const e = section(buildAssetSheet(withMis({}, '2025-07-02'), 'mis_1', 'INR'), 'events');
		expect(e.rows.map((r) => r.id)).toEqual(['2025-07-02', '2025-06-02', '2025-05-02', 'opened']);
		expect(e.history?.open).toBe('Show all 3 payouts');
	});

	it('MA-450 AC1 AC4: past maturity every payout is paid and the principal came back', () => {
		const s = buildAssetSheet(withMis({}, '2030-05-01'), 'mis_1', 'INR');
		expect(s.chips.map((c) => c.text)).toEqual(['Monthly income', 'Matured April 2030']);
		const p = section(s, 'payouts');
		expect([p.paid, p.toCome, p.ahead.amount, p.stats[2]?.text, p.stats[2]?.note]).toEqual([
			'60 of 60 paid',
			'0 to come',
			'0',
			'None',
			'all 60 paid'
		]);
		const m = section(s, 'maturity');
		expect([m.aside, m.head]).toEqual(['matured', '₹8,25,000 came back on Tue 2 Apr 2030']);
		expect(section(s, 'events').foot).toBeUndefined();
	});

	it('MA-450 AC4: how long until maturity, in whole months', () => {
		expect(timeTo('2026-12-02', '2030-04-02')).toBe('in 3 years and 4 months');
		expect(timeTo('2026-12-20', '2030-04-02')).toBe('in 3 years and 3 months');
		expect(timeTo('2026-12-02', '2027-12-02')).toBe('in 1 year');
		expect(timeTo('2026-12-02', '2027-02-01')).toBe('in 1 month');
		expect(timeTo('2026-12-02', '2026-12-30')).toBe('within the month');
		expect(timeTo('2026-12-02', '2026-12-02')).toBe('today');
		expect(timeTo('2026-12-02', '2026-12-01')).toBe('matured');
	});

	it('MA-450 AC1: a term that is not whole years is said in months', () => {
		const s = buildAssetSheet(withMis({ matures: '2026-10-02' }), 'mis_1', 'INR');
		expect(s.line?.startsWith('Put in on Wed 2 Apr 2025 for 18 months.')).toBe(true);
		expect(section(s, 'events').rows.at(-1)?.note).toBe('for 18 months at 7.3%');
	});

	it('MA-450 AC2: in dollars the rupee’s rate and the dollar’s are both named', () => {
		expect(section(buildAssetSheet(board(), 'mis_1', 'USD'), 'payout').foot).toBe(
			'$21 a month at today’s rate, £1 = ₹110.18, £1 = $1.2485'
		);
	});
});

describe('MA-450: the strip of payouts', () => {
	it('MA-450 AC3: one step a payout, the paid ones marked, the years under them and the counts for a screen reader', () => {
		const html = render(PayoutStrip, {
			props: {
				steps: 60,
				done: 20,
				years: [
					{ label: '2025', span: 8 },
					{ label: '2026', span: 12 },
					{ label: '2030', span: 40 }
				],
				aria: '20 of 60 monthly payouts paid'
			}
		}).body;
		expect(html.match(/<i\b/g)).toHaveLength(60);
		expect(html.match(/<i class="p"/g)).toHaveLength(20);
		expect(html).toContain('role="img" aria-label="20 of 60 monthly payouts paid"');
		expect(html).toContain('grid-column: 1 / span 8');
		expect(html).toContain('grid-column: 9 / span 12');
		expect(html).toContain('grid-column: 21 / span 40');
		expect(html).toMatch(/Paid<\/span>[\s\S]*To come/);
		expect(html).not.toContain('class="end"');
	});

	it('MA-473 AC3: a last year of a few steps has its label before its tick, so it never crosses to the other side', () => {
		const years = [
			{ label: '2029', span: 59 },
			{ label: '2030', span: 1 }
		];
		const html = render(PayoutStrip, { props: { steps: 60, done: 20, years, aria: 'x' } }).body;
		expect(html.match(/class="end"/g)).toHaveLength(1);
		expect(html).toMatch(/class="end"[^>]*>2030</);
	});
});

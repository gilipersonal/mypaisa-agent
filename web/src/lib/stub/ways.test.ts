import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { StubHousehold } from './household.ts';
import extract from './future-plans.json';
import {
	CASH_WAYS,
	FLOOR_WAYS,
	GAPS,
	MORE_WAYS,
	NOVEMBER,
	WEDDING_PLAN,
	applyWay,
	cashRun,
	eveningOf,
	floorRun,
	isShort,
	novemberPot,
	seedEvening,
	undoWay,
	wayOf,
	weddingCash,
	weddingPlan
} from './ways.ts';

interface SetOption {
	id: string;
	title: string;
	changes: string[];
	why: string;
	effect?: { middle_path: Record<string, number> };
	middle_path?: Record<string, number>;
}
const source = JSON.parse(
	readFileSync(fileURLToPath(new URL('../../../../docs/design/figures/future-plans-v4.json', import.meta.url)), 'utf8')
) as {
	rearrange: { options: SetOption[]; more: { title: string; note: string }[]; gap_total: number };
	evening2: { wedding: { options: SetOption[]; applied: { audit: string }; undone: { audit: string } } };
	forecast: { R2: { months_2026: { surplus: number; to_pot: number }[] } };
};

/** Every amount written in some words: "£2,636", "₹10,000", "£500". */
const amounts = (t: string) => new Set([...t.matchAll(/[£₹]([\d,]+)/g)].map((m) => (m[1] ?? '').replace(/,/g, '')));
const curly = (t: string) => t.replace(/'/g, '’');
const AT = new Date('2026-10-26T20:46:00');

function feesSaved(h = new StubHousehold()): StubHousehold {
	h.addPlan({
		id: 'schooling',
		effect: 'new_flow',
		what: 'School fees',
		type: 'spend',
		ccy: 'GBP',
		amount: '4000',
		start: '2029-01',
		end: '2041-07',
		growth: '4.5',
		paidFrom: 'The monthly budget',
		words: "£4,000 a month from Jan 2029 for my kid's schooling",
		by: 'arun',
		at: new Date('2026-10-26T20:43:00'),
		asSet: true
	});
	return h;
}

describe('MA-263 AC1: the ways are the figure set’s', () => {
	it('keeps the parts it reads equal to the set', () => {
		expect(extract.rearrange).toEqual(
			(
				JSON.parse(
					readFileSync(
						fileURLToPath(new URL('../../../../docs/design/figures/future-plans-v4.json', import.meta.url)),
						'utf8'
					)
				) as { rearrange: unknown }
			).rearrange
		);
		expect(NOVEMBER).toEqual(source.forecast.R2.months_2026[0]);
	});

	it('ranks the floor’s three ways as the set does, every amount in the board’s words the set’s', () => {
		expect(FLOOR_WAYS.map((w) => [w.rank, w.title, w.mp2046])).toEqual(
			source.rearrange.options.map((o, i) => [i + 1, curly(o.title), o.effect?.middle_path['2046']])
		);
		for (const [i, w] of FLOOR_WAYS.entries()) {
			const set = source.rearrange.options[i];
			const setWords = [...(set?.changes ?? []), set?.why ?? ''].join(' ');
			for (const a of amounts([...w.changes, w.why].join(' '))) expect(amounts(setWords)).toContain(a);
		}
		expect(FLOOR_WAYS[0]?.changes[0]).toBe(
			'£690 a month into a School fees pot, Nov 2026 to Dec 2028 (£17,940), this month included: November’s planned surplus £2,636 → £1,946'
		);
		expect(FLOOR_WAYS.map((w) => w.touchesThisMonth)).toEqual([true, false, false]);
	});

	it('gives the two more ways the set’s titles, and its notes with the board’s words after them', () => {
		expect(MORE_WAYS.map((m) => m.title)).toEqual(source.rearrange.more.map((m) => curly(m.title)));
		for (const [i, m] of MORE_WAYS.entries()) {
			expect(m.note.startsWith(curly(source.rearrange.more[i]?.note ?? '').replace(/\.$/, ''))).toBe(true);
		}
		expect(MORE_WAYS.map((m) => m.confirm)).toEqual([true, false]);
	});

	it('gives the wedding’s three ways word for word, and the cash it charts', () => {
		expect(CASH_WAYS.map((w) => [w.title, w.changes, w.why, w.mp2046])).toEqual(
			source.evening2.wedding.options.map((o) => [
				curly(o.title),
				o.changes.map(curly),
				curly(o.why),
				o.middle_path?.['2046']
			])
		);
		expect(GAPS.cash).toEqual({ month: 'Jun 2027', short: 19871, back: 'Mar 2028', last: 'Feb 2028' });
		expect(GAPS.floor).toMatchObject({ total: source.rearrange.gap_total, first: 'Jan 2029', last: 'Feb 2035' });
		const cash = weddingCash();
		expect(cash.map((m) => m.month)).toEqual([
			'Jan 2027',
			'Feb 2027',
			'Mar 2027',
			'Apr 2027',
			'May 2027',
			'Jun 2027',
			'Jul 2027',
			'Aug 2027',
			'Sep 2027',
			'Oct 2027',
			'Nov 2027',
			'Dec 2027',
			'Jan 2028',
			'Feb 2028'
		]);
		// the board's own series (CASH in Web v4 · Plans in the chat 2a states)
		expect(cash.map((m) => m.cash)).toEqual([
			21948, 23878, 8444, 10665, 12894, -19871, -17667, -15462, -13256, -11050, -8842, -6633, -4499, -2363
		]);
	});
});

describe('MA-263 AC2: a way applied on an admin’s Confirm', () => {
	it('is open only while the fees stand as the set has them, and closes once a way is applied', () => {
		const h = new StubHousehold();
		expect(floorRun(h)).toBe(false);
		feesSaved(h);
		expect(isShort(h, 'floor')).toBe(true);
		expect(isShort(h, 'cash')).toBe(false);
		const pot = applyWay(h, 'pot', AT);
		expect(pot.audit).toEqual([
			'Audit · Plan item added · School fees pot, £690 a month from Nov 2026 to Dec 2028, drawn from Jan 2029 · Arun · Mon 26 Oct 20:46 · in the chat',
			'Audit · November’s budget changed · School fees pot £690 added; planned surplus £2,636 → £1,946 · Arun · Mon 26 Oct 20:46 · in the chat'
		]);
		expect(isShort(h, 'floor')).toBe(false);
		expect(novemberPot(h)).toMatchObject({ amount: 690, paused: false });
		expect(() => applyWay(h, 'pot', AT)).toThrow(/nothing to cover/);
		expect(() => applyWay(h, 'nope', AT)).toThrow('No such way.');
	});

	it('writes the set’s rows for the wedding’s way 1, and a generic row for the others', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		expect(cashRun(h)).toBe(true);
		const isa = applyWay(h, 'wedding-isa', new Date('2026-10-26T21:17:00'));
		expect(isa.audit).toEqual([
			`Audit · ${curly(source.evening2.wedding.applied.audit)
				.replace(' · Thu 5 Nov ', ' · Mon 26 Oct ')
				.replace(/ · Undo$/, '')}`
		]);
		undoWay(h, 'wedding-isa', new Date('2026-10-26T21:18:00'));
		const pause = applyWay(h, 'wedding-pot', new Date('2026-10-26T21:19:00'));
		expect(pause.audit[1]).toMatch(/School fees pot paused to Jun 2027; planned surplus £1,946 → £2,636/);
		expect(novemberPot(h)).toMatchObject({ amount: 0, paused: true });
		undoWay(h, 'wedding-pot', new Date('2026-10-26T21:20:00'));
		expect(applyWay(h, 'wedding-move', AT).audit).toEqual([
			'Audit · Plan item added · Move the home extension to Mar 2028 · Arun · Mon 26 Oct 20:46 · in the chat'
		]);
	});

	it('is refused to a member who is not an admin', () => {
		const h = feesSaved(new StubHousehold({ me: 'asha' }));
		expect(() => applyWay(h, 'pot', AT)).toThrow('Only an admin applies a way.');
		expect(h.rearrangements).toHaveLength(0);
	});
});

describe('MA-263 AC3: Undo', () => {
	it('keeps the way in the history with its own audit row, and opens the gap again', () => {
		const h = feesSaved();
		applyWay(h, 'pot', AT);
		const undone = undoWay(h, 'pot', new Date('2026-10-26T20:50:00'), 'in place');
		expect(undone.undone?.audit).toBe(
			'Audit · Undone · School fees pot, £690 a month from Nov 2026; November’s planned surplus back to £2,636 · Arun · Mon 26 Oct 20:50 · in place'
		);
		expect(h.rearrangements).toHaveLength(1);
		expect(isShort(h, 'floor')).toBe(true);
		expect(novemberPot(h)).toEqual({ amount: 0, paused: false });
		expect(() => undoWay(h, 'pot', AT)).toThrow('Nothing standing to undo.');
		expect(() => undoWay(h, 'nope', AT)).toThrow('No such way.');
	});

	it('writes the set’s own row for the wedding’s way 1 in the chat', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		applyWay(h, 'wedding-isa', AT);
		expect(undoWay(h, 'wedding-isa', new Date('2026-10-26T21:18:00')).undone?.audit).toBe(
			`Audit · ${curly(source.evening2.wedding.undone.audit).replace(' · Thu 5 Nov ', ' · Mon 26 Oct ')}`
		);
		applyWay(h, 'wedding-isa', AT);
		expect(undoWay(h, 'wedding-isa', AT, 'in place').undone?.audit).toMatch(/^Audit · Undone · Take it from Balanced/);
	});

	it('is refused to a member who is not an admin', () => {
		const h = new StubHousehold({ me: 'asha' });
		seedEvening(h, 'pot');
		expect(() => undoWay(h, 'pot', AT)).toThrow('Only an admin undoes a way.');
	});
});

describe('the evening for review links', () => {
	it('reads ?evening=pot and ?evening=wedding, nothing else', () => {
		expect(eveningOf('?evening=pot')).toBe('pot');
		expect(eveningOf('?as=asha&evening=wedding')).toBe('wedding');
		expect(eveningOf('?evening=later')).toBeUndefined();
		expect(eveningOf('')).toBeUndefined();
	});

	it('seeds the fees and the pot, then the evening’s other plans and the wedding', () => {
		const pot = new StubHousehold();
		seedEvening(pot, 'pot');
		expect(pot.plans.map((p) => p.id)).toEqual(['schooling']);
		expect(pot.standingWay('floor')?.audit[0]).toMatch(/· Arun · Mon 26 Oct 20:46 · in the chat$/);
		const wedding = new StubHousehold({ me: 'asha' });
		seedEvening(wedding, 'wedding');
		expect(wedding.plans.map((p) => p.id)).toEqual(['schooling', 'salary_step', 'hdfc_close', 'wedding']);
		expect(isShort(wedding, 'cash')).toBe(true);
		expect(wayOf('wedding-isa')?.gap).toBe('cash');
	});

	it('names the wedding from its own fields, a one-off', () => {
		const plan = weddingPlan('arun', AT, true);
		expect(plan).toMatchObject({
			what: 'Sister’s wedding',
			amount: '20000',
			start: '2027-03',
			once: { category: 'Family' }
		});
		expect(WEDDING_PLAN.words).toBe('£20,000 for my sister’s wedding in Mar 2027');
	});

	it('closes the cash gap when the wedding is not as the set has it, or the pot is undone', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		h.addPlan(weddingPlan('arun', AT, false, '25000'));
		expect(cashRun(h)).toBe(false);
		h.addPlan(weddingPlan('arun', AT, true));
		undoWay(h, 'pot', AT);
		expect(cashRun(h)).toBe(false);
	});
});

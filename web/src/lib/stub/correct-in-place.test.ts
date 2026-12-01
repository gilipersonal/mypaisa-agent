import { describe, expect, it } from 'vitest';
import type { DueItem, Overview, RecordRow } from '#lib/wealth/overview.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { buildBudget } from './budget-page.ts';
import { correctBudget } from './budget-plan.ts';
import { buildDebtSheet } from './debts.ts';
import { StubHousehold } from './household.ts';
import { buildOverview } from './overview.ts';
import { buildProjection, correctProjection } from './projection.ts';
import { correctRecord } from './record-correct.ts';
import { lockLine } from './record-parts.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const at = new Date(2026, 9, 26, 9, 52);

function boards(me?: string): StubHousehold {
	const h = new StubHousehold(me ? { me } : {});
	h.add(monzoSavings('5000', 'arun'), new Date(2026, 9, 26, 9, 41), 'confirmed in the chat');
	return h;
}

const parts = (o: Overview) => o.rows.flatMap((r) => r.columns.flat()).flatMap((c) => c.parts);
const due = (o: Overview): DueItem[] => parts(o).flatMap((p) => (p.kind === 'due' ? p.items : []));
const largest = (o: Overview): RecordRow[] => parts(o).flatMap((p) => (p.kind === 'rows' ? p.items : []));

describe('MA-201 AC1: Home corrects in place too, as every page does', () => {
	it('MA-201 AC1: the valuation check-ins’ figures and each editable value in Largest assets carry a pencil', () => {
		const o = buildOverview(boards(), HOUSEHOLD, 'GBP');
		const asks = due(o).filter((d) => d.noteEdit);
		expect(asks.map((d) => [d.title, d.noteEdit?.recordId, d.noteEdit?.current, d.noteEdit?.currency])).toEqual([
			['Valuation due: Home, Reading', 'home', '415000', 'GBP'],
			['Valuation overdue: Flat, Pune', 'pune', '11000000', 'INR']
		]);
		expect(asks[0]?.noteEdit?.sub).toBe('Valued Thu 30 Apr 2026 · this morning’s check-in asks');
		expect(asks[0]?.noteEdit?.note).toContain('answers the check-in');
		// a priced holding's value follows its units, so it has none; nothing else on Home has one
		expect(largest(o).map((r) => [r.name, r.edit !== undefined])).toEqual([
			['Home, Reading', true],
			['Flat, Pune', true],
			['Workplace pension · Aviva', true],
			['SIPP · Vanguard', true],
			['Balanced (BlackRock MyMap 5)', false]
		]);
		expect(
			due(o)
				.filter((d) => !d.noteEdit)
				.every((d) => !d.saved)
		).toBe(true);
	});

	it('MA-201 AC1: Save writes the correction and its audit line, answers the check-in, and net worth follows', () => {
		const h = boards();
		correctRecord(h, { recordId: 'home', field: 'value', value: '428000', seen: '415000' }, at);
		expect(totals(h, HOUSEHOLD).net).toBe(457951);
		const o = buildOverview(h, HOUSEHOLD, 'GBP');
		const ask = due(o).find((d) => d.title === 'Valuation due: Home, Reading');
		expect([ask?.note, ask?.noteFig?.amount, ask?.chip]).toEqual([
			'Answered in place:',
			'428000',
			{ tone: 'add', text: 'Done' }
		]);
		const line =
			'Audit · Home, Reading · value £415,000 → £428,000, your estimate · Arun · Mon 26 Oct 09:52 · in place';
		expect(ask?.saved?.audit).toBe(line);
		expect(largest(o)[0]?.saved?.audit).toBe(line);
		// the same line on the asset's own sheet: one wording whichever page it was made on
		expect(buildAssetSheet(h, 'home', 'GBP').saved?.audit).toBe(line);
		expect(due(o).find((d) => d.title === 'Valuation overdue: Flat, Pune')?.chip.text).toBe('Asks you');
	});

	it('MA-201 AC1: a member’s own view shows the pencil only where the row shows the whole record', () => {
		const o = buildOverview(boards(), 'arun', 'GBP');
		const rows = largest(o);
		expect(rows.find((r) => r.id === 'home')?.edit).toBeUndefined();
		expect(rows.find((r) => r.id === 'pension_arun')?.edit).toBeDefined();
	});

	it('MA-201 AC1: the Budget plan opens with its title, what it rises with and what follows', () => {
		const v = buildBudget(boards(), { view: HOUSEHOLD, currency: 'GBP' }, new Date(2026, 10, 6, 10, 5));
		const spending = v.details.find((d) => d.line === 'spending');
		const eating = spending?.kind === 'spending' ? spending.rows.find((r) => r.id === 'Eating out') : undefined;
		expect(eating?.plan.edit).toMatchObject({
			title: 'Eating out · plan, a month',
			field: 'Rises with UK 2.5% a year',
			current: '180',
			hint: 'From November, the open month, on. The plan and the forecast run again when you save.'
		});
	});
});

describe('MA-201 AC2: refused by the kind, nothing saved', () => {
	it('MA-201 AC2: a deposit cannot open after today; the reason follows “Not saved:” and nothing changes', () => {
		const h = boards();
		const before = h.assets.find((a) => a.id === 'sbi_fd');
		expect(() => {
			correctRecord(h, { recordId: 'sbi_fd', field: 'opened', value: '10 Mar 2027', seen: '2026-03-10' }, at);
		}).toThrow(
			'a fixed deposit cannot open after today, Mon 26 Oct 2026. The deposit kind takes a day on or before it. Nothing changed.'
		);
		expect(h.assets.find((a) => a.id === 'sbi_fd')).toEqual(before);
		expect(h.recordCorrections).toEqual([]);
		expect(() => {
			correctRecord(h, { recordId: 'home', field: 'value', value: '428k', seen: '415000' }, at);
		}).toThrow('Type a whole amount above nothing: 35,000');
		expect(() => correctBudget(h, 'plan:Eating out', '0', at)).toThrow('Type a whole amount above nothing: 35,000');
		expect(h.budgetEdits).toEqual([]);
	});
});

describe('MA-201 AC3: a queued correction is sent with the figure the screen showed', () => {
	it('MA-201 AC3: taken when nothing moved; refused with the figure it has now when it did', () => {
		const h = boards();
		correctProjection(h, { target: 'assumption', id: 'pay_arun', value: '4.8', seen: '4.17' }, at);
		expect(() => {
			correctProjection(h, { target: 'assumption', id: 'pay_arun', value: '5', seen: '4.17' }, at);
		}).toThrow('Arun’s salary growth changed while this waited. It is 4.8% now; nothing was saved.');
		expect(h.corrections).toHaveLength(1);
		correctBudget(h, 'plan:Eating out', '220', at, '180');
		expect(() => correctBudget(h, 'plan:Eating out', '240', at, '180')).toThrow(
			'the figure changed while this waited. It is £220 a month now; nothing was saved.'
		);
		expect(() => correctBudget(h, 'key:Eating out', 'none', at, 'UK CPI')).toThrow(
			'the figure changed while this waited. It is UK 2.5% a year now; nothing was saved.'
		);
		expect(() => correctBudget(h, 'income:arun:now', '4500', at, '4000')).toThrow(
			'the figure changed while this waited. It is £4,350 a month now; nothing was saved.'
		);
		correctBudget(h, 'income:rent', '20000', at, '18000');
		expect(() => correctBudget(h, 'income:nobody:now', '4500', at, '4000')).toThrow('There is no such figure.');
	});
});

describe('MA-201 AC5: a member who is not an admin gets no pencil', () => {
	it('MA-201 AC5: no pencil on Home, the sheets, the Projection or Budget; one line says who can', () => {
		const h = boards('asha');
		const o = buildOverview(h, HOUSEHOLD, 'GBP');
		expect(due(o).some((d) => d.noteEdit)).toBe(false);
		expect(largest(o).some((r) => r.edit)).toBe(false);
		const home = buildAssetSheet(h, 'home', 'GBP');
		expect([home.valueEdit, home.lock]).toEqual([
			undefined,
			'Only an admin corrects a figure; Arun is one. Ask about any figure in the chat.'
		]);
		expect(
			buildAssetSheet(h, 'sbi_fd', 'GBP').sections.some((s) => s.kind === 'stats' && s.stats.some((x) => x.edit))
		).toBe(false);
		expect(buildDebtSheet(h, 'car', 'GBP').lock).toContain('Only an admin corrects a figure');
		expect(buildAssetSheet(boards(), 'home', 'GBP').lock).toBeUndefined();
		const p = buildProjection(h, 30, 'nominal', 'GBP');
		expect(p.assumptions.groups.flatMap((g) => g.rows).some((r) => r.edit)).toBe(false);
		expect(p.assumptions.note).toBe('Only an admin changes these; Arun is one. Ask about any of them in the chat.');
		const v = buildBudget(h, { view: HOUSEHOLD, currency: 'GBP' }, new Date(2026, 10, 6, 10, 5));
		const spending = v.details.find((d) => d.line === 'spending');
		expect(spending?.kind === 'spending' && spending.rows.some((r) => r.plan.edit)).toBe(false);
	});

	it('names every admin when there are several', () => {
		const two = {
			members: [
				{ name: 'Arun', admin: true },
				{ name: 'Asha', admin: true }
			]
		} as unknown as StubHousehold;
		expect(lockLine(two)).toBe('Only an admin corrects a figure; Arun and Asha are. Ask about any figure in the chat.');
	});
});

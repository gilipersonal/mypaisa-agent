import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { DueItem, Overview, RecordRow } from '#lib/wealth/overview.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { buildBudget } from './budget-page.ts';
import { correctBudget } from './budget-plan.ts';
import { dayLabel } from './dates.ts';
import { buildDebtSheet } from './debts.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { adminOf, assetOf, expectAt, nonAdmins } from './oracle.ts';
import { buildOverview } from './overview.ts';
import { buildProjection, correctProjection } from './projection.ts';
import { correctRecord } from './record-correct.ts';
import { lockLine } from './record-parts.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const at = new Date(SCENES.correction.at);
const ADMIN = adminOf();
const MEMBER = nonAdmins()[0]?.id ?? '';
const TODAY = SCENES.clock.today;
const { correction } = SCENES;
const money = (n: number) => formatMoney(String(n), 'GBP', { whole: true });

function boards(me?: string): StubHousehold {
	const h = new StubHousehold(me ? { me } : {});
	h.add(monzoSavings('5000', []), new Date(SCENES.first_record.registered), 'confirmed in the chat');
	return h;
}

const parts = (o: Overview) => o.rows.flatMap((r) => r.columns.flat()).flatMap((c) => c.parts);
const due = (o: Overview): DueItem[] => parts(o).flatMap((p) => (p.kind === 'due' ? p.items : []));
const largest = (o: Overview): RecordRow[] => parts(o).flatMap((p) => (p.kind === 'rows' ? p.items : []));
/** A record whose value an admin corrects in place: a property's (not one being built), a pension's or cash's. */
const VALUED = new Set(['property', 'workplace_pension', 'sipp', 'nps', 'cash', 'savings_account', 'rent_deposit']);
/** The Budget's first spending row with a plan to correct, as the page draws it. */
function planRow(h: StubHousehold) {
	const v = buildBudget(h, { view: HOUSEHOLD, currency: 'GBP' }, new Date(2026, 11, 2, 10, 5));
	const spending = v.details.find((d) => d.line === 'spending');
	return spending?.kind === 'spending' ? spending.rows.find((r) => r.plan.edit) : undefined;
}

describe('MA-201 AC1: Home corrects in place too, as every page does', () => {
	it('MA-201 AC1: the valuation check-ins’ figures and each editable value in Largest assets carry a pencil', () => {
		const o = buildOverview(boards(), HOUSEHOLD, 'GBP');
		const asks = due(o).filter((d) => d.noteEdit);
		const home = assetOf('home');
		const pune = assetOf('pune');
		expect(asks.map((d) => [d.noteEdit?.recordId, d.noteEdit?.current, d.noteEdit?.currency])).toEqual([
			['home', String(home.value), 'GBP'],
			['pune', String(pune.value), 'INR']
		]);
		expect(asks[0]?.noteEdit?.sub).toBe(`Valued ${dayLabel(home.valued ?? '', true)} · this morning’s check-in asks`);
		expect(asks[0]?.noteEdit?.note).toContain('answers the check-in');
		// A priced holding's value follows its units, so it has none; each other row's value has one.
		const rows = largest(o);
		expect(rows.length).toBeGreaterThan(0);
		for (const r of rows) expect([r.id, r.edit !== undefined]).toEqual([r.id, VALUED.has(assetOf(r.id).kind)]);
		expect(
			due(o)
				.filter((d) => !d.noteEdit)
				.every((d) => !d.saved)
		).toBe(true);
	});

	it('MA-201 AC1: Save writes the correction and its audit line, answers the check-in, and net worth follows', () => {
		const h = boards();
		correctRecord(
			h,
			{ recordId: 'home', field: 'value', value: String(correction.to), seen: String(correction.from) },
			at
		);
		expect(totals(h, HOUSEHOLD).net).toBe(expectAt('after_correction').net_gbp);
		const o = buildOverview(h, HOUSEHOLD, 'GBP');
		const ask = due(o).find((d) => d.noteEdit?.recordId === 'home');
		expect([ask?.note, ask?.noteFig?.amount, ask?.chip]).toEqual([
			'Answered in place:',
			String(correction.to),
			{ tone: 'add', text: 'Done' }
		]);
		const line = `Audit · Home, Reading · value ${money(correction.from)} → ${money(correction.to)}, your estimate · ${ADMIN.name} · ${dayLabel(TODAY)} 09:52 · in place`;
		expect(ask?.saved?.audit).toBe(line);
		expect(largest(o).find((r) => r.id === 'home')?.saved?.audit).toBe(line);
		// the same line on the asset's own sheet: one wording whichever page it was made on
		expect(buildAssetSheet(h, 'home', 'GBP').saved?.audit).toBe(line);
		expect(due(o).find((d) => d.noteEdit?.recordId === 'pune')?.chip.text).toBe('Asks you');
	});

	it('MA-201 AC1: a member’s own view shows the pencil only where the row shows the whole record', () => {
		const rows = largest(buildOverview(boards(), ADMIN.id, 'GBP'));
		for (const r of rows) {
			const whole = assetOf(r.id).owners.length === 1;
			if (!whole) expect([r.id, r.edit]).toEqual([r.id, undefined]);
		}
		expect(rows.some((r) => r.edit !== undefined)).toBe(true);
	});

	it('MA-201 AC1: the Budget plan opens with its title, what it rises with and what follows', () => {
		const row = planRow(boards());
		expect(row?.plan.edit?.title).toBe(`${row?.id ?? ''} · plan, a month`);
		expect(row?.plan.edit?.hint).toMatch(/ on\. The plan and the forecast run again when you save\.$/);
	});
});

describe('MA-201 AC2: refused by the kind, nothing saved', () => {
	it('MA-201 AC2: a deposit cannot open after today; the reason follows “Not saved:” and nothing changes', () => {
		const h = boards();
		const before = h.assets.find((a) => a.id === 'sbi_fd');
		expect(() => {
			correctRecord(h, { recordId: 'sbi_fd', field: 'opened', value: '10 Mar 2027', seen: '2026-03-10' }, at);
		}).toThrow(
			`a fixed deposit cannot open after today, ${dayLabel(TODAY, true)}. The deposit kind takes a day on or before it. Nothing changed.`
		);
		expect(h.assets.find((a) => a.id === 'sbi_fd')).toEqual(before);
		expect(h.recordCorrections).toEqual([]);
		expect(() => {
			correctRecord(h, { recordId: 'home', field: 'value', value: '428k', seen: String(correction.from) }, at);
		}).toThrow('Type an amount above nothing, with up to two decimals: 512.37');
		const row = planRow(h);
		expect(() => correctBudget(h, `plan:${row?.id ?? ''}`, '0', at)).toThrow(
			'Type a whole amount above nothing: 35,000'
		);
		expect(h.budgetEdits).toEqual([]);
	});
});

describe('MA-201 AC3: a queued correction is sent with the figure the screen showed', () => {
	it('MA-201 AC3: taken when nothing moved; refused with the figure it has now when it did', () => {
		const h = boards();
		correctProjection(h, { target: 'assumption', id: 'valuation_cagr', value: '6.5', seen: '6' }, at);
		expect(() => {
			correctProjection(h, { target: 'assumption', id: 'valuation_cagr', value: '7', seen: '6' }, at);
		}).toThrow(/ changed while this waited\. It is 6\.5%/);
		expect(h.corrections).toHaveLength(1);
		const row = planRow(h);
		const id = `plan:${row?.id ?? ''}`;
		const seen = row?.plan.edit?.current ?? '';
		const next = String(Number(seen) + 40);
		correctBudget(h, id, next, at, seen);
		expect(() => correctBudget(h, id, String(Number(seen) + 60), at, seen)).toThrow(
			`the figure changed while this waited. It is ${money(Number(next))} a month now.`
		);
		expect(() => correctBudget(h, 'income:nobody:now', '4500', at, '4000')).toThrow('There is no such figure.');
	});
});

describe('MA-201 AC5: a member who is not an admin gets no pencil', () => {
	it('MA-201 AC5: no pencil on Home, the sheets, the Projection or Budget; one line says who can', () => {
		const h = boards(MEMBER);
		const o = buildOverview(h, HOUSEHOLD, 'GBP');
		expect(due(o).some((d) => d.noteEdit)).toBe(false);
		expect(largest(o).some((r) => r.edit)).toBe(false);
		const home = buildAssetSheet(h, 'home', 'GBP');
		expect([home.valueEdit, home.lock]).toEqual([
			undefined,
			`Only an admin corrects a figure; ${ADMIN.name} is one. Ask about any figure in the chat.`
		]);
		expect(
			buildAssetSheet(h, 'sbi_fd', 'GBP').sections.some((s) => s.kind === 'stats' && s.stats.some((x) => x.edit))
		).toBe(false);
		expect(buildDebtSheet(h, 'car', 'GBP').lock).toContain('Only an admin corrects a figure');
		expect(buildAssetSheet(boards(), 'home', 'GBP').lock).toBeUndefined();
		const p = buildProjection(h, 30, 'nominal', 'GBP');
		expect(p.assumptions.groups.flatMap((g) => g.rows).some((r) => r.edit)).toBe(false);
		expect(p.assumptions.note).toBe(
			`Only an admin changes these; ${ADMIN.name} is one. Ask about any of them in the chat.`
		);
		expect(planRow(h)).toBeUndefined();
	});

	it('names every admin when there are several', () => {
		const two = { members: nonAdmins().map((m) => ({ name: m.name, admin: true })) } as unknown as StubHousehold;
		const names = nonAdmins().map((m) => m.name);
		expect(lockLine(two)).toBe(
			`Only an admin corrects a figure; ${names.join(' and ')} are. Ask about any figure in the chat.`
		);
	});
});

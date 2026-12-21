import { describe, expect, it } from 'vitest';
import { adminOf } from '#lib/stub/oracle.ts';
import {
	auditLine,
	changeOf,
	figureChanges,
	figureDelta,
	figureProblem,
	figureText,
	fromRecord,
	fromSpec,
	hiddenWords,
	isMoney,
	keptLine,
	parseFigure,
	startsHidden,
	typedStart,
	writtenFig,
	type FigureEdit
} from './edit.ts';
import type { EditSpec } from './projection.ts';
import type { Kept, RecordEdit } from './records.ts';

/** A name to write the audit lines with: the household's admin. */
const NAME = adminOf().name;

const homeValue: RecordEdit = {
	recordId: 'home',
	field: 'value',
	kind: 'amount',
	label: 'Value of Home, Reading',
	current: '415000',
	lead: '£',
	currency: 'GBP',
	note: 'Your estimate. Save writes a correction with its audit row.',
	sub: 'Valued Thu 30 Apr 2026'
};

const eatingOut: EditSpec = {
	target: 'plan',
	id: 'plan:Eating out',
	kind: 'amount',
	title: 'Eating out · plan, a month',
	field: 'Rises with UK 2.5% a year',
	unit: '',
	lead: '£',
	currency: 'GBP',
	current: '180',
	before: { fig: { amount: '180', currency: 'GBP' } },
	hint: 'From November, the open month, on.'
};

const salary: EditSpec = {
	target: 'assumption',
	id: 'pay_growth',
	kind: 'rate',
	title: `${NAME}’s salary growth`,
	field: 'A year · now 4.17%, history and prior',
	unit: '%',
	current: '4.17',
	before: { text: '4.17%' }
};

describe('MA-201 AC1: one editor, every page', () => {
	it('MA-201 AC1: a record’s value, a Budget plan and an assumption are one shape, the field holding the figure', () => {
		const home = fromRecord(homeValue, 'Home, Reading', homeValue.sub);
		expect(home).toMatchObject({
			kind: 'money',
			title: 'Home, Reading · value',
			sub: 'Valued Thu 30 Apr 2026',
			before: '£415,000',
			lead: '£',
			currency: 'GBP'
		});
		expect(typedStart(home, false)).toBe('415,000');
		const plan = fromSpec(eatingOut);
		expect(plan).toMatchObject({ title: 'Eating out · plan, a month', before: '£180', note: eatingOut.hint });
		expect(typedStart(plan, false)).toBe('180');
		const rate = fromSpec(salary);
		expect([rate.before, typedStart(rate, false), rate.unit]).toEqual(['4.17%', '4.17', '%']);
	});

	it('MA-201 AC1: before → after reads the change, with the chip for an unsigned amount', () => {
		const home = fromRecord(homeValue, 'Home, Reading');
		const value = parseFigure('amount', '428,000');
		expect(value).toBe('428000');
		expect(figureChanges(home, '428,000')).toBe(true);
		expect(figureChanges(home, '415,000')).toBe(false);
		expect([home.before, figureText(home, '428000'), figureDelta(home, '428000')]).toEqual([
			'£415,000',
			'£428,000',
			'▲ £13,000'
		]);
		expect(figureDelta(home, '400000')).toBe('▼ £15,000');
		expect(figureDelta(home, '415000')).toBeUndefined();
		expect(figureDelta({ ...home, sign: '−' }, '400000')).toBeUndefined();
		expect(figureDelta(fromSpec(salary), '4.8')).toBeUndefined();
		expect(figureText(fromSpec(salary), '4.8')).toBe('4.8%');
	});

	it('MA-201 AC1: dates, months and units open as they are written', () => {
		const opened = fromRecord(
			{ recordId: 'sbi_fd', field: 'opened', kind: 'date', label: 'Opened on', current: '2026-03-10', note: '' },
			'Fixed deposit · SBI'
		);
		expect([opened.title, opened.before, typedStart(opened, false)]).toEqual([
			'Fixed deposit · SBI · opened on',
			'Tue 10 Mar 2026',
			'10 Mar 2026'
		]);
		expect(figureText(opened, '2027-03-10')).toBe('Wed 10 Mar 2027');
		const rate = fromRecord(
			{ recordId: 'sbi_fd', field: 'rate', kind: 'rate', label: 'Rate, a year', current: '7.1', unit: '%', note: '' },
			'Fixed deposit · SBI'
		);
		expect([rate.title, rate.before]).toEqual(['Fixed deposit · SBI · rate', '7.1%']);
		const units = fromRecord(
			{ recordId: 'robotics', field: 'units', kind: 'shares', label: 'Shares', current: '24.0506', note: '' },
			'Robotics'
		);
		expect([units.before, typedStart(units, false), figureText(units, '25')]).toEqual(['24.0506', '24.0506', '25']);
		const month: FigureEdit = { kind: 'month', title: 'School fees · ends', current: '2041-07', before: 'Jul 2041' };
		expect([typedStart(month, false), figureText(month, '2042-07')]).toEqual(['Jul 2041', 'Jul 2042']);
		expect(typedStart({ kind: 'rate', title: 'Growth', before: 'No growth' }, false)).toBe('');
		expect(writtenFig({ amount: '35000', currency: 'GBP', pre: '−', post: ' once' })).toBe('−£35,000 once');
	});

	it('MA-201 AC1: one audit line on every page, in place or in the chat', () => {
		const at = new Date(2026, 9, 26, 9, 52);
		expect(
			auditLine({
				record: 'Home, Reading',
				field: 'value',
				before: '£415,000',
				after: '£428,000',
				note: 'your estimate',
				who: NAME,
				day: 'Mon 26 Oct',
				at
			})
		).toBe(`Audit · Home, Reading · value £415,000 → £428,000, your estimate · ${NAME} · Mon 26 Oct 09:52 · in place`);
		expect(
			auditLine({
				record: `${NAME}’s salary growth`,
				before: '4.17%',
				after: '4.8% a year',
				who: NAME,
				day: 'Mon 26 Oct',
				at: new Date(2026, 9, 26, 10, 12),
				how: 'in the chat'
			})
		).toBe(`Audit · ${NAME}’s salary growth · 4.17% → 4.8% a year · ${NAME} · Mon 26 Oct 10:12 · in the chat`);
	});
});

describe('MA-201 AC2: the door checks the type as it is typed', () => {
	it('MA-201 AC2: what a figure cannot take says why, and Save has nothing to save', () => {
		expect(figureProblem('amount', '428k')).toBe('Type a whole amount above nothing: 35,000');
		expect(figureChanges({ kind: 'amount', current: '415000' }, '428k')).toBe(false);
		expect(figureProblem('rate', '101')).toBe('Type a rate from 0 to 100, with up to two decimals: 4.8');
		expect(figureProblem('date', '31 Feb 2026')).toBe('Type a day as it is written: 12 Mar 2026');
		expect(figureProblem('shares', '-1')).toBe('Type a number above nothing, with up to four decimals: 24.0506');
		expect(figureProblem('month', 'soon')).toBe('Type a month and its year: Jul 2040');
		expect(figureProblem('amount', '  ')).toBeUndefined();
		expect(figureProblem('amount', '35,000')).toBeUndefined();
		expect(parseFigure('rate', '4.80')).toBe('4.8');
		expect(parseFigure('date', '12 Mar 2026')).toBe('2026-03-12');
		expect(parseFigure('shares', '25.0506')).toBe('25.0506');
		expect(parseFigure('month', 'Jul 2041')).toBe('2041-07');
	});
});

describe('MA-201 AC4: Hide amounts never puts the figure in the field', () => {
	it('MA-201 AC4: a hidden money figure opens with an empty field until it is shown; a rate opens at once', () => {
		const home = fromRecord(homeValue, 'Home, Reading');
		expect(isMoney(home)).toBe(true);
		expect(startsHidden(home, true)).toBe(true);
		expect(typedStart(home, startsHidden(home, true))).toBe('');
		expect(typedStart(home, startsHidden(home, false))).toBe('415,000');
		const units: FigureEdit = { kind: 'shares', title: 'Robotics · units', current: '24.0506', before: '24.0506' };
		expect(startsHidden(units, true)).toBe(true);
		const rate = fromSpec(salary);
		expect(isMoney(rate)).toBe(false);
		expect(startsHidden(rate, true)).toBe(false);
		expect(typedStart(rate, startsHidden(rate, true))).toBe('4.17');
		expect(startsHidden({ kind: 'amount' }, true)).toBe(false);
	});
});

const payment: RecordEdit = {
	recordId: 'isa',
	field: 'event.17.amount',
	kind: 'amount',
	label: 'Paid in',
	current: '500',
	lead: '£',
	currency: 'GBP',
	note: ''
};
const took: Kept = { version: 47, changed: true, by: NAME, day: 'Mon 21 Dec', time: '09:52' };

describe('MA-459: a record’s amounts to the penny', () => {
	it('MA-459 AC27: pence survive the field, before → after and the change', () => {
		const pence = fromRecord({ ...payment, current: '1512.37' }, 'Elm ISA');
		expect([pence.kind, pence.before, typedStart(pence, false)]).toEqual(['money', '£1,512.37', '1,512.37']);
		expect(figureChanges(pence, typedStart(pence, false))).toBe(false);
		expect(figureChanges(pence, '1,512.370')).toBe(false);
		expect(figureProblem('money', '1,512.375')).toBe('Type an amount above nothing, with up to two decimals: 512.37');
		const value = parseFigure('money', '1,520.40') ?? '';
		expect([value, figureText(pence, value), figureDelta(pence, value)]).toEqual(['1520.4', '£1,520.40', '▲ £8.03']);
		const whole = fromRecord(payment, 'Elm ISA');
		expect([whole.before, typedStart(whole, false), figureDelta(whole, '512.37')]).toEqual(['£500', '500', '▲ £12.37']);
		// the same money, its noughts written another way, is no change
		expect(figureChanges({ kind: 'money', current: '512.50' }, '512.5')).toBe(false);
		expect(startsHidden(whole, true)).toBe(true);
		expect(typedStart(whole, true)).toBe('');
	});

	it('MA-459 AC27: the Projection, Plans and Budget still take whole amounts', () => {
		expect(fromSpec(eatingOut).kind).toBe('amount');
		expect(parseFigure('amount', '180.50')).toBeUndefined();
	});
});

describe('MA-459: the saved line, from the api’s answer', () => {
	it('MA-459 AC27: names the figure, the change, and who and when as the api answered', () => {
		const line = keptLine(changeOf(homeValue, 'Home, Reading', '428000.5'), took);
		expect(line.audit).toBe(
			`Audit · Home, Reading · value £415,000 → £428,000.50 · ${NAME} · Mon 21 Dec 09:52 · in place`
		);
		expect(line.hidden).toBe(`Audit · Home, Reading · value £•••• → £•••• · ${NAME} · Mon 21 Dec 09:52 · in place`);
	});

	it('MA-459 AC27: when nothing needed writing it says so, and claims no audit row', () => {
		const line = keptLine(changeOf(homeValue, 'Home, Reading', '428000'), { ...took, changed: false });
		expect(line.audit).toBe('Home, Reading · value £415,000 → £428,000 was already on record');
		expect(line.hidden).not.toMatch(/\d/);
	});

	it('MA-459 AC27: an account number and a number of units hide too, though no currency marks them', () => {
		const account: RecordEdit = {
			recordId: 'isa',
			field: 'account_number',
			kind: 'text',
			label: 'Account number',
			current: '112233445566',
			note: ''
		};
		const line = keptLine(changeOf(account, 'Elm ISA', '112233445577'), took);
		expect(line.audit).toContain('1122 3344 5566 → 1122 3344 5577');
		expect(line.hidden).toContain('Elm ISA · account number •••• → ••••');
		expect(hiddenWords('24.0506 → 25', 'units')).toBe('•••• → ••••');
		expect(hiddenWords('7.1% → 7.25%', 'rate')).toBe('7.1% → 7.25%');
	});
});

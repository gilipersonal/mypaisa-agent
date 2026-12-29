/** A debt's own page, drawn whole (MA-496): nothing the page of before showed, corrected or opened is left out, and with
 * amounts hidden nothing on it tells one. */
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import { SAMPLES } from '../samples/samples.ts';
import DebtCase from './DebtCase.svelte';
import { caseOf } from './golden.ts';
import { carLoan } from './made-up.ts';
import { openDebt } from './open.ts';
import { partsOf } from './page.ts';
import type { DrawnSheet } from './picture.ts';

vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));

const DEBTS = { mortgage: SAMPLES.mortgage, homeloan: SAMPLES.homeloan, balance: SAMPLES.balance, card: SAMPLES.card };
const CASES = Object.entries(DEBTS);

async function drawn(sheet: DrawnSheet, more: { hidden?: boolean; bare?: boolean } = {}) {
	const { draw } = sheet.drawn;
	const { picture } = await openDebt(draw.kind === 'card' ? 'card' : draw.way);
	const props = { sheet, hidden: more.hidden ?? false, ...(!more.bare && picture && { picture }) };
	return render(DebtCase, { props }).body;
}
/** What a reader reads: the markup's words, its entities as the characters they are. */
const read = (body: string) =>
	body
		.split(/<[^>]*>/)
		.join(' ')
		.replaceAll('&amp;', '&')
		.replaceAll('&nbsp;', ' ')
		.replaceAll(/\s+/g, ' ');

describe('MA-496: a debt’s own page has all it had', () => {
	it.each(CASES)('MA-496: %s: every figure of it, each with its pencil', async (_, sheet) => {
		const body = await drawn(sheet);
		const words = read(body);
		for (const section of partsOf(sheet).stats)
			for (const stat of section.stats) {
				expect(words).toContain(stat.label);
				if (stat.edit) expect(body).toContain(`id="d-e-${stat.edit.field}"`);
			}
	});

	it.each(CASES)('MA-496: %s: its events, details, files, notes and Update', async (_, sheet) => {
		const body = await drawn(sheet);
		const words = read(body);
		const parts = partsOf(sheet);
		const events = parts.events?.rows ?? [];
		for (const row of events.length > 5 ? events.slice(0, 3) : events) expect(words).toContain(row.title);
		if (parts.events?.history) expect(words).toContain('Show all 66 payments');
		if (parts.missing.length > 0) expect(words).toContain(`${String(parts.missing.length)} not on record`);
		if (parts.files) expect(body).toContain(TestIDs.debtFiles);
		for (const note of parts.notes) expect(words).toContain(note.text);
		// one Update, whichever of the frame and the picture has it: a phone's level loan once had none
		expect(words.split(`Update ${sheet.title}`)).toHaveLength(sheet.admin ? 2 : 1);
	});

	it.each(CASES)('MA-496: %s: names itself, and what it is and owes, to a screen reader', async (_, sheet) => {
		const body = await drawn(sheet);
		expect(body).toMatch(/<h2 id="d-t"[^>]*>/);
		expect(read(body)).toContain(`${sheet.over}. ${sheet.sub}.`);
		expect(body).toContain('role="status"');
	});

	it.each(CASES)('MA-496: %s: is whole where its picture could not be fetched', async (_, sheet) => {
		const body = await drawn(sheet, { bare: true });
		expect(body).toContain('data-frame="value"');
		for (const section of partsOf(sheet).stats)
			for (const stat of section.stats) expect(read(body)).toContain(stat.label);
	});

	it.each(CASES)('MA-496: %s: hidden, no amount is on it anywhere', async (_, sheet) => {
		const amount = /[£₹$€]\s?\d/;
		expect(await drawn(sheet)).toMatch(amount);
		expect(await drawn(sheet, { hidden: true })).not.toMatch(amount);
	});

	it('MA-496: a viewer is told who may correct it, and gets no Update', async () => {
		const { mortgage } = SAMPLES;
		const lock = 'Only an admin corrects a figure.';
		const words = read(await drawn({ ...mortgage, admin: false, lock }));
		expect(words).toContain(lock);
		expect(words).not.toContain(`Update ${mortgage.title}`);
	});
});

describe('MA-496: a loan that repays', () => {
	it('MA-496: is walked by the keyboard as a slider that says its month', async () => {
		const body = await drawn(SAMPLES.mortgage);
		expect(body).toMatch(/role="slider"/);
		expect(body).toContain('Walk through Mortgage · Willow, month by month');
	});

	it('MA-496: can be looked into, and not while amounts are hidden, when its heights say so', async () => {
		expect(read(await drawn(SAMPLES.mortgage))).toContain('Look inside');
		const hidden = read(await drawn(SAMPLES.mortgage, { hidden: true }));
		expect(hidden).not.toContain('Look inside');
		expect(hidden).toContain('Heights are not drawn to the figures while amounts are hidden.');
	});

	it('MA-496: one whose rate is not on record has nothing to look into, and no notch where no payment is known', async () => {
		const words = read(await drawn(carLoan(false)));
		expect(words).not.toContain('Look inside');
		expect(words).toContain('Height is what is left.');
		expect(words).not.toContain('Each notch is a payment.');
		expect(words).toContain('To pay in all, to Apr 2027');
	});

	it('MA-496: one with no interest has nothing to look into: it would open on what is seen already', async () => {
		const sheet = caseOf('three_owners');
		expect(
			sheet.drawn.draw.months?.some((m) => m.cut),
			'the case is cut'
		).toBe(true);
		expect(read(await drawn(sheet))).not.toContain('Look inside');
	});

	it('MA-496: one that knows its rate says all there is to pay as the loan and its interest', async () => {
		const words = read(await drawn(carLoan()));
		expect(words).toContain('Look inside');
		expect(words).toMatch(/£960 the loan .*£40 interest/);
	});
});

/** A debt's own page, drawn whole (MA-496): nothing the page of before showed, corrected or opened is left out, and with
 * amounts hidden nothing on it tells one. */
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import { SAMPLES } from '../samples/samples.ts';
import DebtCase from './DebtCase.svelte';
import { carLoan } from './made-up.ts';
import { openDebt } from './open.ts';
import { partsOf } from './page.ts';
import type { DrawnSheet } from './picture.ts';

vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));

const { mortgage, homeloan, balance, card, cleared } = SAMPLES;
const DEBTS = { mortgage, homeloan, balance, card, cleared };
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
		.replaceAll('&nbsp;', ' ')
		.replaceAll('&amp;', '&')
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
		if (parts.events?.history) expect(words).toContain(parts.events.history.open);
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
		const lock = 'Only an admin corrects a figure.';
		const words = read(await drawn({ ...mortgage, admin: false, lock }));
		expect(words).toContain(lock);
		expect(words).not.toContain(`Update ${mortgage.title}`);
	});
});

describe('MA-505: the island on its page', () => {
	it.each(CASES)(
		'MA-505: %s: its words, its ruler and its labels are on the page before it is drawn',
		async (_, sheet) => {
			const body = await drawn(sheet);
			expect(body).toContain('dh-stage');
			expect(body).toMatch(/role="slider"/);
			expect(body).not.toMatch(/NaN|undefined|Infinity|\[object/);
			expect(read(body), 'no em dash is read').not.toContain('—');
		}
	);

	it('MA-505: a loan that is paid on can be looked into; one whose payment is not on record cannot', async () => {
		expect(read(await drawn(mortgage))).toContain('Look inside');
		const words = read(await drawn(carLoan(false)));
		expect(words).not.toContain('Look inside');
		expect(words).toContain('Turn to Apr 2027');
	});

	it('MA-505: hidden, it says that the line between what is owed and what is paid is not drawn', async () => {
		const words = read(await drawn(mortgage, { hidden: true }));
		expect(words).toMatch(/With amounts hidden, the line between .* is not drawn\./);
	});

	it('MA-505: a row of the events that the dial has a place for is pressed to turn there', async () => {
		const body = await drawn(mortgage);
		expect(body.match(/<button[^>]*class="dl-ev/g)?.length).toBeGreaterThan(2);
		expect(await drawn(mortgage, { bare: true })).not.toMatch(/<button[^>]*class="dl-ev/);
	});
});

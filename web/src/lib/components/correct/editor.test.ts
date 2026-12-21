import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { keptLine, type FigureEdit, type KeptLine } from '#lib/wealth/edit.ts';
import { refusalWords } from '#lib/wealth/correct-outbox.ts';
import type { Saved } from '#lib/wealth/projection.ts';
import { adminOf } from '#lib/stub/oracle.ts';
import EditorCases from './EditorCases.svelte';

/** A name to write the audit lines with: the household's admin. */
const NAME = adminOf().name;

/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
interface Case {
	on: boolean;
	edit: FigureEdit;
	error?: string;
	busy?: boolean;
	saved?: Saved | KeptLine;
}
const html = (props: Case) => stripAll(render(EditorCases, { props }).body, /<!--[^>]*-->/g);
const text = (markup: string) =>
	stripAll(markup, /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();

const home: FigureEdit = {
	kind: 'amount',
	title: 'Home, Reading · value',
	sub: 'Valued Thu 30 Apr 2026, a valuation',
	current: '415000',
	before: '£415,000',
	lead: '£',
	currency: 'GBP',
	note: 'Your estimate. Net worth follows, the engine’s figure of £444,951.'
};
const rate: FigureEdit = {
	kind: 'rate',
	title: `${NAME}’s salary growth`,
	sub: 'A year · now 4.17%',
	current: '4.17',
	before: '4.17%',
	unit: '%',
	note: 'Save runs the Projection again.'
};

describe('MA-201 AC1: one editor, the same on every page', () => {
	it('MA-201 AC1: the figure opens into its field, the line on what follows, Save with its tick and Cancel, the keys named', () => {
		const m = html({ on: false, edit: home });
		expect(m).toContain(`data-testid="${TestIDs.correctEditor}"`);
		expect(m).toMatch(new RegExp(`<input[^>]*value="415,000"[^>]*data-testid="${TestIDs.correctField}"`));
		const t = text(m);
		expect(t).toContain('Home, Reading · value Valued Thu 30 Apr 2026, a valuation £');
		expect(t).toContain('Your estimate. Net worth follows, the engine’s figure of £444,951.');
		expect(t).toContain('Save Cancel Return saves · Esc cancels');
		expect(m).toMatch(/aria-disabled="true"[^>]*data-testid="mp\.correct\.save"/);
		expect(m).toContain('class="cx-fig on"');
		expect(m).toContain('aria-expanded="true"');
	});

	it('MA-201 AC1: Save reads “Saving…” and the field is read-only until the answer', () => {
		const m = html({ on: false, edit: home, busy: true });
		expect(text(m)).toContain('Saving… Cancel');
		expect(m).toMatch(/<input[^>]*readonly/);
	});

	it('MA-201 AC1: the saved line is the audit line with Open in Audit', () => {
		const m = html({
			on: false,
			edit: rate,
			saved: {
				audit: `Audit · ${NAME}’s salary growth · 4.17% → 4.8% a year · ${NAME} · Mon 26 Oct 10:12 · in place`,
				follow: 'The Projection runs again with it.'
			}
		});
		expect(text(m)).toContain(
			`Saved Audit · ${NAME}’s salary growth · 4.17% → 4.8% a year · ${NAME} · Mon 26 Oct 10:12 · in place. The Projection runs again with it. Open in Audit`
		);
		expect(m).toContain('href="/audit"');
	});
});

describe('MA-201 AC2: a refusal says why, after “Not saved:”', () => {
	it('MA-201 AC2: the service’s reason under the field, with its icon, and the field stays open', () => {
		const m = html({
			on: false,
			edit: home,
			error: 'a fixed deposit cannot open after today, Mon 26 Oct 2026. Nothing changed.'
		});
		expect(text(m)).toContain('Not saved: a fixed deposit cannot open after today, Mon 26 Oct 2026. Nothing changed.');
		expect(m).toMatch(/class="cx-warn" role="alert"/);
		expect(m).toContain(TestIDs.correctField);
	});
});

describe('MA-201 AC4: Hide amounts never puts the figure in the field', () => {
	it('MA-201 AC4: a hidden money figure offers “Show this figure”, and no field or figure is in the markup', () => {
		const m = html({ on: true, edit: home, error: 'it is £420,000 now' });
		const t = text(m);
		expect(t).toContain('Home, Reading · value Hide amounts is on');
		expect(t).toContain('The value is hidden, like every amount on the page.');
		expect(t).toContain('Show this figure Cancel');
		expect(m).toContain(TestIDs.correctShow);
		expect(m).not.toContain('<input');
		expect(m).not.toMatch(/415|444,951|420,000/);
	});

	it('MA-201 AC4: a rate is not money and opens at once, its field holding it', () => {
		const m = html({ on: true, edit: rate });
		expect(m).toMatch(/<input[^>]*value="4\.17"/);
		expect(text(m)).not.toContain('Show this figure');
	});

	it('MA-201 AC4: a saved line hides its amounts', () => {
		const m = html({
			on: true,
			edit: rate,
			saved: { audit: `Audit · Home, Reading · value £415,000 → £428,000 · ${NAME} · Mon 26 Oct 09:52 · in place` }
		});
		expect(text(m)).toContain(`value £•••• → £•••• · ${NAME}`);
		expect(m).not.toMatch(/415,000|428,000/);
	});
});

describe('MA-459: pence, and the api’s answers', () => {
	const paid: FigureEdit = {
		kind: 'money',
		title: 'Elm ISA · paid in',
		current: '1512.37',
		before: '£1,512.37',
		lead: '£',
		currency: 'GBP'
	};
	const line = keptLine(
		{ title: 'Elm ISA · paid in', words: '£1,512.37 → £1,520.40', field: 'event.17.amount' },
		{ version: 47, changed: true, by: NAME, day: 'Mon 21 Dec', time: '09:52' }
	);

	it('MA-459 AC27: the field opens holding the pence', () => {
		const m = html({ on: false, edit: paid });
		expect(m).toMatch(/<input[^>]*value="1,512\.37"/);
		expect(m).toMatch(/<input[^>]*inputmode="decimal"/);
	});

	it('MA-459 AC27: the line from the api’s answer has no Open in Audit', () => {
		const m = html({ on: false, edit: paid, saved: line });
		expect(text(m)).toContain(
			`Saved Audit · Elm ISA · paid in £1,512.37 → £1,520.40 · ${NAME} · Mon 21 Dec 09:52 · in place.`
		);
		expect(m).not.toContain('Open in Audit');
		expect(m).not.toContain('href=');
	});

	it('MA-459 AC27: under Hide amounts neither the editor, its refusal nor the saved line holds a figure', () => {
		const error = refusalWords(new ApiError(409, 'figure_moved', 'it is £1,515.25 now'), 'event.17.amount');
		const m = html({ on: true, edit: paid, error, saved: line });
		expect(m).not.toMatch(/1,?5(12|20|15)/);
		expect(text(m)).toContain('paid in £•••• → £••••');
	});

	it('MA-459 AC27: a refusal reads after “Not saved:”, with the field still open', () => {
		const m = html({ on: false, edit: paid, error: refusalWords(new ApiError(400, 'figure_follows', ''), 'units') });
		expect(text(m)).toContain('Not saved: the value follows the number held');
		expect(m).toContain(TestIDs.correctField);
	});
});

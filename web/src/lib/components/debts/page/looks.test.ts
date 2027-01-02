// MA-504: Debts draws a loan's own picture as far as it is repaid, wherever the page draws it: in the sky, on the cards, in
// the list and in what the search brought together. The islands are drawn in a browser alone, so here each says what it
// was given.
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DebtLook } from '../parts.ts';
import { WHOLE } from './cases.ts';
import RangeCase from './RangeCase.svelte';
import { Walk, type RangePage } from './walk.svelte.ts';

vi.mock('../isle/Isle.svelte', () => ({
	default: (page: { push: (html: string) => void }, { what, repaid }: DebtLook) => {
		page.push(`<i data-isle="${what}:${String(repaid)}"></i>`);
	}
}));
afterEach(() => {
	vi.unstubAllGlobals();
});

/** The sample, a twentieth of its first debt repaid, a tenth of its second, and so on. */
const page: RangePage = (() => {
	const at = new Map(WHOLE.drawn.debts.map(({ id }, i) => [id, (i + 1) / 20]));
	const groups = WHOLE.groups.map((g) => ({
		...g,
		rows: g.rows.map((r) => ({ ...r, repaid: { share: at.get(r.id) ?? 0, text: 'some repaid' } }))
	}));
	return { ...WHOLE, groups };
})();
const FILLS = ['personal_loan', 'bnpl'];
/** The share of each that fills by it, as its own row has it. */
const due = WHOLE.drawn.debts.flatMap(({ id, what }, i) => (FILLS.includes(what) ? [[id, (i + 1) / 20] as const] : []));
const ids = WHOLE.drawn.debts.map((d) => d.id);
const some = { what: 'all', name: 'All', each: 'debt', ids };
/** What each island that is drawn was told is repaid. */
const told = (props: object): string[] =>
	[...render(RangeCase, { props: { page, ...props } }).body.matchAll(/data-isle="(\w+):([\w.]+)"/g)]
		.filter(([, what]) => FILLS.includes(what ?? ''))
		.map(([, , share]) => share ?? '');

describe('MA-504: how much of a loan is repaid, on Debts', () => {
	it('MA-504 R1-a5: every island of the page is told it, in the sky and in front', () => {
		expect(due.length).toBeGreaterThan(2);
		const { loans } = new Walk(() => page);
		for (const { id, look } of loans) expect(look.repaid, id).toBe(new Map(due).get(id));
	});

	it('MA-504 R1-a5: and every row of the list, of what the search brought, and of the page itself', () => {
		const shares = due.map(([, share]) => String(share)).toSorted();
		expect(told({ show: 'list' }).toSorted()).toEqual(shares);
		expect(told({ show: 'together', some }).toSorted()).toEqual(shares);
		for (const innerWidth of [390, 1440]) {
			vi.stubGlobal('window', { innerWidth });
			const here = told({});
			expect(here.length, String(innerWidth)).toBeGreaterThan(0);
			for (const share of here) expect(shares, String(innerWidth)).toContain(share);
		}
	});

	it('MA-504 R1-a5: with amounts hidden nothing of it is handed over, though the rows still say it', () => {
		const hidden = new Walk(
			() => page,
			() => true
		);
		for (const { id, look } of hidden.loans) expect(look, id).not.toHaveProperty('repaid');
		for (const innerWidth of [390, 1440]) {
			vi.stubGlobal('window', { innerWidth });
			for (const props of [{}, { show: 'list' }, { show: 'together', some }]) {
				const here = told({ ...props, hidden: true });
				expect(here.length).toBeGreaterThan(0);
				expect(new Set(here)).toEqual(new Set(['undefined']));
			}
		}
	});
});

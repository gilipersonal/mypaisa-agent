// MA-497: the islands of Assets as the backend writes them (`backend/tests/golden/isles/`), drawn as the page draws them. The
// web adds nothing up here, so one it cannot draw, or cannot hide, or a record an island names and the page has not, fails.
import { readdirSync, readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Isles } from '#lib/wealth/isles.ts';
import type { AssetsPage } from '#lib/wealth/records.ts';
import AssetsIslesCase from './AssetsIslesCase.svelte';
import { fitting, recordsOf } from './find.ts';
import { forget, type IslesPage } from './front.svelte.ts';

const GOLDEN = new URL('../../../../../../backend/tests/golden/', import.meta.url);
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, GOLDEN), 'utf8'));
const cases = readdirSync(new URL('isles/', GOLDEN))
	.filter((f) => f.startsWith('assets.akash.'))
	.map((f) => {
		const [, , view = '', currency = ''] = f.split('.');
		const groups = `assets/assets.akash.${view}.${currency}.json`;
		const { isles } = read(`isles/${f}`) as { isles: Isles };
		return { name: `${view} in ${currency}`, isles, page: read(groups) as AssetsPage };
	});
const draw = (page: IslesPage, props: object = {}) => render(AssetsIslesCase, { props: { page, ...props } }).body;
const words = (h: string) =>
	h
		.split(/<[^<>]*>/)
		.join(' ')
		.replaceAll('&nbsp;', ' ')
		.replaceAll('&amp;', '&')
		.replace(/\s+/g, ' ');
/** Every amount said; a rate is no one's money. */
const amounts = (h: string) =>
	words(h)
		.replaceAll('£1 = ', '')
		.match(/[£₹$€]\s?\d[\d.,]*/g) ?? [];
const BROKEN = /undefined|NaN|\[object|Infinity/;

/** What a pound is worth, on the page's last line. */
const RATES = ['₹110.18', '$1.2485', '€1.17'];

beforeEach(forget);
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('MA-497: Assets’ islands as the api sends them', () => {
	it('MA-497: there are members’ and currencies’ to draw', () => {
		expect(cases.map((c) => c.name)).toEqual(expect.arrayContaining(['household in INR', 'mashu in GBP']));
	});

	it.each(cases)('MA-497: $name, every island on a phone and on a wide page', ({ isles, page }) => {
		const whole = { ...page, isles };
		for (const isle of isles.kinds)
			for (const width of [390, 1440]) {
				vi.stubGlobal('window', { innerWidth: width });
				const said = words(draw(whole, { kind: isle.id }));
				expect(said).not.toMatch(BROKEN);
				expect(said).toContain(formatMoney(isle.fig.amount, isle.fig.currency, { whole: true }));
				expect(said).toContain(isle.count);
				expect(amounts(draw(whole, { kind: isle.id, hidden: true })).filter((a) => !RATES.includes(a))).toEqual([]);
			}
	});

	it.each(cases)('MA-497: $name, a member’s or a country’s cell counts the records it keeps to', ({ isles, page }) => {
		const records = recordsOf(isles, page.groups);
		for (const isle of isles.kinds) {
			for (const p of isle.who) expect(fitting(isle, records, { who: p.id }), p.id).toHaveLength(p.count);
			for (const p of isle.where) expect(fitting(isle, records, { where: p.id }), p.id).toHaveLength(p.count);
		}
	});
});

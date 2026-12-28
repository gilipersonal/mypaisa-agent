/** MA-488: the chat's figure card says the figure Home says, in the member's currency, and never its rounded pounds
 * converted when the engine gave it in that currency. Every figure is made up. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { FigureBody, FigureCard, Money } from '#lib/cards/kinds.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { Rates } from '#lib/formatting/fx.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import FigureCase from './FigureCase.svelte';

const RATES: Rates = { day: '2026-12-01', perPound: { GBP: '1', INR: '110', USD: '1.25', EUR: '1.17' } };
const pounds = (amount: string): Money => ({ amount, currency: 'GBP' });
/** £1,000 and £900, whose own rupees, dollars and euros are not those pounds converted. */
const NOW: Money[] = [
	pounds('1000'),
	{ amount: '110041', currency: 'INR' },
	{ amount: '1251', currency: 'USD' },
	{ amount: '1171', currency: 'EUR' }
];
const BEFORE: Money[] = [
	pounds('900'),
	{ amount: '99037', currency: 'INR' },
	{ amount: '1126', currency: 'USD' },
	{ amount: '1054', currency: 'EUR' }
];

const card = (body: Partial<FigureBody>): FigureCard => ({
	type: 'figure',
	version: CARD_SCHEMA_VERSION,
	id: 'n.networth',
	fallback: 'Net worth, household: £1,000.',
	body: { over: 'Net worth · household', value: pounds('1000'), source: 'Figures: the engine', ...body }
});
const OLDER = card({ was: { value: pounds('900'), why: 'before the new savings' } });
const SAID = card({ each: NOW, was: { value: pounds('900'), why: 'before the new savings', each: BEFORE } });

const drawn = (c: FigureCard, currency: DisplayCurrency, rates?: Rates, privacy = false) => {
	const { body } = render(FigureCase, { props: { card: c, currency, privacy, ...(rates ? { rates } : {}) } });
	return {
		value: /<span class="mp-num-l">(.*?)<\/span>/s.exec(body)?.[1],
		was: /<span class="mp-foot mp-ink2">(.*?)<\/span>/s.exec(body)?.[1],
		waiting: body.includes('Reading the day’s rates')
	};
};

describe('MA-488: the chat’s figure is Home’s', () => {
	it.each([
		['GBP', '£1,000', 'It was £900 before the new savings'],
		['INR', '₹1,10,041', 'It was ₹99,037 before the new savings'],
		['USD', '$1,251', 'It was $1,126 before the new savings'],
		['EUR', '€1,171', 'It was €1,054 before the new savings']
	] as const)(
		'MA-488: in %s it is the figure the engine gave, with the day’s rates or without',
		(currency, value, was) => {
			for (const rates of [RATES, undefined])
				expect(drawn(SAID, currency, rates)).toEqual({ value, was, waiting: false });
		}
	);

	it('MA-488: an older card is converted at the day’s rates, and waits for them', () => {
		expect(drawn(OLDER, 'INR', RATES)).toEqual({
			value: '₹1,10,000',
			was: 'It was ₹99,000 before the new savings',
			waiting: false
		});
		expect(drawn(OLDER, 'INR')).toEqual({ value: undefined, was: undefined, waiting: true });
		expect(drawn(OLDER, 'GBP')).toMatchObject({ value: '£1,000', waiting: false });
		// one that says its figure and not what it was waits for both, never showing pounds first
		const half = card({ each: NOW, was: { value: pounds('900'), why: 'before the new savings' } });
		expect(drawn(half, 'INR')).toEqual({ value: undefined, was: undefined, waiting: true });
		expect(drawn(half, 'INR', RATES)).toMatchObject({
			value: '₹1,10,041',
			was: 'It was ₹99,000 before the new savings'
		});
	});

	it('MA-488: Hide amounts hides the figure and what it was in every currency', () => {
		const hidden = drawn(SAID, 'INR', undefined, true);
		expect(`${hidden.value ?? ''}${hidden.was ?? ''}`).not.toMatch(/\d/);
	});
});

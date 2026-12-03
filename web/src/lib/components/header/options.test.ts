import { describe, expect, it } from 'vitest';
import {
	APPEARANCES,
	CURRENCIES,
	appearanceIcon,
	appearanceLabel,
	appearanceOf,
	currencyLabel,
	currencyNote,
	currencyOf,
	isDisplayCurrency,
	nextEnabled,
	viewLabel,
	viewNote,
	whoLabel
} from './options.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';

const ME = adminOf();
const [OTHER = ME] = nonAdmins();
const views = [
	{ id: 'household', label: 'Household' },
	{ id: ME.id, label: 'Me' },
	{ id: OTHER.id, label: OTHER.name }
];
/** The scenes' rate day and rates, as the hero's rate line writes them. */
const DAY = dayLabel(SCENES.clock.rate_day);
const RUPEE = `£1 = ₹${String(SCENES.clock.gbp_inr)}`;
const DOLLAR = `£1 = $${String(SCENES.clock.usd_per_gbp)}`;

describe('the currency pill', () => {
	it('MA-213 AC1: names pounds, rupees, dollars and euros, and offers all four', () => {
		expect(CURRENCIES.map((c) => `${c.symbol} ${c.name} ${c.code}`)).toEqual([
			'£ Pounds GBP',
			'₹ Rupees INR',
			'$ US dollars USD',
			'€ Euros EUR'
		]);
		expect(CURRENCIES.filter((c) => c.available).map((c) => c.code)).toEqual(['GBP', 'INR', 'USD', 'EUR']);
		expect(['GBP', 'INR', 'USD', 'EUR'].every(isDisplayCurrency)).toBe(true);
		expect(isDisplayCurrency('JPY')).toBe(false);
		expect(isDisplayCurrency('toString')).toBe(false);
	});

	it('says what is in force', () => {
		expect(currencyOf('INR').symbol).toBe('₹');
		expect(currencyOf('EUR').symbol).toBe('€');
		expect(currencyLabel('GBP')).toBe('Amounts in pounds. Change the currency');
		expect(currencyLabel('INR')).toBe('Amounts in rupees. Change the currency');
		expect(currencyLabel('USD')).toBe('Amounts in US dollars. Change the currency');
		expect(currencyLabel('EUR')).toBe('Amounts in euros. Change the currency');
	});

	it('MA-213 AC2: gives the day’s rate under the menu when the rate line has it, and the plain note when not', () => {
		const line = `${RUPEE} · ECB reference rate, ${DAY} · prices at the ${SCENES.clock.prices_label}`;
		expect(currencyNote(line)).toBe(
			`Totals convert at the ECB’s daily rate; each record keeps its own currency. ${RUPEE}, ${DAY}.`
		);
		expect(currencyNote(RUPEE)).toBe(
			`Totals convert at the ECB’s daily rate; each record keeps its own currency. ${RUPEE}.`
		);
		expect(currencyNote(`${DOLLAR} · ECB reference rate, ${DAY} · prices at the ${SCENES.clock.prices_label}`)).toBe(
			`Totals convert at the ECB’s daily rate; each record keeps its own currency. ${DOLLAR}, ${DAY}.`
		);
		expect(currencyNote(undefined)).toBe('Totals convert at the ECB’s daily rate; each record keeps its own currency.');
		expect(currencyNote('no rate today')).toBe(
			'Totals convert at the ECB’s daily rate; each record keeps its own currency.'
		);
	});
});

describe('the whose-view pill', () => {
	it('names the view in force, and stands in for it before the views are read', () => {
		expect(viewLabel(OTHER.id, views)).toBe(OTHER.name);
		expect(viewLabel(ME.id, views)).toBe('Me');
		expect(viewLabel('household', undefined)).toBe('Household');
		expect(viewLabel(OTHER.id, undefined)).toBe('Me');
		expect(whoLabel('Ashalatha Lakshminarayanan')).toBe('Whose view: Ashalatha Lakshminarayanan. Change it');
	});

	it('says whose records each view shows', () => {
		expect(views.map(viewNote)).toEqual([
			'Everyone’s records, in full',
			'Your own records and your joint half',
			`${OTHER.name}’s records and their joint half`
		]);
		expect(viewNote({ id: OTHER.id, label: OTHER.name, note: 'Their records and their joint half' })).toBe(
			'Their records and their joint half'
		);
	});
});

describe('the appearance pill', () => {
	it('offers System, Light and Dark, System following this device', () => {
		expect(APPEARANCES.map((a) => a.label)).toEqual(['System', 'Light', 'Dark']);
		expect(appearanceOf('system').note).toBe('Follows this device');
		expect(appearanceLabel('dark')).toBe('Appearance: Dark. Change it');
	});

	it('shows the sun or the moon in force, and under System the device’s of the moment', () => {
		expect(appearanceIcon('light', true)).toBe('sun');
		expect(appearanceIcon('dark', false)).toBe('moon');
		expect(appearanceIcon('system', false)).toBe('sun');
		expect(appearanceIcon('system', true)).toBe('moon');
	});
});

describe('moving through a sheet’s rows', () => {
	const rows = [false, false, true, true];
	it('skips the rows that cannot be chosen, and wraps', () => {
		expect(nextEnabled(rows, 0, 1)).toBe(1);
		expect(nextEnabled(rows, 1, 1)).toBe(0);
		expect(nextEnabled(rows, 0, -1)).toBe(1);
		expect(nextEnabled(rows, -1, 1)).toBe(0);
		expect(nextEnabled(rows, rows.length, -1)).toBe(1);
		expect(nextEnabled([true, true], 0, 1)).toBe(-1);
	});
});
